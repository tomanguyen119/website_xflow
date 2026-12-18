using System.Text.Json;
using Dapper;
using Microsoft.Data.SqlClient;
using XFlow.Api.Auth;
using XFlow.Api.Content;
using XFlow.Api.Data;
using XFlow.Api.Infrastructure;

namespace XFlow.Api.Endpoints;

public sealed class TranslationInput
{
    public string? Slug { get; set; }
    public string? Title { get; set; }
    public string? Subtitle { get; set; }
    public string? Summary { get; set; }
    public string? Body { get; set; }
    public List<Section>? Sections { get; set; }
    public string? Tags { get; set; }
    public string? SeoTitle { get; set; }
    public string? SeoDescription { get; set; }
    public string? CanonicalUrl { get; set; }
    public string? OgImage { get; set; }
    public bool NoIndex { get; set; }
    public string? Status { get; set; }
    public DateTime? PublishAt { get; set; }
}

public sealed class ContentSaveRequest
{
    public string? Type { get; set; }
    public string? Key { get; set; }
    public int SortOrder { get; set; }
    public string? Icon { get; set; }
    public string? Color { get; set; }
    public string? CoverImage { get; set; }
    public string? Visual { get; set; }
    public bool IsDemo { get; set; }
    public bool IsFeatured { get; set; }
    public string? PostKind { get; set; }
    public int? CategoryId { get; set; }
    public int? AuthorId { get; set; }
    public string? RelatedKeys { get; set; }
    public Dictionary<string, TranslationInput> Translations { get; set; } = new();
}

