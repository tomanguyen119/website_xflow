using System.Reflection;
using System.Text.Json;
using Dapper;
using Microsoft.AspNetCore.Identity;
using XFlow.Api.Auth;
using XFlow.Api.Content;
using XFlow.Api.Data;
using YamlDotNet.Serialization;
using YamlDotNet.Serialization.NamingConventions;

namespace XFlow.Api.Seed;

public sealed class SeedTranslation
{
    public string Slug { get; set; } = "";
    public string Title { get; set; } = "";
    public string? Subtitle { get; set; }
    public string? Summary { get; set; }
    public string? Body { get; set; }
    public List<Section>? Sections { get; set; }
    public string? Tags { get; set; }
    public string? SeoTitle { get; set; }
    public string? SeoDescription { get; set; }
    public string? Status { get; set; }
    public bool NoIndex { get; set; }
}

public sealed class SeedItem
{
    public string Type { get; set; } = "";
    public string? Key { get; set; }
    public int Sort { get; set; }
    public string? Icon { get; set; }
    public string? Color { get; set; }
    public string? Visual { get; set; }
    public bool Featured { get; set; }
    public bool Demo { get; set; }
    public bool System { get; set; }
    public string? PostKind { get; set; }
    public string? Category { get; set; }
    public string? Related { get; set; }
    public string? Date { get; set; }
    public string? Cover { get; set; }
    public SeedTranslation? Vi { get; set; }
    public SeedTranslation? En { get; set; }
}

public sealed class SeedCategory
{
    public string Key { get; set; } = "";
    public string ViName { get; set; } = "";
    public string ViSlug { get; set; } = "";
    public string EnName { get; set; } = "";
    public string EnSlug { get; set; } = "";
    public string? ViDescription { get; set; }
    public string? EnDescription { get; set; }
}

public sealed class SeedMenus
{
    public Dictionary<string, Dictionary<string, List<Dictionary<string, object>>>> Menus { get; set; } = new();
    public Dictionary<string, string> Settings { get; set; } = new();
    public List<SeedCategory> Categories { get; set; } = [];
}

public static class Seeder
{
    private static readonly IDeserializer Yaml = new DeserializerBuilder()
        .WithNamingConvention(CamelCaseNamingConvention.Instance)
        .IgnoreUnmatchedProperties()
        .Build();

    public static IEnumerable<(string Name, string Text)> ReadResources(string folder)
    {
        var asm = Assembly.GetExecutingAssembly();
        foreach (var res in asm.GetManifestResourceNames().Where(n => n.Contains($".Seed.{folder}.") && n.EndsWith(".yaml")).OrderBy(n => n))
        {
            using var r = new StreamReader(asm.GetManifestResourceStream(res)!);
            yield return (res, r.ReadToEnd());
        }
    }

    public static List<SeedItem> LoadContent() =>
        ReadResources("content").SelectMany(r =>
        {
            try { return Yaml.Deserialize<List<SeedItem>>(r.Text) ?? []; }
            catch (Exception ex) { throw new InvalidOperationException($"Invalid seed file {r.Name}: {ex.Message}", ex); }
        }).ToList();

    private static string SeedKey(SeedItem it) => it.Key is not null ? $"{it.Type}:key:{it.Key}" : $"{it.Type}:slug:{it.Vi?.Slug ?? it.En?.Slug}";

