using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.SqlClient;

namespace XFlow.Api.Tests;

/// <summary>
/// Runs the real application (migrations + seed) against a throwaway SQL Server database.
/// Set XFLOW_TEST_SQL to a connection string for a server you can create databases on,
/// e.g. "Server=localhost,1433;User Id=sa;Password=...;TrustServerCertificate=True".
/// Without it these tests are skipped.
/// </summary>
public sealed class AppFactory : WebApplicationFactory<Program>
{
    public const string AdminEmail = "admin@test.local";
    public const string AdminPassword = "Test@Admin12345";
    public static readonly string? SqlServer = Environment.GetEnvironmentVariable("XFLOW_TEST_SQL");
    public readonly string Database = $"XFlowTest_{Guid.NewGuid():N}"[..24];

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        var cs = new SqlConnectionStringBuilder(SqlServer) { InitialCatalog = Database }.ConnectionString;
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:Default", cs);
        builder.UseSetting("Admin:Email", AdminEmail);
        builder.UseSetting("Admin:Password", AdminPassword);
        builder.UseSetting("Site:BaseUrl", "https://test.xflow.local");
        builder.UseSetting("Outbox:Enabled", "false");
        builder.UseSetting("RateLimits:FormsPerMinute", "1000");
        builder.UseSetting("RateLimits:LoginPer5Minutes", "1000");
        builder.UseSetting("Storage:MediaRoot", Path.Combine(Path.GetTempPath(), Database, "media"));
        builder.UseSetting("Storage:PrivateRoot", Path.Combine(Path.GetTempPath(), Database, "private"));
    }

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        if (SqlServer is null) return;
        SqlConnection.ClearAllPools();
        await using var c = new SqlConnection(SqlServer);
        await c.OpenAsync();
        await using var cmd = c.CreateCommand();
        cmd.CommandText = $"IF DB_ID('{Database}') IS NOT NULL BEGIN ALTER DATABASE [{Database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [{Database}]; END";
        await cmd.ExecuteNonQueryAsync();
    }
}

public sealed class SqlFactAttribute : FactAttribute
{
    public SqlFactAttribute() { if (AppFactory.SqlServer is null) Skip = "XFLOW_TEST_SQL not set"; }
}