public static class ContentAdminEndpoints
{
    public static void Map(RouteGroupBuilder admin)
    {
        var g = admin.MapGroup("/content");

        g.MapGet("", async (string? type, string? q, Db db) =>
        {
            await using var c = await db.OpenAsync();
            var items = (await c.QueryAsync<ContentItem>(
                "SELECT * FROM ContentItems WHERE IsDeleted = 0 AND (@type IS NULL OR Type = @type) ORDER BY Type, SortOrder, Id DESC",
                new { type })).ToList();
            var trans = (await c.QueryAsync<(int ContentId, string Lang, string Title, string Slug, string Status, DateTime? PublishAt, DateTime UpdatedAt)>(
                "SELECT t.ContentId, t.Lang, t.Title, t.Slug, t.Status, t.PublishAt, t.UpdatedAt FROM ContentTranslations t JOIN ContentItems i ON i.Id = t.ContentId WHERE i.IsDeleted = 0 AND (@type IS NULL OR i.Type = @type)",
                new { type })).ToLookup(t => t.ContentId);
            var result = items.Select(i => new
            {
                i.Id, i.Type, i.Key, i.SortOrder, i.IsDemo, i.IsSystem, i.IsFeatured, i.PostKind, i.CategoryId, i.UpdatedAt,
                translations = trans[i.Id].Select(t => new { t.Lang, t.Title, t.Slug, t.Status, t.PublishAt, t.UpdatedAt, url = Routes.Build(t.Lang, i.Type, t.Slug, i.PostKind) }),
            });
            if (!string.IsNullOrWhiteSpace(q))
                result = result.Where(r => r.translations.Any(t => t.Title.Contains(q, StringComparison.OrdinalIgnoreCase) || t.Slug.Contains(q, StringComparison.OrdinalIgnoreCase))
                                           || (r.Key ?? "").Contains(q, StringComparison.OrdinalIgnoreCase));
            return Results.Ok(result);
        }).RequireAuthorization(Perms.ContentView);

        g.MapGet("/{id:int}", async (int id, Db db) =>
        {
            await using var c = await db.OpenAsync();
            var item = await c.QuerySingleOrDefaultAsync<ContentItem>("SELECT * FROM ContentItems WHERE Id = @id AND IsDeleted = 0", new { id });
            if (item is null) return Results.NotFound();
            var trans = (await c.QueryAsync<ContentTranslation>("SELECT * FROM ContentTranslations WHERE ContentId = @id", new { id })).ToList();
            return Results.Ok(new
            {
                item,
                translations = trans.ToDictionary(t => t.Lang, t => new
                {
                    t.Slug, t.Title, t.Subtitle, t.Summary, t.Body, sections = Json.ParseSections(t.Sections), t.Tags, t.SeoTitle, t.SeoDescription,
                    t.CanonicalUrl, t.OgImage, t.NoIndex, t.Status, t.PublishAt, t.PublishedAt, t.UpdatedAt,
                    url = Routes.Build(t.Lang, item.Type, t.Slug, item.PostKind),
                }),
            });
        }).RequireAuthorization(Perms.ContentView);

        g.MapPost("", async (ContentSaveRequest req, HttpContext ctx, Db db, AccessService access, AuditService audit, CacheVersion cv) =>
        {
            if (!ContentTypes.IsValid(req.Type)) return Results.BadRequest(new { error = "validation", fields = new { type = "invalid" } });
            return await SaveAsync(null, req, ctx, db, access, audit, cv);
        }).RequireAuthorization(Perms.ContentEdit);

        g.MapPut("/{id:int}", async (int id, ContentSaveRequest req, HttpContext ctx, Db db, AccessService access, AuditService audit, CacheVersion cv) =>
            await SaveAsync(id, req, ctx, db, access, audit, cv)).RequireAuthorization(Perms.ContentEdit);

        g.MapDelete("/{id:int}", async (int id, Db db, AuditService audit, CacheVersion cv) =>
        {
            await using var c = await db.OpenAsync();
            var item = await c.QuerySingleOrDefaultAsync<ContentItem>("SELECT * FROM ContentItems WHERE Id = @id AND IsDeleted = 0", new { id });
            if (item is null) return Results.NotFound();
            if (item.IsSystem) return Results.BadRequest(new { error = "system_content" });
            // Soft delete; free slugs by suffixing them so they can be reused.
            await c.ExecuteAsync("UPDATE ContentItems SET IsDeleted = 1, [Key] = NULL, UpdatedAt = SYSUTCDATETIME() WHERE Id = @id; UPDATE ContentTranslations SET Slug = LEFT(Slug, 170) + '--deleted-' + CAST(@id AS NVARCHAR(20)), Status = 'draft' WHERE ContentId = @id", new { id });
            cv.Bump();
            await audit.LogAsync("content.delete", item.Type, id);
            return Results.Ok();
        }).RequireAuthorization(Perms.ContentDelete);

        g.MapDelete("/{id:int}/translations/{lang}", async (int id, string lang, Db db, AuditService audit, CacheVersion cv) =>
        {
            if (!Langs.IsValid(lang) || lang == Langs.Vi) return Results.BadRequest(new { error = "default_language" });
            await using var c = await db.OpenAsync();
            var n = await c.ExecuteAsync("DELETE FROM ContentTranslations WHERE ContentId = @id AND Lang = @lang", new { id, lang });
            cv.Bump();
            await audit.LogAsync("content.translation_delete", "content", id, new { lang });
            return n > 0 ? Results.Ok() : Results.NotFound();
        }).RequireAuthorization(Perms.ContentDelete);

        g.MapGet("/{id:int}/versions", async (int id, string? lang, Db db) =>
        {
            await using var c = await db.OpenAsync();
            var rows = await c.QueryAsync("""
                SELECT TOP 50 v.Id, v.Lang, v.Note, v.CreatedAt, u.FullName AS CreatedByName
                FROM ContentVersions v LEFT JOIN Users u ON u.Id = v.CreatedBy
                WHERE v.ContentId = @id AND (@lang IS NULL OR v.Lang = @lang) ORDER BY v.Id DESC
                """, new { id, lang });
            return Results.Ok(rows);
        }).RequireAuthorization(Perms.ContentView);

        g.MapGet("/{id:int}/versions/{versionId:long}", async (int id, long versionId, Db db) =>
        {
            await using var c = await db.OpenAsync();
            var snap = await c.ExecuteScalarAsync<string?>("SELECT Snapshot FROM ContentVersions WHERE Id = @versionId AND ContentId = @id", new { id, versionId });
            return snap is null ? Results.NotFound() : Results.Text(snap, "application/json");
        }).RequireAuthorization(Perms.ContentView);

        g.MapPost("/{id:int}/versions/{versionId:long}/restore", async (int id, long versionId, HttpContext ctx, Db db, AccessService access, AuditService audit, CacheVersion cv) =>
        {
            await using var c = await db.OpenAsync();
            var v = await c.QuerySingleOrDefaultAsync<(string Lang, string Snapshot)>("SELECT Lang, Snapshot FROM ContentVersions WHERE Id = @versionId AND ContentId = @id", new { id, versionId });
            if (v.Snapshot is null) return Results.NotFound();
            var t = JsonSerializer.Deserialize<TranslationInput>(v.Snapshot, Json.Options)!;
            var user = await access.GetAsync(ctx.User.UserId()!.Value);
            if (!user!.Has(Perms.ContentPublish)) { t.Status = ContentStatus.Draft; }
            var current = await c.QuerySingleOrDefaultAsync<string?>("SELECT Status FROM ContentTranslations WHERE ContentId = @id AND Lang = @Lang", new { id, v.Lang });
            if (!user.Has(Perms.ContentPublish) && current is not null && current != ContentStatus.Draft)
                return Results.Json(new { error = "publish_required" }, statusCode: 403);
            var item = await c.QuerySingleAsync<ContentItem>("SELECT * FROM ContentItems WHERE Id = @id", new { id });
            var req = new ContentSaveRequest
            {
                Type = item.Type, Key = item.Key, SortOrder = item.SortOrder, Icon = item.Icon, Color = item.Color, CoverImage = item.CoverImage,
                Visual = item.Visual, IsDemo = item.IsDemo, IsFeatured = item.IsFeatured, PostKind = item.PostKind, CategoryId = item.CategoryId,
                AuthorId = item.AuthorId, RelatedKeys = item.RelatedKeys, Translations = { [v.Lang] = t },
            };
            await c.CloseAsync();
            return await SaveAsync(id, req, ctx, db, access, audit, cv, $"Restored from version #{versionId}");
        }).RequireAuthorization(Perms.ContentEdit);

        g.MapGet("/{id:int}/preview", async (int id, string lang, ContentRepository repo, PublicContentService svc, HttpContext ctx) =>
        {
            var row = await repo.GetAnyAsync(id, lang);
            if (row is null) return Results.NotFound();
            ctx.Response.Headers.CacheControl = "no-store";
            return Results.Ok(await svc.BuildAsync(row, ctx.Request.Query, preview: true));
        }).RequireAuthorization(Perms.ContentView);
    }

