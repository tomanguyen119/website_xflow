using Dapper;
using Microsoft.Extensions.Caching.Memory;
using XFlow.Api.Data;

namespace XFlow.Api.Content;

public sealed record NavItem(int Id, string Key, string Title, string? Subtitle, string? Summary, string? Icon, string? Color, string? Visual, string Url, string? RelatedKeys, bool IsFeatured, List<string> Tags);
public sealed record CategoryDto(int Id, string Key, string Name, string Slug, string? Description);
public sealed record AuthorDto(int Id, string Name, string? Avatar, string? JobTitle, string? Bio);

public sealed record ContentDto
{
    public int Id { get; init; }
    public string Type { get; init; } = "";
    public string? Key { get; init; }
    public string Title { get; init; } = "";
    public string? Subtitle { get; init; }
    public string? Summary { get; init; }
    public string? Body { get; init; }
    public List<Section> Sections { get; init; } = [];
    public List<string> Tags { get; init; } = [];
    public string? Icon { get; init; }
    public string? Color { get; init; }
    public string? Visual { get; init; }
    public string? CoverImage { get; init; }
    public string? PostKind { get; init; }
    public string Url { get; init; } = "";
    public DateTime? PublishedAt { get; init; }
    public DateTime UpdatedAt { get; init; }
    public CategoryDto? Category { get; init; }
    public AuthorDto? Author { get; init; }
    public bool IsDemo { get; init; }
    public string Status { get; init; } = "";
}

public sealed record CardDto(int Id, string Type, string? Key, string Title, string? Subtitle, string? Summary, string? Icon, string? Color,
    string? Visual, string? CoverImage, string Url, DateTime? PublishedAt, CategoryDto? Category, List<string> Tags);

public sealed record PagedList(List<CardDto> Items, int Total, int Page, int PageSize);

public sealed record SeoDto(string Title, string Description, string Canonical, string? OgImage, bool NoIndex, string OgType, List<object> JsonLd);

public sealed record ResolvedPage
{
    public string Kind { get; init; } = "";
    public string Lang { get; init; } = "";
    public string Path { get; init; } = "";
    public Dictionary<string, string> Alternates { get; init; } = new();
    public SeoDto Seo { get; init; } = null!;
    public ContentDto Item { get; init; } = null!;
    public List<CardDto> Related { get; init; } = [];
    public Dictionary<string, PagedList> Collections { get; init; } = new();
    public List<BreadcrumbDto> Breadcrumbs { get; init; } = [];
}

public sealed record BreadcrumbDto(string Title, string Url);

public sealed class PublicContentService(ContentRepository repo, SiteService site, Db db, IMemoryCache cache, CacheVersion version, IConfiguration config)
{
    public string BaseUrl => (config["Site:BaseUrl"] ?? "http://localhost:5080").TrimEnd('/');

    private static readonly System.Text.RegularExpressions.Regex FaqHeading =
        new(@"^##\s+(Câu hỏi thường gặp|Frequently asked questions|FAQ)\s*$", System.Text.RegularExpressions.RegexOptions.Multiline | System.Text.RegularExpressions.RegexOptions.IgnoreCase);

    /// <summary>Extracts "### question" + answer paragraphs from an article's FAQ section (for FAQPage structured data).</summary>
    public static List<(string Q, string A)> MarkdownFaq(string? body)
    {
        var result = new List<(string, string)>();
        if (string.IsNullOrEmpty(body)) return result;
        var m = FaqHeading.Match(body);
        if (!m.Success) return result;
        var rest = body[(m.Index + m.Length)..];
        var end = System.Text.RegularExpressions.Regex.Match(rest, @"^##\s", System.Text.RegularExpressions.RegexOptions.Multiline);
        if (end.Success) rest = rest[..end.Index];
        foreach (var block in System.Text.RegularExpressions.Regex.Split(rest, @"^###\s+", System.Text.RegularExpressions.RegexOptions.Multiline).Skip(1))
        {
            var nl = block.IndexOf('\n');
            if (nl < 0) continue;
            var q = block[..nl].Trim();
            var a = System.Text.RegularExpressions.Regex.Replace(block[nl..], @"\[([^\]]+)\]\([^)]*\)", "$1");
            a = System.Text.RegularExpressions.Regex.Replace(a, @"[*_`>#]", "").Trim();
            a = System.Text.RegularExpressions.Regex.Replace(a, @"\s+", " ");
            if (q.Length > 0 && a.Length > 0) result.Add((q, a));
        }
        return result;
    }

