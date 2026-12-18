using System.Text.Json;
using Dapper;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using XFlow.Api.Auth;
using XFlow.Api.Content;
using XFlow.Api.Data;
using XFlow.Api.Infrastructure;

namespace XFlow.Api.Endpoints;

public sealed record CategoryInput(string? Key, int SortOrder, Dictionary<string, CategoryTranslationInput>? Translations);
public sealed record CategoryTranslationInput(string? Name, string? Slug, string? Description);
public sealed record AuthorInput(string? Name, string? Avatar, Dictionary<string, AuthorTranslationInput>? Translations);
public sealed record AuthorTranslationInput(string? JobTitle, string? Bio);
public sealed record MenuItemInput(string? Label, string? Url, string? Mega, List<MenuItemInput>? Children);
public sealed record UserInput(string? Email, string? FullName, string? RoleKey, bool IsActive, string? Password, string? PreferredLang);
public sealed record RoleInput(string? NameVi, string? NameEn, List<string>? Permissions);
public sealed record UiTranslationInput(string? Key, string? Lang, string? Value);

public static class AdminEndpoints
{
    public static void Map(RouteGroupBuilder admin)
    {
        MapDashboard(admin);
        MapTaxonomy(admin);
        MapMenus(admin);
        MapSettings(admin);
        MapUsers(admin);
        MapAudit(admin);
    }

    private static void MapDashboard(RouteGroupBuilder admin)
    {
        admin.MapGet("/dashboard", async (Db db) =>
        {
            await using var c = await db.OpenAsync();
            var leadsByStatus = await c.QueryAsync<(string Status, int Count)>("SELECT Status, COUNT(*) FROM Leads GROUP BY Status");
            var leadsByType = await c.QueryAsync<(string Type, int Count)>("SELECT Type, COUNT(*) FROM Leads WHERE Status <> 'spam' GROUP BY Type");
            var leadsBySource = await c.QueryAsync<(string Source, int Count)>(
                "SELECT COALESCE(NULLIF(UtmSource, ''), 'direct') AS Source, COUNT(*) FROM Leads WHERE Status <> 'spam' GROUP BY COALESCE(NULLIF(UtmSource, ''), 'direct')");
            var daily = await c.QueryAsync<(DateTime Day, int Count)>(
                "SELECT CAST(CreatedAt AS DATE), COUNT(*) FROM Leads WHERE CreatedAt >= DATEADD(DAY, -29, CAST(SYSUTCDATETIME() AS DATE)) AND Status <> 'spam' GROUP BY CAST(CreatedAt AS DATE)");
            var content = await c.QueryAsync<(string Type, string Lang, string Status, int Count)>(
                "SELECT i.Type, t.Lang, t.Status, COUNT(*) FROM ContentItems i JOIN ContentTranslations t ON t.ContentId = i.Id WHERE i.IsDeleted = 0 GROUP BY i.Type, t.Lang, t.Status");
            var recent = await c.QueryAsync("SELECT TOP 8 l.Id, l.Code, l.Type, l.Status, l.FullName, l.Company, l.CreatedAt FROM Leads l WHERE l.Status <> 'spam' ORDER BY l.Id DESC");
            var outbox = await c.QueryAsync<(string Status, int Count)>("SELECT Status, COUNT(*) FROM OutboxMessages GROUP BY Status");
            var upcomingDemos = await c.QueryAsync("""
                SELECT TOP 5 d.Id, d.LeadId, d.PreferredDate, d.PreferredTimeSlot, d.ScheduledAt, d.Status, l.FullName, l.Company, l.ProductKey
                FROM DemoBookings d JOIN Leads l ON l.Id = d.LeadId
                WHERE d.Status IN ('requested', 'confirmed') ORDER BY COALESCE(d.ScheduledAt, CAST(d.PreferredDate AS DATETIME2)), d.Id
                """);
            return Results.Ok(new
            {
                leadsByStatus = leadsByStatus.ToDictionary(x => x.Status, x => x.Count),
                leadsByType = leadsByType.ToDictionary(x => x.Type, x => x.Count),
                leadsBySource = leadsBySource.ToDictionary(x => x.Source, x => x.Count),
                daily = daily.Select(d => new { day = d.Day.ToString("yyyy-MM-dd"), d.Count }),
                content = content.Select(x => new { x.Type, x.Lang, x.Status, x.Count }),
                recent,
                outbox = outbox.ToDictionary(x => x.Status, x => x.Count),
                upcomingDemos,
            });
        }).RequireAuthorization(Perms.ContentView);
    }