    private static readonly string[] SafeLinkPrefixes = ["/", "#", "https://", "http://", "mailto:", "tel:"];

    public static string? SafeLink(string? link)
    {
        if (string.IsNullOrWhiteSpace(link)) return null;
        link = link.Trim();
        // "//host" and "/\host" are protocol-relative in browsers, i.e. links to another site
        return SafeLinkPrefixes.Any(p => link.StartsWith(p, StringComparison.OrdinalIgnoreCase)) && !link.StartsWith("//") && !link.StartsWith("/\\") ? link : null;
    }

    /// <summary>Image sources: only site-relative paths or https URLs.</summary>
    public static string? SafeImage(string? src)
    {
        if (string.IsNullOrWhiteSpace(src)) return null;
        src = src.Trim();
        return (src.StartsWith('/') && !src.StartsWith("//") && !src.StartsWith("/\\")) || src.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ? src : null;
    }

    private static List<Section> CleanSections(List<Section>? sections) =>
        (sections ?? []).Where(s => Section.Types.Contains(s.Type)).Select(s => s with
        {
            Image = SafeImage(s.Image),
            Video = SafeImage(s.Video),
            Items = s.Items?.Select(i => i with { Link = SafeLink(i.Link), Image = SafeImage(i.Image) }).ToList(),
            Buttons = s.Buttons?.Select(b => b with { Link = SafeLink(b.Link) }).ToList(),
        }).ToList();

