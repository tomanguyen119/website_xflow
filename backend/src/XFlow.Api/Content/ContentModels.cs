using System.Text.Json;
using System.Text.Json.Serialization;

namespace XFlow.Api.Content;

public static class ContentTypes
{
    public const string Page = "page";
    public const string Product = "product";
    public const string Solution = "solution";
    public const string Industry = "industry";
    public const string Project = "project";
    public const string Post = "post";
    public const string Job = "job";
    public static readonly string[] All = [Page, Product, Solution, Industry, Project, Post, Job];
    public static bool IsValid(string? t) => t is not null && All.Contains(t);
}

public static class ContentStatus
{
    public const string Draft = "draft";
    public const string Published = "published";
    public const string Scheduled = "scheduled";
    public static readonly string[] All = [Draft, Published, Scheduled];
}

public static class Langs
{
    public const string Vi = "vi";
    public const string En = "en";
    public static readonly string[] All = [Vi, En];
    public static bool IsValid(string? l) => l is Vi or En;
}

public sealed class ContentItem
{
    public int Id { get; set; }
    public string Type { get; set; } = "";
    public string? Key { get; set; }
    public int SortOrder { get; set; }
    public string? Icon { get; set; }
    public string? Color { get; set; }
    public string? CoverImage { get; set; }
    public string? Visual { get; set; }
    public bool IsDemo { get; set; }
    public bool IsSystem { get; set; }
    public bool IsFeatured { get; set; }
    public string? PostKind { get; set; }
    public int? CategoryId { get; set; }
    public int? AuthorId { get; set; }
    public string? RelatedKeys { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class ContentTranslation
{
    public int Id { get; set; }
    public int ContentId { get; set; }
    public string ContentType { get; set; } = "";
    public string Lang { get; set; } = "";
    public string Slug { get; set; } = "";
    public string Title { get; set; } = "";
    public string? Subtitle { get; set; }
    public string? Summary { get; set; }
    public string? Body { get; set; }
    public string? Sections { get; set; }
    public string? Tags { get; set; }
    public string? SeoTitle { get; set; }
    public string? SeoDescription { get; set; }
    public string? CanonicalUrl { get; set; }
    public string? OgImage { get; set; }
    public bool NoIndex { get; set; }
    public string Status { get; set; } = ContentStatus.Draft;
    public DateTime? PublishAt { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

/// <summary>Flattened row: base item joined with one translation.</summary>
public sealed class ContentRow
{
    public int Id { get; set; }
    public string Type { get; set; } = "";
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
    public string Lang { get; set; } = "";
    public string Slug { get; set; } = "";
    public string Title { get; set; } = "";
    public string? Subtitle { get; set; }
    public string? Summary { get; set; }
    public string? Body { get; set; }
    public string? Sections { get; set; }
    public string? Tags { get; set; }
    public string? SeoTitle { get; set; }
    public string? SeoDescription { get; set; }
    public string? CanonicalUrl { get; set; }
    public string? OgImage { get; set; }
    public bool NoIndex { get; set; }
    public string Status { get; set; } = "";
    public DateTime? PublishAt { get; set; }
    public DateTime? PublishedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}

public sealed record SectionItem
{
    public string? Icon { get; init; }
    public string? Title { get; init; }
    public string? Subtitle { get; init; }
    public string? Description { get; init; }
    public string? Link { get; init; }
    /// <summary>Optional image (site-relative path or https URL), e.g. an award photo.</summary>
    public string? Image { get; init; }
    public List<string>? Tags { get; init; }
}

public sealed record SectionButton
{
    public string? Label { get; init; }
    public string? Link { get; init; }
    public string? Style { get; init; }
}

/// <summary>A typed content block rendered by the frontend section renderer.</summary>
public sealed record Section
{
    public string Type { get; init; } = "richtext";
    public string? Anchor { get; init; }
    public string? Eyebrow { get; init; }
    public string? Title { get; init; }
    public string? Subtitle { get; init; }
    public string? Body { get; init; }
    public string? Visual { get; init; }
    /// <summary>Optional photo (split sections) or poster image (video sections).</summary>
    public string? Image { get; init; }
    /// <summary>Video file URL for "video" sections (site path or https).</summary>
    public string? Video { get; init; }
    public string? Variant { get; init; }
    public string? Source { get; init; }
    public string? FormType { get; init; }
    public List<SectionItem>? Items { get; init; }
    public List<SectionButton>? Buttons { get; init; }

    public static readonly string[] Types =
    [
        "hero", "features", "checklist", "steps", "groups", "split", "richtext", "cta", "faq",
        "statement", "form", "product-grid", "industry-grid", "solution-grid", "post-list", "project-grid", "showcase", "contact-info",
        "stats", "logos", "testimonials", "video", "job-list"
    ];
}

public static class Json
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        // Keeps Vietnamese readable while still escaping HTML-sensitive characters (<, >, &, ', ").
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.Create(System.Text.Unicode.UnicodeRanges.All),
    };

    public static List<Section> ParseSections(string? json)
    {
        if (string.IsNullOrWhiteSpace(json)) return [];
        try { return JsonSerializer.Deserialize<List<Section>>(json, Options) ?? []; }
        catch (JsonException) { return []; }
    }
}