    private static void MapTaxonomy(RouteGroupBuilder admin)
    {
        admin.MapGet("/categories", async (Db db) =>
        {
            await using var c = await db.OpenAsync();
            var cats = await c.QueryAsync<(int Id, string Key, int SortOrder)>("SELECT Id, [Key], SortOrder FROM Categories ORDER BY SortOrder, Id");
            var tr = (await c.QueryAsync<(int CategoryId, string Lang, string Name, string Slug, string? Description)>("SELECT * FROM CategoryTranslations")).ToLookup(t => t.CategoryId);
            var counts = (await c.QueryAsync<(int CategoryId, int Count)>("SELECT CategoryId, COUNT(*) FROM ContentItems WHERE IsDeleted = 0 AND CategoryId IS NOT NULL GROUP BY CategoryId")).ToDictionary(x => x.CategoryId, x => x.Count);
            return Results.Ok(cats.Select(x => new
            {
                x.Id, x.Key, x.SortOrder, posts = counts.GetValueOrDefault(x.Id),
                translations = tr[x.Id].ToDictionary(t => t.Lang, t => new { t.Name, t.Slug, t.Description }),
            }));
        }).RequireAuthorization(Perms.ContentView);

        async Task<IResult> SaveCategory(int? id, CategoryInput req, Db db, AuditService audit, CacheVersion cv)
        {
            var errors = new Dictionary<string, string>();
            if (string.IsNullOrWhiteSpace(req.Key) || !Routes.IsValidSlug(req.Key)) errors["key"] = "slug";
            foreach (var (lang, t) in req.Translations ?? [])
            {
                if (!Langs.IsValid(lang)) continue;
                if (string.IsNullOrWhiteSpace(t.Name)) errors[$"translations.{lang}.name"] = "required";
                if (!Routes.IsValidSlug(t.Slug)) errors[$"translations.{lang}.slug"] = "slug";
            }
            if (errors.Count > 0) return Results.BadRequest(new { error = "validation", fields = errors });
            await using var c = await db.OpenAsync();
            await using var tx = await c.BeginTransactionAsync();
            try
            {
                if (id is null)
                    id = await c.ExecuteScalarAsync<int>("INSERT INTO Categories([Key], SortOrder) OUTPUT inserted.Id VALUES (@Key, @SortOrder)", new { req.Key, req.SortOrder }, tx);
                else
                    await c.ExecuteAsync("UPDATE Categories SET [Key] = @Key, SortOrder = @SortOrder WHERE Id = @id", new { req.Key, req.SortOrder, id }, tx);
                await c.ExecuteAsync("DELETE FROM CategoryTranslations WHERE CategoryId = @id", new { id }, tx);
                foreach (var (lang, t) in (req.Translations ?? []).Where(t => Langs.IsValid(t.Key)))
                    await c.ExecuteAsync("INSERT INTO CategoryTranslations(CategoryId, Lang, Name, Slug, Description) VALUES (@id, @lang, @Name, @Slug, @Description)",
                        new { id, lang, Name = t.Name!.Trim(), t.Slug, t.Description }, tx);
                await tx.CommitAsync();
            }
            catch (SqlException ex) when (ex.Number is 2601 or 2627)
            {
                await tx.RollbackAsync();
                return Results.Json(new { error = "slug_taken" }, statusCode: 409);
            }
            cv.Bump();
            await audit.LogAsync("category.save", "category", id);
            return Results.Ok(new { id });
        }

        admin.MapPost("/categories", (CategoryInput req, Db db, AuditService audit, CacheVersion cv) => SaveCategory(null, req, db, audit, cv)).RequireAuthorization(Perms.ContentEdit);
        admin.MapPut("/categories/{id:int}", (int id, CategoryInput req, Db db, AuditService audit, CacheVersion cv) => SaveCategory(id, req, db, audit, cv)).RequireAuthorization(Perms.ContentEdit);
        admin.MapDelete("/categories/{id:int}", async (int id, Db db, AuditService audit, CacheVersion cv) =>
        {
            await using var c = await db.OpenAsync();
            var used = await c.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM ContentItems WHERE CategoryId = @id AND IsDeleted = 0", new { id });
            if (used > 0) return Results.BadRequest(new { error = "in_use" });
            await c.ExecuteAsync("UPDATE ContentItems SET CategoryId = NULL WHERE CategoryId = @id; DELETE FROM Categories WHERE Id = @id", new { id });
            cv.Bump();
            await audit.LogAsync("category.delete", "category", id);
            return Results.Ok();
        }).RequireAuthorization(Perms.ContentDelete);

        admin.MapGet("/authors", async (Db db) =>
        {
            await using var c = await db.OpenAsync();
            var authors = await c.QueryAsync<(int Id, string Name, string? Avatar)>("SELECT Id, Name, Avatar FROM Authors ORDER BY Name");
            var tr = (await c.QueryAsync<(int AuthorId, string Lang, string? JobTitle, string? Bio)>("SELECT * FROM AuthorTranslations")).ToLookup(t => t.AuthorId);
            return Results.Ok(authors.Select(a => new { a.Id, a.Name, a.Avatar, translations = tr[a.Id].ToDictionary(t => t.Lang, t => new { t.JobTitle, t.Bio }) }));
        }).RequireAuthorization(Perms.ContentView);

        async Task<IResult> SaveAuthor(int? id, AuthorInput req, Db db, AuditService audit, CacheVersion cv)
        {
            if (string.IsNullOrWhiteSpace(req.Name)) return Results.BadRequest(new { error = "validation", fields = new { name = "required" } });
            if (req.Avatar is not null && ContentAdminEndpoints.SafeLink(req.Avatar) is null) return Results.BadRequest(new { error = "validation", fields = new { avatar = "invalid" } });
            await using var c = await db.OpenAsync();
            await using var tx = await c.BeginTransactionAsync();
            if (id is null) id = await c.ExecuteScalarAsync<int>("INSERT INTO Authors(Name, Avatar) OUTPUT inserted.Id VALUES (@Name, @Avatar)", new { Name = req.Name.Trim(), req.Avatar }, tx);
            else await c.ExecuteAsync("UPDATE Authors SET Name = @Name, Avatar = @Avatar WHERE Id = @id", new { Name = req.Name.Trim(), req.Avatar, id }, tx);
            await c.ExecuteAsync("DELETE FROM AuthorTranslations WHERE AuthorId = @id", new { id }, tx);
            foreach (var (lang, t) in (req.Translations ?? []).Where(t => Langs.IsValid(t.Key)))
                await c.ExecuteAsync("INSERT INTO AuthorTranslations(AuthorId, Lang, JobTitle, Bio) VALUES (@id, @lang, @JobTitle, @Bio)", new { id, lang, t.JobTitle, t.Bio }, tx);
            await tx.CommitAsync();
            cv.Bump();
            await audit.LogAsync("author.save", "author", id);
            return Results.Ok(new { id });
        }

        admin.MapPost("/authors", (AuthorInput req, Db db, AuditService audit, CacheVersion cv) => SaveAuthor(null, req, db, audit, cv)).RequireAuthorization(Perms.ContentEdit);
        admin.MapPut("/authors/{id:int}", (int id, AuthorInput req, Db db, AuditService audit, CacheVersion cv) => SaveAuthor(id, req, db, audit, cv)).RequireAuthorization(Perms.ContentEdit);
        admin.MapDelete("/authors/{id:int}", async (int id, Db db, AuditService audit, CacheVersion cv) =>
        {
            await using var c = await db.OpenAsync();
            await c.ExecuteAsync("UPDATE ContentItems SET AuthorId = NULL WHERE AuthorId = @id; DELETE FROM Authors WHERE Id = @id", new { id });
            cv.Bump();
            await audit.LogAsync("author.delete", "author", id);
            return Results.Ok();
        }).RequireAuthorization(Perms.ContentDelete);
    }