    public async Task<List<CategoryDto>> GetCategoriesAsync(string lang)
    {
        return await cache.GetOrCreateAsync($"cats:{lang}:{version.Current}", async e =>
        {
            e.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10);
            await using var c = await db.OpenAsync();
            return (await c.QueryAsync<CategoryDto>(
                "SELECT c.Id, c.[Key], t.Name, t.Slug, t.Description FROM Categories c JOIN CategoryTranslations t ON t.CategoryId = c.Id AND t.Lang = @lang ORDER BY c.SortOrder, c.Id",
                new { lang })).ToList();
        }) ?? [];
    }

    private async Task<AuthorDto?> GetAuthorAsync(int? id, string lang)
    {
        if (id is null) return null;
        await using var c = await db.OpenAsync();
        return await c.QuerySingleOrDefaultAsync<AuthorDto>(
            "SELECT a.Id, a.Name, a.Avatar, t.JobTitle, t.Bio FROM Authors a LEFT JOIN AuthorTranslations t ON t.AuthorId = a.Id AND t.Lang = @lang WHERE a.Id = @id",
            new { id, lang });
    }

    public async Task<List<NavItem>> GetNavAsync(string lang, string type)
    {
        return await cache.GetOrCreateAsync($"nav:{lang}:{type}:{version.Current}", async e =>
        {
            e.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10);
            var rows = await repo.ListVisibleAsync(lang, type, limit: 200);
            return rows.Select(r => new NavItem(r.Id, r.Key ?? r.Slug, r.Title, r.Subtitle, r.Summary, r.Icon, r.Color, r.Visual,
                Routes.Build(lang, type, r.Slug, r.PostKind), r.RelatedKeys, r.IsFeatured, SplitTags(r.Tags))).ToList();
        }) ?? [];
    }

    public async Task<object> GetBootstrapAsync(string lang)
    {
        return (await cache.GetOrCreateAsync($"boot:{lang}:{version.Current}", async e =>
        {
            e.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(10);
            var settings = await site.GetPublicSettingsAsync();
            return (object)new
            {
                lang,
                languages = new[] { Langs.Vi }.Concat(await site.IsLangEnabledAsync(Langs.En) ? [Langs.En] : Array.Empty<string>()),
                settings,
                menus = new
                {
                    header = await site.GetMenuAsync("header", lang),
                    footer = await site.GetMenuAsync("footer", lang),
                },
                products = await GetNavAsync(lang, ContentTypes.Product),
                solutions = await GetNavAsync(lang, ContentTypes.Solution),
                industries = await GetNavAsync(lang, ContentTypes.Industry),
                categories = await GetCategoriesAsync(lang),
                ui = await site.GetUiOverridesAsync(lang),
            };
        }))!;
    }

    private CardDto ToCard(ContentRow r, List<CategoryDto>? cats = null) => new(
        r.Id, r.Type, r.Key, r.Title, r.Subtitle, r.Summary, r.Icon, r.Color, r.Visual, r.CoverImage,
        Routes.Build(r.Lang, r.Type, r.Slug, r.PostKind), r.PublishAt ?? r.PublishedAt,
        cats?.FirstOrDefault(c => c.Id == r.CategoryId), SplitTags(r.Tags));

    public static List<string> SplitTags(string? tags) =>
        string.IsNullOrWhiteSpace(tags) ? [] : tags.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).ToList();

    public async Task<ContentDto> ToDtoAsync(ContentRow r)
    {
        var cats = await GetCategoriesAsync(r.Lang);
        return new ContentDto
        {
            Id = r.Id, Type = r.Type, Key = r.Key, Title = r.Title, Subtitle = r.Subtitle, Summary = r.Summary, Body = r.Body,
            Sections = Json.ParseSections(r.Sections), Tags = SplitTags(r.Tags), Icon = r.Icon, Color = r.Color, Visual = r.Visual,
            CoverImage = r.CoverImage, PostKind = r.PostKind, Url = Routes.Build(r.Lang, r.Type, r.Slug, r.PostKind),
            PublishedAt = r.PublishAt ?? r.PublishedAt, UpdatedAt = r.UpdatedAt,
            Category = cats.FirstOrDefault(c => c.Id == r.CategoryId), Author = await GetAuthorAsync(r.AuthorId, r.Lang),
            IsDemo = r.IsDemo, Status = r.Status,
        };
    }

    /// <summary>Resolve a public URL path (e.g. /vi/san-pham/hronline) into renderable page data. Null = 404.</summary>
    public async Task<ResolvedPage?> ResolveAsync(string path, IQueryCollection? query = null)
    {
        var segments = path.Trim('/').Split('/', StringSplitOptions.RemoveEmptyEntries);
        if (segments.Length == 0 || segments.Length > 3) return null;
        var lang = segments[0];
        if (!Langs.IsValid(lang) || !await site.IsLangEnabledAsync(lang)) return null;

        ContentRow? row = null;
        if (segments.Length == 1)
        {
            row = await repo.GetVisibleBySlugAsync(lang, ContentTypes.Page, "");
        }
        else if (segments.Length == 2)
        {
            row = await repo.GetVisibleBySlugAsync(lang, ContentTypes.Page, segments[1]);
        }
        else
        {
            var t = Routes.TypeForPrefix(lang, segments[1]);
            if (t is null) return null;
            row = await repo.GetVisibleBySlugAsync(lang, t.Value.Type, segments[2], t.Value.PostKind);
        }
        if (row is null) return null;
        return await BuildAsync(row, query, preview: false);
    }

    public async Task<ResolvedPage> BuildAsync(ContentRow row, IQueryCollection? query, bool preview)
    {
        var lang = row.Lang;
        var dto = await ToDtoAsync(row);
        var alternates = preview ? new Dictionary<string, string>() : await repo.GetAlternatesAsync(row.Id);
        if (!await site.IsLangEnabledAsync(Langs.En)) alternates.Remove(Langs.En);
        var related = new List<CardDto>();
        var cats = await GetCategoriesAsync(lang);

        switch (row.Type)
        {
            case ContentTypes.Post:
            {
                var sameKind = await repo.ListVisibleAsync(lang, ContentTypes.Post, row.PostKind, row.CategoryId, limit: 4);
                if (sameKind.Count(p => p.Id != row.Id) < 3)
                    sameKind = sameKind.Concat(await repo.ListVisibleAsync(lang, ContentTypes.Post, row.PostKind, null, limit: 6)).DistinctBy(p => p.Id).ToList();
                related = sameKind.Where(p => p.Id != row.Id).Take(3).Select(p => ToCard(p, cats)).ToList();
                break;
            }
            case ContentTypes.Industry:
            case ContentTypes.Project:
            case ContentTypes.Solution:
                related = (await repo.GetVisibleByKeysAsync(lang, ContentTypes.Product, (row.RelatedKeys ?? "").Split(',')))
                    .Select(p => ToCard(p)).ToList();
                break;
            case ContentTypes.Job:
                related = (await repo.ListVisibleAsync(lang, ContentTypes.Job, limit: 50))
                    .Where(j => j.Id != row.Id).Take(3).Select(j => ToCard(j)).ToList();
                break;
            case ContentTypes.Product:
                related = (await repo.ListVisibleAsync(lang, ContentTypes.Industry, limit: 50))
                    .Where(i => (i.RelatedKeys ?? "").Split(',', StringSplitOptions.TrimEntries).Contains(row.Key))
                    .Select(i => ToCard(i)).ToList();
                break;
        }

        // Collections requested by list sections
        var collections = new Dictionary<string, PagedList>();
        foreach (var s in dto.Sections)
        {
            if (s.Type == "post-list")
            {
                var kind = s.Source == "news" ? "news" : "knowledge";
                var paged = s.Variant == "paged";
                var pageSize = paged ? 9 : 3;
                var page = paged && int.TryParse(query?["page"], out var p) && p > 0 ? p : 1;
                int? catId = null;
                var catSlug = paged ? query?["category"].ToString() : null;
                if (!string.IsNullOrEmpty(catSlug)) catId = cats.FirstOrDefault(c => c.Slug == catSlug)?.Id;
                var items = await repo.ListVisibleAsync(lang, ContentTypes.Post, kind, catId, pageSize, (page - 1) * pageSize);
                var total = paged ? await repo.CountVisibleAsync(lang, ContentTypes.Post, kind, catId) : items.Count;
                collections[$"posts:{kind}"] = new PagedList(items.Select(i => ToCard(i, cats)).ToList(), total, page, pageSize);
            }
            else if (s.Type == "job-list")
            {
                var items = await repo.ListVisibleAsync(lang, ContentTypes.Job, limit: 50);
                collections["jobs"] = new PagedList(items.Select(i => ToCard(i)).ToList(), items.Count, 1, 50);
            }
            else if (s.Type == "project-grid")
            {
                var items = await repo.ListVisibleAsync(lang, ContentTypes.Project, limit: 50);
                collections["projects"] = new PagedList(items.Select(i => ToCard(i)).ToList(), items.Count, 1, 50);
            }
        }

        var url = Routes.Build(lang, row.Type, row.Slug, row.PostKind);
        var breadcrumbs = await BuildBreadcrumbsAsync(row, lang, url);
        return new ResolvedPage
        {
            Kind = row.Type == ContentTypes.Page ? $"page:{row.Key ?? "custom"}" : row.Type,
            Lang = lang,
            Path = url,
            Alternates = alternates,
            Item = dto,
            Related = related,
            Collections = collections,
            Breadcrumbs = breadcrumbs,
            Seo = await BuildSeoAsync(row, dto, url, breadcrumbs),
        };
    }

    private async Task<List<BreadcrumbDto>> BuildBreadcrumbsAsync(ContentRow row, string lang, string url)
    {
        var home = new BreadcrumbDto(lang == Langs.Vi ? "Trang chủ" : "Home", $"/{lang}");
        if (row.Type == ContentTypes.Page)
            return row.Slug == "" ? [] : [home, new BreadcrumbDto(row.Title, url)];
        var prefix = Routes.Prefix(row.Type, lang, row.PostKind)!;
        var index = await repo.GetVisibleBySlugAsync(lang, ContentTypes.Page, prefix);
        var list = new List<BreadcrumbDto> { home };
        if (index is not null) list.Add(new BreadcrumbDto(index.Title, $"/{lang}/{prefix}"));
        list.Add(new BreadcrumbDto(row.Title, url));
        return list;
    }

    /// <summary>
    /// schema.org JobPosting for Google Jobs. Tags carry the job facts shown on the page
    /// (employment type, city, experience…); the body (Markdown) is the full job description.
    /// </summary>
    public static Dictionary<string, object?> JobPosting(ContentRow row, string siteName, string canonical, string baseUrl)
    {
        var tags = SplitTags(row.Tags);
        bool Has(params string[] words) => tags.Any(t => words.Any(w => t.Contains(w, StringComparison.OrdinalIgnoreCase)));
        var employment = Has("thực tập", "intern") ? "INTERN" : Has("bán thời gian", "part-time") ? "PART_TIME" : "FULL_TIME";
        var posted = row.PublishAt ?? row.PublishedAt ?? row.UpdatedAt;
        var job = new Dictionary<string, object?>
        {
            ["@context"] = "https://schema.org", ["@type"] = "JobPosting",
            ["title"] = row.Title,
            ["description"] = SimpleMarkdown.ToHtml($"{row.Summary}\n\n{row.Body}"),
            ["datePosted"] = posted.ToString("yyyy-MM-dd"),
            ["validThrough"] = posted.AddDays(90).ToString("yyyy-MM-dd'T'23:59:59"),
            ["employmentType"] = employment,
            ["directApply"] = true,
            ["url"] = canonical,
            ["hiringOrganization"] = new Dictionary<string, string> { ["@type"] = "Organization", ["name"] = siteName, ["sameAs"] = baseUrl, ["logo"] = baseUrl + "/brand/xflow-ai-logo.png" },
        };
        if (!string.IsNullOrWhiteSpace(row.Subtitle)) job["occupationalCategory"] = row.Subtitle;
        // Salary range tag such as "Lương 20–32 triệu (gross)" / "VND 20–32 million gross" (million VND per month).
        var salary = tags.Select(t => System.Text.RegularExpressions.Regex.Match(t, @"(\d+)\s*[–-]\s*(\d+)\s*(triệu|million)", System.Text.RegularExpressions.RegexOptions.IgnoreCase))
            .FirstOrDefault(m => m.Success);
        if (salary is not null)
            job["baseSalary"] = new Dictionary<string, object>
            {
                ["@type"] = "MonetaryAmount", ["currency"] = "VND",
                ["value"] = new Dictionary<string, object>
                {
                    ["@type"] = "QuantitativeValue", ["unitText"] = "MONTH",
                    ["minValue"] = long.Parse(salary.Groups[1].Value) * 1_000_000, ["maxValue"] = long.Parse(salary.Groups[2].Value) * 1_000_000,
                },
            };
        if (Has("Hồ Chí Minh", "Ho Chi Minh"))
            job["jobLocation"] = new Dictionary<string, object>
            {
                ["@type"] = "Place",
                ["address"] = new Dictionary<string, string> { ["@type"] = "PostalAddress", ["addressLocality"] = "Ho Chi Minh City", ["addressRegion"] = "Ho Chi Minh", ["addressCountry"] = "VN" },
            };
        return job;
    }

    private async Task<SeoDto> BuildSeoAsync(ContentRow row, ContentDto dto, string url, List<BreadcrumbDto> crumbs)
    {
        var settings = await site.GetAllSettingsAsync();
        string S(string k) => settings.TryGetValue(k, out var v) ? v : "";
        var siteName = string.IsNullOrWhiteSpace(S("site_name")) ? "xFlow AI" : S("site_name");
        var isHome = row.Type == ContentTypes.Page && row.Slug == "";
        var baseTitle = !string.IsNullOrWhiteSpace(row.SeoTitle) ? row.SeoTitle! : row.Title;
        var title = isHome ? (string.IsNullOrWhiteSpace(row.SeoTitle) ? $"{siteName} – {S($"seo_default_title_{row.Lang}")}".TrimEnd(' ', '–') : row.SeoTitle!)
                           : $"{baseTitle} | {siteName}";
        var desc = FirstNonEmpty(row.SeoDescription, row.Summary, S($"seo_default_description_{row.Lang}"), siteName)!;
        if (desc.Length > 300) desc = desc[..297] + "...";
        var canonical = !string.IsNullOrWhiteSpace(row.CanonicalUrl) ? row.CanonicalUrl! : BaseUrl + url;
        var og = FirstNonEmpty(row.OgImage, row.CoverImage, S("seo_og_image"), "/brand/og-default.png");
        if (og is not null && og.StartsWith('/')) og = BaseUrl + og;

        var jsonLd = new List<object>
        {
            new Dictionary<string, object?>
            {
                ["@context"] = "https://schema.org", ["@type"] = "Organization", ["name"] = siteName,
                ["url"] = BaseUrl, ["logo"] = BaseUrl + "/brand/xflow-ai-logo.png",
                ["slogan"] = "Enterprise AI Platform",
                ["email"] = NullIfEmpty(S("contact_email")), ["telephone"] = NullIfEmpty(S("contact_phone")),
                ["sameAs"] = new[] { S("social_facebook"), S("social_linkedin"), S("social_youtube") }.Where(x => !string.IsNullOrWhiteSpace(x)).ToArray(),
            }.Where(kv => kv.Value is not null).ToDictionary(kv => kv.Key, kv => kv.Value),
        };
        if (isHome)
            jsonLd.Add(new Dictionary<string, object> { ["@context"] = "https://schema.org", ["@type"] = "WebSite", ["name"] = siteName, ["url"] = BaseUrl + $"/{row.Lang}", ["inLanguage"] = row.Lang });
        if (crumbs.Count > 1)
            jsonLd.Add(new Dictionary<string, object>
            {
                ["@context"] = "https://schema.org", ["@type"] = "BreadcrumbList",
                ["itemListElement"] = crumbs.Select((c, i) => new Dictionary<string, object> { ["@type"] = "ListItem", ["position"] = i + 1, ["name"] = c.Title, ["item"] = BaseUrl + c.Url }).ToArray(),
            });
        // Posts are articles; published case studies (projects) are described as articles too.
        if (row.Type == ContentTypes.Post || (row.Type == ContentTypes.Project && !row.IsDemo))
            jsonLd.Add(new Dictionary<string, object?>
            {
                ["@context"] = "https://schema.org",
                ["@type"] = row.Type == ContentTypes.Project ? "Article" : row.PostKind == "news" ? "NewsArticle" : "BlogPosting",
                ["headline"] = row.Title, ["description"] = desc, ["inLanguage"] = row.Lang, ["mainEntityOfPage"] = canonical,
                ["datePublished"] = (row.PublishAt ?? row.PublishedAt ?? row.UpdatedAt).ToString("o"), ["dateModified"] = row.UpdatedAt.ToString("o"),
                ["image"] = og,
                ["author"] = dto.Author is null ? new Dictionary<string, string> { ["@type"] = "Organization", ["name"] = siteName } : new Dictionary<string, string> { ["@type"] = "Person", ["name"] = dto.Author.Name },
                ["publisher"] = new Dictionary<string, object> { ["@type"] = "Organization", ["name"] = siteName, ["logo"] = new Dictionary<string, string> { ["@type"] = "ImageObject", ["url"] = BaseUrl + "/brand/xflow-ai-logo.png" } },
            });
        if (row.Type == ContentTypes.Job)
            jsonLd.Add(JobPosting(row, siteName, canonical, BaseUrl));
        if (row.Type == ContentTypes.Product)
            jsonLd.Add(new Dictionary<string, object>
            {
                ["@context"] = "https://schema.org", ["@type"] = "SoftwareApplication", ["name"] = row.Title,
                ["description"] = desc, ["applicationCategory"] = "BusinessApplication", ["operatingSystem"] = "Web",
                ["url"] = canonical, ["publisher"] = new Dictionary<string, string> { ["@type"] = "Organization", ["name"] = siteName },
            });
        if (row.Type == ContentTypes.Solution)
            jsonLd.Add(new Dictionary<string, object>
            {
                ["@context"] = "https://schema.org", ["@type"] = "Service", ["name"] = row.Title, ["description"] = desc,
                ["provider"] = new Dictionary<string, string> { ["@type"] = "Organization", ["name"] = siteName }, ["url"] = canonical,
            });
        var faq = dto.Sections.FirstOrDefault(s => s.Type == "faq" && s.Items is { Count: > 0 });
        var faqPairs = faq is not null
            ? faq.Items!.Select(i => (Q: i.Title ?? "", A: i.Description ?? "")).ToList()
            : row.Type is ContentTypes.Post or ContentTypes.Project ? MarkdownFaq(row.Body) : [];
        if (faqPairs.Count > 0)
            jsonLd.Add(new Dictionary<string, object>
            {
                ["@context"] = "https://schema.org", ["@type"] = "FAQPage",
                ["mainEntity"] = faqPairs.Select(p => new Dictionary<string, object> { ["@type"] = "Question", ["name"] = p.Q, ["acceptedAnswer"] = new Dictionary<string, string> { ["@type"] = "Answer", ["text"] = p.A } }).ToArray(),
            });

        return new SeoDto(title, desc, canonical, og, row.NoIndex || row.Key == "thank-you", row.Type == ContentTypes.Post ? "article" : "website", jsonLd);
    }

    private static string? NullIfEmpty(string? s) => string.IsNullOrWhiteSpace(s) ? null : s;
    private static string? FirstNonEmpty(params string?[] values) => values.FirstOrDefault(v => !string.IsNullOrWhiteSpace(v));
}
