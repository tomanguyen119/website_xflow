namespace XFlow.Api.Content;

/// <summary>
/// Language-specific URL structure. Every public URL is /{lang}/... with independent slugs per language.
/// </summary>
public static class Routes
{
    private static readonly Dictionary<(string Type, string Lang), string> Prefixes = new()
    {
        [(ContentTypes.Product, Langs.Vi)] = "san-pham",
        [(ContentTypes.Product, Langs.En)] = "products",
        [(ContentTypes.Solution, Langs.Vi)] = "giai-phap",
        [(ContentTypes.Solution, Langs.En)] = "solutions",
        [(ContentTypes.Industry, Langs.Vi)] = "nganh-nghe",
        [(ContentTypes.Industry, Langs.En)] = "industries",
        [(ContentTypes.Project, Langs.Vi)] = "du-an",
        [(ContentTypes.Project, Langs.En)] = "projects",
        [(ContentTypes.Job, Langs.Vi)] = "tuyen-dung",
        [(ContentTypes.Job, Langs.En)] = "careers",
        [("post:knowledge", Langs.Vi)] = "kien-thuc",
        [("post:knowledge", Langs.En)] = "insights",
        [("post:news", Langs.Vi)] = "tin-tuc",
        [("post:news", Langs.En)] = "news",
    };

    public static string? Prefix(string type, string lang, string? postKind = null)
    {
        var key = type == ContentTypes.Post ? $"post:{postKind ?? "knowledge"}" : type;
        return Prefixes.TryGetValue((key, lang), out var p) ? p : null;
    }

    /// <summary>Find which content type a first path segment belongs to.</summary>
    public static (string Type, string? PostKind)? TypeForPrefix(string lang, string segment)
    {
        foreach (var ((type, l), prefix) in Prefixes)
        {
            if (l != lang || !string.Equals(prefix, segment, StringComparison.Ordinal)) continue;
            if (type.StartsWith("post:", StringComparison.Ordinal)) return (ContentTypes.Post, type[5..]);
            return (type, null);
        }
        return null;
    }

    public static string Build(string lang, string type, string slug, string? postKind = null)
    {
        if (type == ContentTypes.Page)
            return string.IsNullOrEmpty(slug) ? $"/{lang}" : $"/{lang}/{slug}";
        var prefix = Prefix(type, lang, postKind);
        return $"/{lang}/{prefix}/{slug}";
    }

    public static bool IsValidSlug(string? slug) =>
        slug is not null && System.Text.RegularExpressions.Regex.IsMatch(slug, "^[a-z0-9]+(?:-[a-z0-9]+)*$");
}