    private static void MapMenus(RouteGroupBuilder admin)
    {
        admin.MapGet("/menus", async (Db db) =>
        {
            await using var c = await db.OpenAsync();
            var rows = await c.QueryAsync<(string Location, string Lang, string Items, DateTime UpdatedAt)>("SELECT Location, Lang, Items, UpdatedAt FROM Menus ORDER BY Location, Lang");
            return Results.Ok(rows.Select(r => new { r.Location, r.Lang, items = JsonSerializer.Deserialize<JsonElement>(r.Items), r.UpdatedAt }));
        }).RequireAuthorization(Perms.ContentView);

        admin.MapPut("/menus/{location}/{lang}", async (string location, string lang, List<MenuItemInput> items, HttpContext ctx, Db db, AuditService audit, CacheVersion cv) =>
        {
            if (location is not ("header" or "footer") || !Langs.IsValid(lang)) return Results.BadRequest(new { error = "invalid" });
            List<MenuItemInput> Clean(List<MenuItemInput>? list, int depth) => (list ?? [])
                .Where(i => !string.IsNullOrWhiteSpace(i.Label))
                .Select(i => new MenuItemInput(i.Label!.Trim(), ContentAdminEndpoints.SafeLink(i.Url), i.Mega is "products" or "solutions" or "industries" ? i.Mega : null,
                    depth < 2 ? Clean(i.Children, depth + 1) : [])).ToList();
            var json = JsonSerializer.Serialize(Clean(items, 0), Json.Options);
            await using var c = await db.OpenAsync();
            await c.ExecuteAsync("""
                MERGE Menus AS t USING (SELECT @location AS Location, @lang AS Lang) AS s ON t.Location = s.Location AND t.Lang = s.Lang
                WHEN MATCHED THEN UPDATE SET Items = @json, UpdatedAt = SYSUTCDATETIME(), UpdatedBy = @uid
                WHEN NOT MATCHED THEN INSERT(Location, Lang, Items, UpdatedBy) VALUES (@location, @lang, @json, @uid);
                """, new { location, lang, json, uid = ctx.User.UserId() });
            cv.Bump();
            await audit.LogAsync("menu.save", "menu", $"{location}:{lang}");
            return Results.Ok();
        }).RequireAuthorization(Perms.MenusManage);
    }

