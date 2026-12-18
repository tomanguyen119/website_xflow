using Dapper;
using XFlow.Api.Data;

namespace XFlow.Api.Content;

public sealed class ContentRepository(Db db)
{
    public const string VisibleSql =
        "(t.Status = 'published' OR (t.Status = 'scheduled' AND t.PublishAt <= SYSUTCDATETIME()))";

    private const string SelectRow = """
        SELECT i.Id, i.Type, i.[Key], i.SortOrder, i.Icon, i.Color, i.CoverImage, i.Visual, i.IsDemo, i.IsFeatured,
               i.PostKind, i.CategoryId, i.AuthorId, i.RelatedKeys,
               t.Lang, t.Slug, t.Title, t.Subtitle, t.Summary, t.Body, t.Sections, t.Tags, t.SeoTitle, t.SeoDescription,
               t.CanonicalUrl, t.OgImage, t.NoIndex, t.Status, t.PublishAt, t.PublishedAt, t.UpdatedAt
        FROM ContentItems i JOIN ContentTranslations t ON t.ContentId = i.Id
        """;

    public async Task<ContentRow?> GetVisibleBySlugAsync(string lang, string type, string slug, string? postKind = null)
    {
        await using var c = await db.OpenAsync();
        return await c.QuerySingleOrDefaultAsync<ContentRow>(
            $"{SelectRow} WHERE i.IsDeleted = 0 AND i.IsDemo = 0 AND t.Lang = @lang AND i.Type = @type AND t.Slug = @slug AND {VisibleSql}" +
            (postKind is null ? "" : " AND i.PostKind = @postKind"),
            new { lang, type, slug, postKind });
    }

    public async Task<ContentRow?> GetAnyAsync(int id, string lang)
    {
        await using var c = await db.OpenAsync();
        return await c.QuerySingleOrDefaultAsync<ContentRow>(
            $"{SelectRow} WHERE i.IsDeleted = 0 AND i.Id = @id AND t.Lang = @lang", new { id, lang });
    }

    public async Task<List<ContentRow>> ListVisibleAsync(string lang, string type, string? postKind = null, int? categoryId = null,
        int limit = 100, int offset = 0, bool featuredOnly = false)
    {
        await using var c = await db.OpenAsync();
        var sql = $"{SelectRow} WHERE i.IsDeleted = 0 AND i.IsDemo = 0 AND t.Lang = @lang AND i.Type = @type AND {VisibleSql}";
        if (postKind is not null) sql += " AND i.PostKind = @postKind";
        if (categoryId is not null) sql += " AND i.CategoryId = @categoryId";
        if (featuredOnly) sql += " AND i.IsFeatured = 1";
        sql += type == ContentTypes.Post
            ? " ORDER BY COALESCE(t.PublishAt, t.PublishedAt, t.UpdatedAt) DESC, i.Id DESC"
            : " ORDER BY i.SortOrder, i.Id";
        sql += " OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY";
        return (await c.QueryAsync<ContentRow>(sql, new { lang, type, postKind, categoryId, limit, offset })).ToList();
    }

    public async Task<int> CountVisibleAsync(string lang, string type, string? postKind, int? categoryId)
    {
        await using var c = await db.OpenAsync();
        var sql = $"SELECT COUNT(*) FROM ContentItems i JOIN ContentTranslations t ON t.ContentId = i.Id WHERE i.IsDeleted = 0 AND i.IsDemo = 0 AND t.Lang = @lang AND i.Type = @type AND {VisibleSql}";
        if (postKind is not null) sql += " AND i.PostKind = @postKind";
        if (categoryId is not null) sql += " AND i.CategoryId = @categoryId";
        return await c.ExecuteScalarAsync<int>(sql, new { lang, type, postKind, categoryId });
    }

    /// <summary>URLs of the visible translations of an item, keyed by language (used for hreflang + language switcher).</summary>
    public async Task<Dictionary<string, string>> GetAlternatesAsync(int contentId)
    {
        await using var c = await db.OpenAsync();
        var rows = await c.QueryAsync<(string Lang, string Slug, string Type, string? PostKind)>(
            $"SELECT t.Lang, t.Slug, i.Type, i.PostKind FROM ContentItems i JOIN ContentTranslations t ON t.ContentId = i.Id WHERE i.Id = @contentId AND {VisibleSql}",
            new { contentId });
        return rows.ToDictionary(r => r.Lang, r => Routes.Build(r.Lang, r.Type, r.Slug, r.PostKind));
    }

    public async Task<List<ContentRow>> GetVisibleByKeysAsync(string lang, string type, IEnumerable<string> keys)
    {
        var list = keys.Where(k => !string.IsNullOrWhiteSpace(k)).Select(k => k.Trim()).ToArray();
        if (list.Length == 0) return [];
        await using var c = await db.OpenAsync();
        return (await c.QueryAsync<ContentRow>(
            $"{SelectRow} WHERE i.IsDeleted = 0 AND i.IsDemo = 0 AND t.Lang = @lang AND i.Type = @type AND i.[Key] IN @list AND {VisibleSql} ORDER BY i.SortOrder",
            new { lang, type, list })).ToList();
    }

    public async Task<List<(string Lang, string Url, DateTime UpdatedAt, int ContentId)>> ListSitemapAsync()
    {
        await using var c = await db.OpenAsync();
        var rows = await c.QueryAsync<(string Lang, string Slug, string Type, string? PostKind, DateTime UpdatedAt, int ContentId)>(
            $"""
            SELECT t.Lang, t.Slug, i.Type, i.PostKind, t.UpdatedAt, i.Id AS ContentId
            FROM ContentItems i JOIN ContentTranslations t ON t.ContentId = i.Id
            WHERE i.IsDeleted = 0 AND i.IsDemo = 0 AND t.NoIndex = 0 AND {VisibleSql} AND NOT (i.Type = 'page' AND i.[Key] = 'thank-you')
            ORDER BY CASE i.Type WHEN 'page' THEN 0 WHEN 'product' THEN 1 WHEN 'solution' THEN 2 WHEN 'industry' THEN 3 WHEN 'project' THEN 4 ELSE 5 END, i.SortOrder, i.Id, t.Lang DESC
            """);
        return rows.Select(r => (r.Lang, Routes.Build(r.Lang, r.Type, r.Slug, r.PostKind), r.UpdatedAt, r.ContentId)).ToList();
    }
}