public class IntegrationTests(AppFactory app) : IClassFixture<AppFactory>
{
    private HttpClient Client(bool cookies = false) => app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = cookies, BaseAddress = new Uri("https://localhost") });

    private async Task<(HttpClient Http, string Csrf)> LoginAsync(string email = AppFactory.AdminEmail, string password = AppFactory.AdminPassword)
    {
        var http = Client(cookies: true);
        var csrf = await CsrfAsync(http);
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login") { Content = JsonContent.Create(new { email, password }) };
        req.Headers.Add("X-XSRF-TOKEN", csrf);
        var res = await http.SendAsync(req);
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        return (http, await CsrfAsync(http));
    }

    private static async Task<string> CsrfAsync(HttpClient http)
    {
        var json = await http.GetFromJsonAsync<JsonElement>("/api/auth/csrf");
        return json.GetProperty("token").GetString()!;
    }

    [SqlFact]
    public async Task Home_pages_are_server_rendered_with_seo_and_hreflang()
    {
        var http = Client();
        foreach (var path in new[] { "/vi", "/en" })
        {
            var html = await http.GetStringAsync(path);
            Assert.Contains("<link rel=\"canonical\" href=\"https://test.xflow.local" + path, html);
            Assert.Contains("hreflang=\"vi\"", html);
            Assert.Contains("hreflang=\"en\"", html);
            Assert.Contains("application/ld+json", html);
            Assert.Contains("og:title", html);
        }
    }

    [SqlFact]
    public async Task Unknown_pages_return_404()
    {
        var res = await Client().GetAsync("/vi/khong-ton-tai-abc");
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [SqlFact]
    public async Task Sitemap_lists_both_languages_and_excludes_demo_projects()
    {
        var xml = await Client().GetStringAsync("/sitemap.xml");
        Assert.Contains("https://test.xflow.local/vi", xml);
        Assert.Contains("https://test.xflow.local/en", xml);
        Assert.Contains("xhtml:link", xml);
        Assert.DoesNotContain("/du-an/mau-du-an-erp-xay-dung", xml);   // demo sample project
        Assert.Contains("/du-an/gas-south-trien-khai-phan-mem-quan-ly-nhan-su-hronline", xml);   // published customer story
    }

    [SqlFact]
    public async Task Admin_api_requires_authentication()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await Client().GetAsync("/api/admin/leads")).StatusCode);
    }

    [SqlFact]
    public async Task Mutations_require_csrf_token()
    {
        var (http, _) = await LoginAsync();
        var res = await http.PutAsJsonAsync("/api/admin/settings", new Dictionary<string, string> { ["company_name"] = "x" });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [SqlFact]
    public async Task Wrong_password_is_rejected()
    {
        var http = Client(cookies: true);
        var csrf = await CsrfAsync(http);
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login") { Content = JsonContent.Create(new { email = AppFactory.AdminEmail, password = "nope" }) };
        req.Headers.Add("X-XSRF-TOKEN", csrf);
        var res = await http.SendAsync(req);
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
        Assert.Equal("invalid_credentials", (await res.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("error").GetString());
    }

    [SqlFact]
    public async Task Lead_submission_is_validated_and_stored()
    {
        var http = Client(cookies: true);
        var csrf = await CsrfAsync(http);
        async Task<HttpResponseMessage> Post(Dictionary<string, string> fields)
        {
            var req = new HttpRequestMessage(HttpMethod.Post, "/api/public/leads") { Content = new MultipartFormDataContent() };
            foreach (var (k, v) in fields) ((MultipartFormDataContent)req.Content).Add(new StringContent(v), k);
            req.Headers.Add("X-XSRF-TOKEN", csrf);
            return await http.SendAsync(req);
        }
        var bad = await Post(new() { ["type"] = "consultation", ["email"] = "x" });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);

        var ok = await Post(new()
        {
            ["type"] = "consultation", ["fullName"] = "Integration Test", ["email"] = "it@example.com", ["phone"] = "0901234567",
            ["company"] = "<script>alert(1)</script> Co", ["consent"] = "true", ["lang"] = "vi",
            ["renderedAt"] = DateTimeOffset.UtcNow.AddSeconds(-10).ToUnixTimeMilliseconds().ToString(),
        });
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
        var code = (await ok.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString();

        var (admin, _) = await LoginAsync();
        var list = await admin.GetFromJsonAsync<JsonElement>($"/api/admin/leads?q={code}");
        Assert.Equal(1, list.GetProperty("total").GetInt32());
    }

    [SqlFact]
    public async Task Honeypot_submissions_are_not_stored_as_leads()
    {
        var http = Client(cookies: true);
        var csrf = await CsrfAsync(http);
        var form = new MultipartFormDataContent
        {
            { new StringContent("consultation"), "type" }, { new StringContent("Bot"), "fullName" }, { new StringContent("bot@example.com"), "email" },
            { new StringContent("0901234567"), "phone" }, { new StringContent("Bot Co"), "company" }, { new StringContent("true"), "consent" },
            { new StringContent("spam"), "companyFax" },
        };
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/public/leads") { Content = form };
        req.Headers.Add("X-XSRF-TOKEN", csrf);
        await http.SendAsync(req);
        var (admin, _) = await LoginAsync();
        var list = await admin.GetFromJsonAsync<JsonElement>("/api/admin/leads?q=bot@example.com");
        Assert.Equal(0, list.GetProperty("total").GetInt32());
    }

    [SqlFact]
    public async Task Drafts_are_hidden_until_published()
    {
        var (admin, csrf) = await LoginAsync();
        var slug = "it-draft-" + Guid.NewGuid().ToString("N")[..6];
        object Body(string status) => new { type = "post", postKind = "news", translations = new Dictionary<string, object> { ["vi"] = new { slug, title = "IT draft", status, sections = Array.Empty<object>() } } };
        var create = new HttpRequestMessage(HttpMethod.Post, "/api/admin/content") { Content = JsonContent.Create(Body("draft")) };
        create.Headers.Add("X-XSRF-TOKEN", csrf);
        var created = await admin.SendAsync(create);
        Assert.True(created.IsSuccessStatusCode, await created.Content.ReadAsStringAsync());
        var id = (await created.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetInt32();

        Assert.Equal(HttpStatusCode.NotFound, (await Client().GetAsync($"/vi/tin-tuc/{slug}")).StatusCode);

        var publish = new HttpRequestMessage(HttpMethod.Put, $"/api/admin/content/{id}") { Content = JsonContent.Create(Body("published")) };
        publish.Headers.Add("X-XSRF-TOKEN", csrf);
        Assert.True((await admin.SendAsync(publish)).IsSuccessStatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Client().GetAsync($"/vi/tin-tuc/{slug}")).StatusCode);
    }
}