    private static readonly string[] SeoKeys =
        ["seo_default_title_vi", "seo_default_title_en", "seo_default_description_vi", "seo_default_description_en", "google_site_verification", "bing_site_verification", "robots_extra", "seo_og_image"];
    private static readonly string[] LanguageKeys = ["lang_en_enabled"];

    private static void MapSettings(RouteGroupBuilder admin)
    {
        admin.MapGet("/settings", async (Db db) =>
        {
            await using var c = await db.OpenAsync();
            var rows = await c.QueryAsync<(string Key, string? Value)>("SELECT [Key], Value FROM Settings");
            var dict = rows.ToDictionary(r => r.Key, r => r.Value ?? "");
            return Results.Ok(SettingKeys.Public.Concat(SettingKeys.Private).ToDictionary(k => k, k => k == "webhook_secret" && !string.IsNullOrEmpty(dict.GetValueOrDefault(k)) ? "********" : dict.GetValueOrDefault(k, "")));
        }).RequireAuthorization(Perms.ContentView);

        admin.MapPut("/settings", async (Dictionary<string, string?> values, HttpContext ctx, Db db, AccessService access, AuditService audit, CacheVersion cv) =>
        {
            var user = await access.GetAsync(ctx.User.UserId()!.Value);
            var changed = new List<string>();
            await using var c = await db.OpenAsync();
            foreach (var (key, raw) in values)
            {
                if (!SettingKeys.IsKnown(key)) continue;
                var required = SeoKeys.Contains(key) ? Perms.SeoManage : LanguageKeys.Contains(key) ? Perms.LanguagesManage : Perms.SettingsManage;
                if (!user!.Has(required)) return Results.Json(new { error = "forbidden", key }, statusCode: 403);
                if (key == "webhook_secret" && raw == "********") continue;
                var value = (raw ?? "").Trim();
                if (value.Length > 4000) return Results.BadRequest(new { error = "validation", fields = new Dictionary<string, string> { [key] = "too_long" } });
                if ((key.StartsWith("social_") || key is "website_url" or "webhook_url" or "map_embed_url" or "logo_light_url" or "logo_dark_url" or "seo_og_image")
                    && value.Length > 0 && ContentAdminEndpoints.SafeLink(value) is null)
                    return Results.BadRequest(new { error = "validation", fields = new Dictionary<string, string> { [key] = "url" } });
                await c.ExecuteAsync("""
                    MERGE Settings AS t USING (SELECT @key AS [Key]) AS s ON t.[Key] = s.[Key]
                    WHEN MATCHED THEN UPDATE SET Value = @value, UpdatedAt = SYSUTCDATETIME(), UpdatedBy = @uid
                    WHEN NOT MATCHED THEN INSERT([Key], Value, IsPublic, UpdatedBy) VALUES (@key, @value, @isPublic, @uid);
                    """, new { key, value, uid = user!.Id, isPublic = SettingKeys.Public.Contains(key) });
                changed.Add(key);
            }
            cv.Bump();
            await audit.LogAsync("settings.update", "settings", null, new { keys = changed });
            return Results.Ok(new { updated = changed.Count });
        }).RequireAuthorization(Perms.ContentView);

        admin.MapGet("/ui-translations", async (Db db) =>
        {
            await using var c = await db.OpenAsync();
            return Results.Ok(await c.QueryAsync("SELECT [Key], Lang, Value FROM UiTranslations ORDER BY [Key], Lang"));
        }).RequireAuthorization(Perms.ContentView);

        admin.MapPut("/ui-translations", async (UiTranslationInput req, Db db, AuditService audit, CacheVersion cv) =>
        {
            if (string.IsNullOrWhiteSpace(req.Key) || req.Key.Length > 200 || !Langs.IsValid(req.Lang)) return Results.BadRequest(new { error = "invalid" });
            await using var c = await db.OpenAsync();
            if (string.IsNullOrEmpty(req.Value))
                await c.ExecuteAsync("DELETE FROM UiTranslations WHERE [Key] = @Key AND Lang = @Lang", req);
            else
                await c.ExecuteAsync("""
                    MERGE UiTranslations AS t USING (SELECT @Key AS [Key], @Lang AS Lang) AS s ON t.[Key] = s.[Key] AND t.Lang = s.Lang
                    WHEN MATCHED THEN UPDATE SET Value = @Value
                    WHEN NOT MATCHED THEN INSERT([Key], Lang, Value) VALUES (@Key, @Lang, @Value);
                    """, req);
            cv.Bump();
            await audit.LogAsync("ui_translation.save", "ui_translation", $"{req.Key}:{req.Lang}");
            return Results.Ok();
        }).RequireAuthorization(Perms.LanguagesManage);
    }