    private static async Task<IResult> SaveAsync(int? id, ContentSaveRequest req, HttpContext ctx, Db db, AccessService access, AuditService audit, CacheVersion cv, string? note = null)
    {
        var userId = ctx.User.UserId()!.Value;
        var user = await access.GetAsync(userId);
        var canPublish = user!.Has(Perms.ContentPublish);
        var errors = new Dictionary<string, string>();

        await using var c = await db.OpenAsync();
        ContentItem? existing = null;
        if (id is not null)
        {
            existing = await c.QuerySingleOrDefaultAsync<ContentItem>("SELECT * FROM ContentItems WHERE Id = @id AND IsDeleted = 0", new { id });
            if (existing is null) return Results.NotFound();
            req.Type = existing.Type;
        }
        var type = req.Type!;
        if (type == ContentTypes.Post && req.PostKind is not ("knowledge" or "news")) req.PostKind = "knowledge";
        if (type != ContentTypes.Post) req.PostKind = null;
        if (req.Key is not null && !System.Text.RegularExpressions.Regex.IsMatch(req.Key, "^[a-z0-9][a-z0-9-]{0,99}$")) errors["key"] = "invalid";
        if (existing?.IsSystem == true) req.Key = existing.Key; // system keys are immutable
        if (req.CoverImage is not null && SafeLink(req.CoverImage) is null) errors["coverImage"] = "invalid";
        if (req.Translations.Count == 0) errors["translations"] = "required";

        var existingStatus = id is null
            ? new Dictionary<string, string>()
            : (await c.QueryAsync<(string Lang, string Status)>("SELECT Lang, Status FROM ContentTranslations WHERE ContentId = @id", new { id })).ToDictionary(x => x.Lang, x => x.Status);

        foreach (var (lang, t) in req.Translations)
        {
            var p = $"translations.{lang}.";
            if (!Langs.IsValid(lang)) { errors["translations"] = "invalid_lang"; continue; }
            t.Slug = (t.Slug ?? "").Trim().ToLowerInvariant();
            var isHome = type == ContentTypes.Page && (existing?.Key ?? req.Key) == "home";
            if (isHome) t.Slug = "";
            else if (!Routes.IsValidSlug(t.Slug)) errors[p + "slug"] = "slug";
            else if (type == ContentTypes.Page && Langs.IsValid(t.Slug)) errors[p + "slug"] = "reserved";
            if (string.IsNullOrWhiteSpace(t.Title)) errors[p + "title"] = "required";
            t.Status ??= ContentStatus.Draft;
            if (!ContentStatus.All.Contains(t.Status)) errors[p + "status"] = "invalid";
            if (t.Status == ContentStatus.Scheduled && t.PublishAt is null) errors[p + "publishAt"] = "required";
            if (t.OgImage is not null && SafeLink(t.OgImage) is null) errors[p + "ogImage"] = "invalid";
            if (t.CanonicalUrl is not null && !(t.CanonicalUrl.StartsWith("https://") || t.CanonicalUrl.StartsWith("http://"))) errors[p + "canonicalUrl"] = "url";
            if (!canPublish)
            {
                var prev = existingStatus.GetValueOrDefault(lang, ContentStatus.Draft);
                if (t.Status != ContentStatus.Draft || prev != ContentStatus.Draft)
                    return Results.Json(new { error = "publish_required" }, statusCode: 403);
            }
        }
        if (errors.Count > 0) return Results.BadRequest(new { error = "validation", fields = errors });

        await using var tx = await c.BeginTransactionAsync();
        try
        {
            var args = new
            {
                id, Type = type, req.Key, req.SortOrder, req.Icon, req.Color, req.CoverImage, req.Visual, req.IsDemo, req.IsFeatured,
                req.PostKind, req.CategoryId, req.AuthorId, req.RelatedKeys, userId,
            };
            if (id is null)
            {
                id = await c.ExecuteScalarAsync<int>("""
                    INSERT INTO ContentItems(Type, [Key], SortOrder, Icon, Color, CoverImage, Visual, IsDemo, IsFeatured, PostKind, CategoryId, AuthorId, RelatedKeys, CreatedBy, UpdatedBy)
                    OUTPUT inserted.Id VALUES (@Type, @Key, @SortOrder, @Icon, @Color, @CoverImage, @Visual, @IsDemo, @IsFeatured, @PostKind, @CategoryId, @AuthorId, @RelatedKeys, @userId, @userId)
                    """, args, tx);
            }
            else
            {
                await c.ExecuteAsync("""
                    UPDATE ContentItems SET [Key] = @Key, SortOrder = @SortOrder, Icon = @Icon, Color = @Color, CoverImage = @CoverImage, Visual = @Visual,
                        IsDemo = @IsDemo, IsFeatured = @IsFeatured, PostKind = @PostKind, CategoryId = @CategoryId, AuthorId = @AuthorId, RelatedKeys = @RelatedKeys,
                        UpdatedAt = SYSUTCDATETIME(), UpdatedBy = @userId WHERE Id = @id
                    """, args, tx);
            }

            foreach (var (lang, t) in req.Translations)
            {
                var sections = CleanSections(t.Sections);
                var targs = new
                {
                    id, Type = type, lang, t.Slug, Title = t.Title!.Trim(), t.Subtitle, t.Summary, t.Body,
                    Sections = JsonSerializer.Serialize(sections, Json.Options), t.Tags, t.SeoTitle, t.SeoDescription, t.CanonicalUrl, t.OgImage, t.NoIndex,
                    t.Status, PublishAt = t.Status == ContentStatus.Scheduled ? t.PublishAt : null, userId,
                };
                var updated = await c.ExecuteAsync("""
                    UPDATE ContentTranslations SET Slug = @Slug, Title = @Title, Subtitle = @Subtitle, Summary = @Summary, Body = @Body, Sections = @Sections,
                        Tags = @Tags, SeoTitle = @SeoTitle, SeoDescription = @SeoDescription, CanonicalUrl = @CanonicalUrl, OgImage = @OgImage, NoIndex = @NoIndex,
                        PublishedAt = CASE WHEN @Status = 'published' AND Status <> 'published' THEN SYSUTCDATETIME() ELSE PublishedAt END,
                        Status = @Status, PublishAt = @PublishAt, UpdatedAt = SYSUTCDATETIME(), UpdatedBy = @userId
                    WHERE ContentId = @id AND Lang = @lang
                    """, targs, tx);
                if (updated == 0)
                    await c.ExecuteAsync("""
                        INSERT INTO ContentTranslations(ContentId, ContentType, Lang, Slug, Title, Subtitle, Summary, Body, Sections, Tags, SeoTitle, SeoDescription,
                            CanonicalUrl, OgImage, NoIndex, Status, PublishAt, PublishedAt, UpdatedBy)
                        VALUES (@id, @Type, @lang, @Slug, @Title, @Subtitle, @Summary, @Body, @Sections, @Tags, @SeoTitle, @SeoDescription,
                            @CanonicalUrl, @OgImage, @NoIndex, @Status, @PublishAt, CASE WHEN @Status = 'published' THEN SYSUTCDATETIME() END, @userId)
                        """, targs, tx);
                t.Sections = sections;
                await c.ExecuteAsync("INSERT INTO ContentVersions(ContentId, Lang, Snapshot, Note, CreatedBy) VALUES (@id, @lang, @snap, @note, @userId)",
                    new { id, lang, snap = JsonSerializer.Serialize(t, Json.Options), note, userId }, tx);
            }
            await tx.CommitAsync();
        }
        catch (SqlException ex) when (ex.Number is 2601 or 2627)
        {
            await tx.RollbackAsync();
            return Results.Json(new { error = ex.Message.Contains("Slug") ? "slug_taken" : "key_taken" }, statusCode: 409);
        }

        cv.Bump();
        await audit.LogAsync(existing is null ? "content.create" : "content.update", type, id,
            new { langs = req.Translations.Keys, statuses = req.Translations.ToDictionary(k => k.Key, v => v.Value.Status), note });
        return Results.Ok(new { id });
    }
}