    public static async Task RunAsync(IServiceProvider services, ILogger logger)
    {
        var db = services.GetRequiredService<Db>();
        var config = services.GetRequiredService<IConfiguration>();
        await using var c = await db.OpenAsync();

        // Roles: always ensure the system roles exist (permissions are only set on creation, then managed in the CMS).
        var order = 0;
        foreach (var (key, perms) in Perms.DefaultRoles)
        {
            var (vi, en) = key switch
            {
                "super_admin" => ("Quản trị cấp cao", "Super Admin"),
                "marketing_admin" => ("Quản trị Marketing", "Marketing Admin"),
                "content_editor" => ("Biên tập nội dung", "Content Editor"),
                "sales" => ("Kinh doanh", "Sales"),
                _ => ("Chỉ xem", "Viewer"),
            };
            await c.ExecuteAsync("""
                IF NOT EXISTS (SELECT 1 FROM Roles WHERE RoleKey = @key)
                INSERT INTO Roles(RoleKey, NameVi, NameEn, Permissions, IsSystem, SortOrder) VALUES (@key, @vi, @en, @perms, 1, @order)
                """, new { key, vi, en, perms = string.Join(",", perms), order = order++ });
        }

        // First administrator (credentials from configuration / environment; never hard-coded for production)
        var adminEmail = config["Admin:Email"];
        var adminPassword = config["Admin:Password"];
        if (await c.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM Users") == 0)
        {
            if (!string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrWhiteSpace(adminPassword))
            {
                var hash = new PasswordHasher<AppUser>().HashPassword(new AppUser(), adminPassword);
                await c.ExecuteAsync("INSERT INTO Users(Email, FullName, PasswordHash, RoleKey) VALUES (@email, @name, @hash, 'super_admin')",
                    new { email = adminEmail.Trim().ToLowerInvariant(), name = config["Admin:FullName"] ?? "Administrator", hash });
                logger.LogInformation("Created initial super admin {Email}", adminEmail);
            }
            else
            {
                logger.LogWarning("No users exist and Admin:Email / Admin:Password are not configured. Set them to create the first super admin.");
            }
        }

        var site = Yaml.Deserialize<SeedMenus>(ReadResources("site").First().Text);

        foreach (var (key, value) in site.Settings)
            await c.ExecuteAsync("IF NOT EXISTS (SELECT 1 FROM Settings WHERE [Key] = @key) INSERT INTO Settings([Key], Value, IsPublic) VALUES (@key, @value, @isPublic)",
                new { key, value, isPublic = SettingKeys.Public.Contains(key) });

        foreach (var (location, langs) in site.Menus)
            foreach (var (lang, menuItems) in langs)
                await c.ExecuteAsync("IF NOT EXISTS (SELECT 1 FROM Menus WHERE Location = @location AND Lang = @lang) INSERT INTO Menus(Location, Lang, Items) VALUES (@location, @lang, @json)",
                    new { location, lang, json = JsonSerializer.Serialize(menuItems, Json.Options) });

        var sort = 0;
        foreach (var cat in site.Categories)
        {
            var id = await c.ExecuteScalarAsync<int?>("SELECT Id FROM Categories WHERE [Key] = @Key", new { cat.Key });
            if (id is not null) continue;
            id = await c.ExecuteScalarAsync<int>("INSERT INTO Categories([Key], SortOrder) OUTPUT inserted.Id VALUES (@Key, @sort)", new { cat.Key, sort = sort++ });
            await c.ExecuteAsync("INSERT INTO CategoryTranslations(CategoryId, Lang, Name, Slug, Description) VALUES (@id, 'vi', @ViName, @ViSlug, @ViDescription), (@id, 'en', @EnName, @EnSlug, @EnDescription)",
                new { id, cat.ViName, cat.ViSlug, cat.ViDescription, cat.EnName, cat.EnSlug, cat.EnDescription });
        }

        int? authorId = await c.ExecuteScalarAsync<int?>("SELECT TOP 1 Id FROM Authors ORDER BY Id");
        if (authorId is null)
        {
            authorId = await c.ExecuteScalarAsync<int>("INSERT INTO Authors(Name) OUTPUT inserted.Id VALUES (N'xFlow AI Editorial')");
            await c.ExecuteAsync("""
                INSERT INTO AuthorTranslations(AuthorId, Lang, JobTitle, Bio) VALUES
                (@authorId, 'vi', N'Ban biên tập xFlow AI', N'Đội ngũ chuyên gia giải pháp, kiến trúc phần mềm và AI của xFlow AI chia sẻ kinh nghiệm về quản trị doanh nghiệp và chuyển đổi số.'),
                (@authorId, 'en', N'xFlow AI Editorial Team', N'Solution consultants, software architects and AI engineers at xFlow AI sharing practical experience in enterprise management and digital transformation.')
                """, new { authorId });
        }

        // Content: every seed item is inserted once and recorded in SeedHistory. Later releases can ship new
        // items (e.g. articles) that get added to existing databases; items already seeded are never touched
        // again, so CMS edits and deletions are preserved.
        var cats = (await c.QueryAsync<(int Id, string Key)>("SELECT Id, [Key] FROM Categories")).ToDictionary(x => x.Key, x => x.Id);
        var items = LoadContent();
        var seeded = (await c.QueryAsync<string>("SELECT SeedKey FROM SeedHistory")).ToHashSet(StringComparer.Ordinal);
        if (seeded.Count == 0 && await c.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM ContentItems") > 0)
        {
            // Database seeded before SeedHistory existed: register the items that are (or were) present.
            foreach (var it in items)
            {
                var exists = await c.ExecuteScalarAsync<int>("""
                    SELECT COUNT(*) FROM ContentTranslations
                    WHERE ContentType = @Type AND ((Lang = 'vi' AND (Slug = @vi OR Slug LIKE @vi + '--deleted%')) OR (Lang = 'en' AND (Slug = @en OR Slug LIKE @en + '--deleted%')))
                    """, new { it.Type, vi = it.Vi?.Slug ?? "\u0001", en = it.En?.Slug ?? "\u0001" });
                if (exists > 0 || (it.Type == ContentTypes.Page && it.Key is not null && await c.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM ContentItems WHERE Type = @Type AND [Key] = @Key", new { it.Type, it.Key }) > 0))
                {
                    await c.ExecuteAsync("INSERT INTO SeedHistory(SeedKey) VALUES (@k)", new { k = SeedKey(it) });
                    seeded.Add(SeedKey(it));
                }
            }
        }
        // Fill in cover images shipped with later releases, but never replace one chosen in the CMS.
        foreach (var it in items.Where(i => i.Cover is not null && seeded.Contains(SeedKey(i))))
            await c.ExecuteAsync("""
                UPDATE i SET CoverImage = @Cover FROM ContentItems i
                WHERE i.CoverImage IS NULL AND i.Type = @Type
                  AND EXISTS (SELECT 1 FROM ContentTranslations t WHERE t.ContentId = i.Id AND t.Lang = 'vi' AND t.Slug = @vi)
                """, new { it.Cover, it.Type, vi = it.Vi?.Slug ?? "\u0001" });

        var pending = items.Where(it => !seeded.Contains(SeedKey(it))).ToList();
        if (pending.Count == 0) return;
        await using var tx = await c.BeginTransactionAsync();
        var added = 0;
        foreach (var it in pending)
        {
            // Never collide with content an editor created using the same slug or key.
            var clash = await c.ExecuteScalarAsync<int>("""
                SELECT (SELECT COUNT(*) FROM ContentTranslations WHERE ContentType = @Type AND ((Lang = 'vi' AND Slug = @vi) OR (Lang = 'en' AND Slug = @en)))
                     + (SELECT COUNT(*) FROM ContentItems WHERE Type = @Type AND [Key] = @Key)
                """, new { it.Type, vi = it.Vi?.Slug ?? "\u0001", en = it.En?.Slug ?? "\u0001", it.Key }, tx);
            await c.ExecuteAsync("INSERT INTO SeedHistory(SeedKey) VALUES (@k)", new { k = SeedKey(it) }, tx);
            if (clash > 0) { logger.LogWarning("Seed item {Key} skipped: slug or key already in use", SeedKey(it)); continue; }
            added++;
            var id = await c.ExecuteScalarAsync<int>("""
                INSERT INTO ContentItems(Type, [Key], SortOrder, Icon, Color, Visual, CoverImage, IsDemo, IsSystem, IsFeatured, PostKind, CategoryId, AuthorId, RelatedKeys)
                OUTPUT inserted.Id VALUES (@Type, @Key, @Sort, @Icon, @Color, @Visual, @Cover, @Demo, @System, @Featured, @PostKind, @catId, @authorId, @Related)
                """, new
            {
                it.Type, it.Key, it.Sort, it.Icon, it.Color, it.Visual, it.Cover, it.Demo, System = it.System || it.Type == ContentTypes.Page && it.Key is not null,
                it.Featured, it.PostKind, catId = it.Category is not null && cats.TryGetValue(it.Category, out var cid) ? cid : (int?)null,
                authorId = it.Type == ContentTypes.Post ? authorId : null, it.Related,
            }, tx);
            var date = DateTime.TryParse(it.Date, out var d) ? d : DateTime.UtcNow;
            foreach (var (lang, t) in new[] { (Langs.Vi, it.Vi), (Langs.En, it.En) })
            {
                if (t is null) continue;
                await c.ExecuteAsync("""
                    INSERT INTO ContentTranslations(ContentId, ContentType, Lang, Slug, Title, Subtitle, Summary, Body, Sections, Tags, SeoTitle, SeoDescription, NoIndex, Status, PublishedAt)
                    VALUES (@id, @Type, @lang, @Slug, @Title, @Subtitle, @Summary, @Body, @Sections, @Tags, @SeoTitle, @SeoDescription, @NoIndex, @Status, @date)
                    """, new
                {
                    id, it.Type, lang, Slug = t.Slug ?? "", t.Title, t.Subtitle, Summary = t.Summary?.Trim(), Body = t.Body?.Trim(),
                    Sections = JsonSerializer.Serialize(t.Sections ?? [], Json.Options), t.Tags, t.SeoTitle, t.SeoDescription, t.NoIndex,
                    Status = it.Demo ? ContentStatus.Draft : t.Status ?? ContentStatus.Published, date,
                }, tx);
            }
        }
        await tx.CommitAsync();
        logger.LogInformation("Seeded {Count} new content items", added);
    }
}
