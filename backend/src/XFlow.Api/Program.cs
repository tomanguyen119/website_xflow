using System.IO.Compression;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.ResponseCompression;
using Microsoft.Extensions.FileProviders;
using XFlow.Api.Auth;
using XFlow.Api.Content;
using XFlow.Api.Data;
using XFlow.Api.Email;
using XFlow.Api.Endpoints;
using XFlow.Api.Infrastructure;
using XFlow.Api.Leads;
using XFlow.Api.Seed;
using XFlow.Api.Seo;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

builder.Services.AddSingleton<Db>();
builder.Services.AddSingleton<CacheVersion>();
builder.Services.AddMemoryCache();
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ContentRepository>();
builder.Services.AddSingleton<SiteService>();
builder.Services.AddScoped<PublicContentService>();
builder.Services.AddScoped<LeadService>();
builder.Services.AddScoped<OutboxService>();
builder.Services.AddScoped<AuditService>();
builder.Services.AddSingleton<AccessService>();
builder.Services.AddSingleton<Microsoft.AspNetCore.Authorization.IAuthorizationHandler, PermissionHandler>();
builder.Services.AddHttpClient("webhook", c => c.Timeout = TimeSpan.FromSeconds(10));
if (config.GetValue("Outbox:Enabled", true))
    builder.Services.AddHostedService<OutboxWorker>();

builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.DefaultIgnoreCondition = Json.Options.DefaultIgnoreCondition;
    o.SerializerOptions.Encoder = Json.Options.Encoder;
    // Dapper dynamic rows serialize as dictionaries: keep their keys camelCase like typed DTOs.
    o.SerializerOptions.DictionaryKeyPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
});

// --- Authentication: HttpOnly cookie, SameSite=Strict, plus antiforgery header for CMS writes
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.Cookie.Name = "xf_auth";
        o.Cookie.HttpOnly = true;
        o.Cookie.SameSite = SameSiteMode.Strict;
        o.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
        o.ExpireTimeSpan = TimeSpan.FromHours(10);
        o.SlidingExpiration = true;
        o.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = 401; return Task.CompletedTask; };
        o.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = 403; return Task.CompletedTask; };
        o.Events.OnValidatePrincipal = AuthEndpoints.ValidatePrincipal;
    });
builder.Services.AddAuthorization(o =>
{
    foreach (var p in Perms.All)
        o.AddPolicy(p, pb => pb.RequireAuthenticatedUser().AddRequirements(new PermissionRequirement(p)));
});
builder.Services.AddAntiforgery(o =>
{
    o.HeaderName = "X-XSRF-TOKEN";
    o.Cookie.Name = "xf_af";
    o.Cookie.SameSite = SameSiteMode.Strict;
    o.Cookie.SecurePolicy = builder.Environment.IsDevelopment() ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
});

// --- Rate limiting
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.OnRejected = async (ctx, ct) =>
    {
        ctx.HttpContext.Response.ContentType = "application/json";
        await ctx.HttpContext.Response.WriteAsync("{\"error\":\"rate_limited\"}", ct);
    };
    string Ip(HttpContext c) => c.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    o.AddPolicy("forms", c => RateLimitPartition.GetFixedWindowLimiter(Ip(c), _ => new FixedWindowRateLimiterOptions
    { PermitLimit = config.GetValue("RateLimits:FormsPerMinute", 5), Window = TimeSpan.FromMinutes(1) }));
    o.AddPolicy("login", c => RateLimitPartition.GetFixedWindowLimiter(Ip(c), _ => new FixedWindowRateLimiterOptions
    { PermitLimit = config.GetValue("RateLimits:LoginPer5Minutes", 10), Window = TimeSpan.FromMinutes(5) }));
    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(c =>
        c.Request.Path.StartsWithSegments("/api")
            ? RateLimitPartition.GetFixedWindowLimiter(Ip(c), _ => new FixedWindowRateLimiterOptions { PermitLimit = config.GetValue("RateLimits:ApiPerMinute", 600), Window = TimeSpan.FromMinutes(1) })
            : RateLimitPartition.GetNoLimiter("static"));
});