    private static void MapUsers(RouteGroupBuilder admin)
    {
        admin.MapGet("/users", async (Db db) =>
        {
            await using var c = await db.OpenAsync();
            return Results.Ok(await c.QueryAsync("SELECT Id, Email, FullName, RoleKey, IsActive, LastLoginAt, LockoutEnd, PreferredLang, CreatedAt FROM Users ORDER BY Id"));
        }).RequireAuthorization(Perms.UsersManage);

        // Lightweight list for assignment dropdowns (sales owners)
        admin.MapGet("/users/assignable", async (Db db) =>
        {
            await using var c = await db.OpenAsync();
            return Results.Ok(await c.QueryAsync("SELECT u.Id, u.FullName, u.RoleKey FROM Users u JOIN Roles r ON r.RoleKey = u.RoleKey WHERE u.IsActive = 1 AND (r.Permissions LIKE '%leads.manage%' OR r.Permissions = '*') ORDER BY u.FullName"));
        }).RequireAuthorization(Perms.LeadsView);

        async Task<IResult> SaveUser(int? id, UserInput req, HttpContext ctx, Db db, AccessService access, AuditService audit)
        {
            var errors = new Dictionary<string, string>();
            var email = (req.Email ?? "").Trim().ToLowerInvariant();
            if (!System.Text.RegularExpressions.Regex.IsMatch(email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$")) errors["email"] = "email";
            if (string.IsNullOrWhiteSpace(req.FullName)) errors["fullName"] = "required";
            if (id is null || !string.IsNullOrEmpty(req.Password))
            {
                var pwErr = PasswordPolicy.Validate(req.Password);
                if (pwErr is not null) errors["password"] = pwErr;
            }
            await using var c = await db.OpenAsync();
            if (await c.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM Roles WHERE RoleKey = @RoleKey", new { req.RoleKey }) == 0) errors["roleKey"] = "invalid";
            if (errors.Count > 0) return Results.BadRequest(new { error = "validation", fields = errors });
            var me = ctx.User.UserId();
            if (id == me && (!req.IsActive || req.RoleKey != "super_admin"))
                return Results.BadRequest(new { error = "cannot_demote_self" });
            var hasher = new PasswordHasher<AppUser>();
            try
            {
                if (id is null)
                {
                    id = await c.ExecuteScalarAsync<int>("INSERT INTO Users(Email, FullName, PasswordHash, RoleKey, IsActive, PreferredLang) OUTPUT inserted.Id VALUES (@email, @FullName, @hash, @RoleKey, @IsActive, @lang)",
                        new { email, FullName = req.FullName!.Trim(), hash = hasher.HashPassword(new AppUser(), req.Password!), req.RoleKey, req.IsActive, lang = req.PreferredLang == "en" ? "en" : "vi" });
                }
                else
                {
                    await c.ExecuteAsync("""
                        UPDATE Users SET Email = @email, FullName = @FullName, RoleKey = @RoleKey, IsActive = @IsActive, PreferredLang = @lang, UpdatedAt = SYSUTCDATETIME(),
                            SecurityStamp = CASE WHEN @resetStamp = 1 OR RoleKey <> @RoleKey OR IsActive <> @IsActive THEN NEWID() ELSE SecurityStamp END
                        WHERE Id = @id
                        """, new { email, FullName = req.FullName!.Trim(), req.RoleKey, req.IsActive, lang = req.PreferredLang == "en" ? "en" : "vi", id, resetStamp = !string.IsNullOrEmpty(req.Password) ? 1 : 0 });
                    if (!string.IsNullOrEmpty(req.Password))
                        await c.ExecuteAsync("UPDATE Users SET PasswordHash = @hash, FailedLoginCount = 0, LockoutEnd = NULL WHERE Id = @id", new { hash = hasher.HashPassword(new AppUser(), req.Password), id });
                    access.Invalidate(id.Value);
                }
            }
            catch (SqlException ex) when (ex.Number is 2601 or 2627)
            {
                return Results.Json(new { error = "email_taken" }, statusCode: 409);
            }
            await audit.LogAsync(id is null ? "user.create" : "user.update", "user", id, new { email, req.RoleKey, req.IsActive, passwordChanged = !string.IsNullOrEmpty(req.Password) });
            return Results.Ok(new { id });
        }

        admin.MapPost("/users", (UserInput req, HttpContext ctx, Db db, AccessService access, AuditService audit) => SaveUser(null, req, ctx, db, access, audit)).RequireAuthorization(Perms.UsersManage);
        admin.MapPut("/users/{id:int}", (int id, UserInput req, HttpContext ctx, Db db, AccessService access, AuditService audit) => SaveUser(id, req, ctx, db, access, audit)).RequireAuthorization(Perms.UsersManage);

        admin.MapGet("/roles", async (Db db) =>
        {
            await using var c = await db.OpenAsync();
            var roles = await c.QueryAsync<(string RoleKey, string NameVi, string NameEn, string Permissions, bool IsSystem)>("SELECT RoleKey, NameVi, NameEn, Permissions, IsSystem FROM Roles ORDER BY SortOrder");
            var counts = (await c.QueryAsync<(string RoleKey, int Count)>("SELECT RoleKey, COUNT(*) FROM Users GROUP BY RoleKey")).ToDictionary(x => x.RoleKey, x => x.Count);
            return Results.Ok(new
            {
                permissions = Perms.All,
                roles = roles.Select(r => new
                {
                    r.RoleKey, r.NameVi, r.NameEn, r.IsSystem, users = counts.GetValueOrDefault(r.RoleKey),
                    permissions = r.Permissions == "*" ? Perms.All : r.Permissions.Split(',', StringSplitOptions.RemoveEmptyEntries),
                    locked = r.RoleKey == "super_admin",
                }),
            });
        }).RequireAuthorization(Perms.ContentView);

        admin.MapPut("/roles/{key}", async (string key, RoleInput req, Db db, AccessService access, AuditService audit) =>
        {
            if (key == "super_admin") return Results.BadRequest(new { error = "locked_role" });
            var perms = (req.Permissions ?? []).Where(Perms.All.Contains).Distinct().ToList();
            await using var c = await db.OpenAsync();
            var n = await c.ExecuteAsync("UPDATE Roles SET Permissions = @p, NameVi = COALESCE(@NameVi, NameVi), NameEn = COALESCE(@NameEn, NameEn) WHERE RoleKey = @key",
                new { p = string.Join(",", perms), req.NameVi, req.NameEn, key });
            if (n == 0) return Results.NotFound();
            access.InvalidateAll();
            await audit.LogAsync("role.update", "role", key, new { permissions = perms });
            return Results.Ok();
        }).RequireAuthorization(Perms.RolesManage);
    }

    private static void MapAudit(RouteGroupBuilder admin)
    {
        admin.MapGet("/audit", async (int? page, string? action, Db db) =>
        {
            var p = Math.Max(1, page ?? 1);
            await using var c = await db.OpenAsync();
            var rows = await c.QueryAsync("""
                SELECT Id, UserId, UserEmail, Action, EntityType, EntityId, Details, Ip, CreatedAt FROM AuditLogs
                WHERE (@action IS NULL OR Action LIKE @action + '%') ORDER BY Id DESC OFFSET @off ROWS FETCH NEXT 50 ROWS ONLY
                """, new { action, off = (p - 1) * 50 });
            var total = await c.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM AuditLogs WHERE (@action IS NULL OR Action LIKE @action + '%')", new { action });
            return Results.Ok(new { items = rows, total, page = p, pageSize = 50 });
        }).RequireAuthorization(Perms.AuditView);
    }
}
