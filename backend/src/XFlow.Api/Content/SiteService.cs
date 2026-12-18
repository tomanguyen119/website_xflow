using Dapper;
using Microsoft.Extensions.Caching.Memory;
using XFlow.Api.Data;

namespace XFlow.Api.Content;

/// <summary>Bumped on every CMS write so cached public data is rebuilt.</summary>
public sealed class CacheVersion
{
    private long _v = 1;
    public long Current => Interlocked.Read(ref _v);
    public void Bump() => Interlocked.Increment(ref _v);
}

public static class SettingKeys
{
    // Public (exposed to the website)
    public static readonly string[] Public =
    [
        "site_name", "site_tagline", "company_legal_name", "company_description_vi", "company_description_en",
        "contact_email", "sales_email", "contact_phone", "hotline", "zalo_phone", "address_vi", "address_en", "website_url",
        "business_hours_vi", "business_hours_en", "tax_code",
        "social_facebook", "social_linkedin", "social_youtube", "social_zalo_oa",
        "logo_light_url", "logo_dark_url", "seo_og_image", "lang_en_enabled", "map_embed_url",
    ];

    // Private (admin only)
    public static readonly string[] Private =
    [
        "lead_notify_emails", "webhook_url", "webhook_secret",
        "seo_default_title_vi", "seo_default_title_en", "seo_default_description_vi", "seo_default_description_en",
        "google_site_verification", "bing_site_verification", "robots_extra",
    ];

    public static bool IsKnown(string key) => Public.Contains(key) || Private.Contains(key);
}

public sealed class SiteService(Db db, IMemoryCache cache, CacheVersion version)
{
    public async Task<Dictionary<string, string>> GetAllSettingsAsync()
    {
        return await cache.GetOrCreateAsync($"settings:{version.Current}", async e =>
        {
            e.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10);
            await using var c = await db.OpenAsync();
            var rows = await c.QueryAsync<(string Key, string? Value)>("SELECT [Key], Value FROM Settings");
            return rows.ToDictionary(r => r.Key, r => r.Value ?? "");
        }) ?? new();
    }

    public async Task<string> GetSettingAsync(string key)
    {
        var all = await GetAllSettingsAsync();
        return all.TryGetValue(key, out var v) ? v : "";
    }

    public async Task<bool> IsLangEnabledAsync(string lang)
    {
        if (lang == Langs.Vi) return true;
        if (lang != Langs.En) return false;
        var v = await GetSettingAsync("lang_en_enabled");
        return !string.Equals(v, "false", StringComparison.OrdinalIgnoreCase);
    }

    public async Task<Dictionary<string, string>> GetPublicSettingsAsync()
    {
        var all = await GetAllSettingsAsync();
        return SettingKeys.Public.ToDictionary(k => k, k => all.TryGetValue(k, out var v) ? v : "");
    }

    public async Task<object?> GetMenuAsync(string location, string lang)
    {
        await using var c = await db.OpenAsync();
        var json = await c.ExecuteScalarAsync<string?>("SELECT Items FROM Menus WHERE Location = @location AND Lang = @lang", new { location, lang });
        if (string.IsNullOrWhiteSpace(json)) return Array.Empty<object>();
        return System.Text.Json.JsonSerializer.Deserialize<System.Text.Json.JsonElement>(json);
    }

    public async Task<Dictionary<string, string>> GetUiOverridesAsync(string lang)
    {
        await using var c = await db.OpenAsync();
        var rows = await c.QueryAsync<(string Key, string Value)>("SELECT [Key], Value FROM UiTranslations WHERE Lang = @lang", new { lang });
        return rows.ToDictionary(r => r.Key, r => r.Value);
    }
}