builder.Services.AddResponseCompression(o =>
{
    o.EnableForHttps = true;
    o.Providers.Add<BrotliCompressionProvider>();
    o.Providers.Add<GzipCompressionProvider>();
    o.MimeTypes = ResponseCompressionDefaults.MimeTypes.Concat(["image/svg+xml", "application/xml"]);
});
builder.Services.Configure<BrotliCompressionProviderOptions>(o => o.Level = CompressionLevel.Fastest);
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    // Only trust X-Forwarded-* from the reverse proxy. Trusting every sender would let anyone spoof their IP
    // and bypass the per-IP rate limits on login and forms. Loopback is trusted by default; add the proxy's
    // address or network (e.g. the Docker bridge) with ReverseProxy:KnownProxies / ReverseProxy:KnownNetworks.
    foreach (var ip in (config["ReverseProxy:KnownProxies"] ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        o.KnownProxies.Add(System.Net.IPAddress.Parse(ip));
    foreach (var cidr in (config["ReverseProxy:KnownNetworks"] ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
    {
        var parts = cidr.Split('/');
        o.KnownNetworks.Add(new Microsoft.AspNetCore.HttpOverrides.IPNetwork(System.Net.IPAddress.Parse(parts[0]), int.Parse(parts[1])));
    }
});
builder.Services.AddProblemDetails();
builder.Services.AddDataProtection()
    .SetApplicationName("xflow-ai-website")
    .PersistKeysToFileSystem(new DirectoryInfo(Path.GetFullPath(config["Storage:KeysRoot"] ?? Path.Combine(AppContext.BaseDirectory, "App_Data", "keys"))));

var app = builder.Build();

// --- Database migrations and first-run seed
if (config.GetValue("Database:AutoMigrate", true))
{
    await MigrationRunner.RunAsync(app.Services.GetRequiredService<Db>().ConnectionString, app.Logger);
    if (config.GetValue("Database:Seed", true))
        await Seeder.RunAsync(app.Services, app.Logger);
}

app.UseForwardedHeaders();
app.UseCanonicalRedirect(config);
if (!config.GetValue("Site:AllowIndexing", true))
{
    // Staging / development: keep every response out of search engines.
    app.Use((ctx, next) =>
    {
        ctx.Response.Headers["X-Robots-Tag"] = "noindex, nofollow";
        return next(ctx);
    });
}
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler();
    app.UseHsts();
}
app.UseStatusCodePages(async ctx =>
{
    var r = ctx.HttpContext.Response;
    if (ctx.HttpContext.Request.Path.StartsWithSegments("/api") && r.ContentLength is null && string.IsNullOrEmpty(r.ContentType))
    {
        r.ContentType = "application/json";
        await r.WriteAsync($"{{\"error\":\"http_{r.StatusCode}\"}}");
    }
});
app.UseMiddleware<SecurityHeadersMiddleware>();
app.UseResponseCompression();

// Hashed build assets: cache for a year. Other static files: short cache.
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        var path = ctx.Context.Request.Path.Value ?? "";
        ctx.Context.Response.Headers.CacheControl = path.StartsWith("/assets/") ? "public, max-age=31536000, immutable" : "public, max-age=86400";
    },
});
var mediaRoot = MediaEndpoints.MediaRoot(config);
Directory.CreateDirectory(mediaRoot);
app.UseStaticFiles(new StaticFileOptions
{
    RequestPath = "/media",
    FileProvider = new PhysicalFileProvider(mediaRoot),
    OnPrepareResponse = ctx =>
    {
        ctx.Context.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        ctx.Context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    },
});

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

PublicEndpoints.Map(app);
AuthEndpoints.Map(app);
var admin = app.MapGroup("/api/admin").RequireAuthorization().AddEndpointFilter<AntiforgeryFilter>();
admin.AddEndpointFilter(async (ctx, next) =>
{
    ctx.HttpContext.Response.Headers.CacheControl = "no-store";
    return await next(ctx);
});
ContentAdminEndpoints.Map(admin);
AdminEndpoints.Map(admin);
LeadAdminEndpoints.Map(admin);
MediaEndpoints.Map(admin);

app.UseMiddleware<SpaHostMiddleware>();
app.MapFallback(ctx =>
{
    ctx.Response.StatusCode = 404;
    return Task.CompletedTask;
});

app.Run();

public partial class Program;
