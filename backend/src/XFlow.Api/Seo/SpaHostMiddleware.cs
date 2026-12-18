using System.Net;
using System.Text;
using System.Text.Json;
using XFlow.Api.Content;

namespace XFlow.Api.Seo;

/// <summary>
/// Serves the React SPA shell for every non-API route and injects server-rendered SEO tags
/// (title, description, canonical, hreflang, Open Graph, JSON-LD) plus the resolved page data,
/// so crawlers and social previews get complete metadata on the first response.
/// </summary>
public sealed class SpaHostMiddleware(RequestDelegate next, IWebHostEnvironment env, ILogger<SpaHostMiddleware> logger)
{
    private string? _template;
    private DateTime _templateStamp;

    public async Task InvokeAsync(HttpContext ctx, PublicContentService content, SiteService site)
    {
        var path = ctx.Request.Path.Value ?? "/";
        if (!(HttpMethods.IsGet(ctx.Request.Method) || HttpMethods.IsHead(ctx.Request.Method))
            || path.StartsWith("/api/", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/media/", StringComparison.OrdinalIgnoreCase)
            || Path.HasExtension(path))
        {
            await next(ctx);
            return;
        }

        if (path == "/")
        {
            ctx.Response.Redirect("/vi", permanent: false);
            return;
        }

        var template = LoadTemplate();
        if (template is null)
        {
            await next(ctx);
            return;
        }

        if (path.TrimEnd('/') is "/admin" || path.StartsWith("/admin/", StringComparison.OrdinalIgnoreCase)
            || path.StartsWith("/preview/", StringComparison.OrdinalIgnoreCase))
        {
            await WriteAsync(ctx, template, "vi", """
                <title>xFlow AI CMS</title>
                <meta name="robots" content="noindex, nofollow">
                """, null, 200, noStore: true);
            return;
        }

        // Normalise trailing slash
        if (path.Length > 1 && path.EndsWith('/'))
        {
            ctx.Response.Redirect(path.TrimEnd('/') + ctx.Request.QueryString, permanent: true);
            return;
        }

        var segs = path.Trim('/').Split('/');
        var lang = Langs.IsValid(segs[0]) ? segs[0] : Langs.Vi;
        ResolvedPage? page = null;
        try
        {
            page = await content.ResolveAsync(path, ctx.Request.Query);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Failed to resolve {Path}", path);
        }

        if (page is null)
        {
            var notFoundTitle = lang == Langs.En ? "Page not found | xFlow AI" : "Không tìm thấy trang | xFlow AI";
            await WriteAsync(ctx, template, lang, $"""
                <title>{Enc(notFoundTitle)}</title>
                <meta name="robots" content="noindex">
                """, null, 404);
            return;
        }

        var head = await BuildHeadAsync(page, content.BaseUrl, site);
        await WriteAsync(ctx, template, page.Lang, head, page, 200);
    }

    private static async Task<string> BuildHeadAsync(ResolvedPage page, string baseUrl, SiteService site)
    {
        var s = page.Seo;
        var sb = new StringBuilder();
        sb.AppendLine($"<title>{Enc(s.Title)}</title>");
        sb.AppendLine($"<meta name=\"description\" content=\"{Enc(s.Description)}\">");
        sb.AppendLine($"<link rel=\"canonical\" href=\"{Enc(s.Canonical)}\">");
        if (s.NoIndex) sb.AppendLine("<meta name=\"robots\" content=\"noindex, follow\">");
        foreach (var (lang, url) in page.Alternates.OrderBy(a => a.Key))
            sb.AppendLine($"<link rel=\"alternate\" hreflang=\"{lang}\" href=\"{Enc(baseUrl + url)}\">");
        if (page.Alternates.TryGetValue(Langs.Vi, out var xdef))
            sb.AppendLine($"<link rel=\"alternate\" hreflang=\"x-default\" href=\"{Enc(baseUrl + xdef)}\">");
        sb.AppendLine($"<meta property=\"og:type\" content=\"{s.OgType}\">");
        sb.AppendLine($"<meta property=\"og:site_name\" content=\"xFlow AI\">");
        sb.AppendLine($"<meta property=\"og:title\" content=\"{Enc(s.Title)}\">");
        sb.AppendLine($"<meta property=\"og:description\" content=\"{Enc(s.Description)}\">");
        sb.AppendLine($"<meta property=\"og:url\" content=\"{Enc(s.Canonical)}\">");
        sb.AppendLine($"<meta property=\"og:locale\" content=\"{(page.Lang == Langs.Vi ? "vi_VN" : "en_US")}\">");
        foreach (var alt in page.Alternates.Keys.Where(k => k != page.Lang))
            sb.AppendLine($"<meta property=\"og:locale:alternate\" content=\"{(alt == Langs.Vi ? "vi_VN" : "en_US")}\">");
        if (!string.IsNullOrEmpty(s.OgImage))
        {
            sb.AppendLine($"<meta property=\"og:image\" content=\"{Enc(s.OgImage)}\">");
            sb.AppendLine($"<meta name=\"twitter:image\" content=\"{Enc(s.OgImage)}\">");
        }
        // Article covers are the LCP element but are rendered client-side; preloading them from
        // the server HTML lets the browser fetch the image in parallel with the JS bundle.
        if (page.Item.Type == ContentTypes.Post && !string.IsNullOrEmpty(page.Item.CoverImage) && page.Item.CoverImage.StartsWith('/'))
            sb.AppendLine($"<link rel=\"preload\" as=\"image\" href=\"{Enc(page.Item.CoverImage)}\" fetchpriority=\"high\">");
        sb.AppendLine("<meta name=\"twitter:card\" content=\"summary_large_image\">");
        sb.AppendLine($"<meta name=\"twitter:title\" content=\"{Enc(s.Title)}\">");
        sb.AppendLine($"<meta name=\"twitter:description\" content=\"{Enc(s.Description)}\">");
        var gsv = await site.GetSettingAsync("google_site_verification");
        if (!string.IsNullOrWhiteSpace(gsv)) sb.AppendLine($"<meta name=\"google-site-verification\" content=\"{Enc(gsv)}\">");
        var bsv = await site.GetSettingAsync("bing_site_verification");
        if (!string.IsNullOrWhiteSpace(bsv)) sb.AppendLine($"<meta name=\"msvalidate.01\" content=\"{Enc(bsv)}\">");
        foreach (var ld in s.JsonLd)
            sb.AppendLine($"<script type=\"application/ld+json\">{SafeJson(ld)}</script>");
        return sb.ToString();
    }

    private static async Task WriteAsync(HttpContext ctx, string template, string lang, string head, ResolvedPage? page, int status, bool noStore = false)
    {
        var html = template
            .Replace("<html lang=\"vi\">", $"<html lang=\"{lang}\">")
            .Replace("<!--XF:HEAD-->", head)
            .Replace("<!--XF:DATA-->", page is null ? "" : $"<script type=\"application/json\" id=\"xf-data\">{SafeJson(page)}</script>");
        ctx.Response.StatusCode = status;
        ctx.Response.ContentType = "text/html; charset=utf-8";
        ctx.Response.Headers.CacheControl = noStore ? "no-store" : "no-cache";
        if (HttpMethods.IsHead(ctx.Request.Method)) return;
        await ctx.Response.WriteAsync(html, Encoding.UTF8);
    }

    private string? LoadTemplate()
    {
        var file = Path.Combine(env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot"), "index.html");
        if (!File.Exists(file)) return null;
        var stamp = File.GetLastWriteTimeUtc(file);
        if (_template is null || stamp != _templateStamp)
        {
            _template = File.ReadAllText(file);
            _templateStamp = stamp;
        }
        return _template;
    }

    private static string Enc(string s) => WebUtility.HtmlEncode(s);

    /// <summary>JSON safe for embedding inside a script element (escapes &lt;, &gt;, &amp; and quotes).</summary>
    private static string SafeJson(object o) => JsonSerializer.Serialize(o, Json.Options);
}
