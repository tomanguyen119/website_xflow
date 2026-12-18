using System.Text;
using System.Xml;
using XFlow.Api.Content;
using XFlow.Api.Leads;

namespace XFlow.Api.Endpoints;

public static class PublicEndpoints
{
    public static void Map(WebApplication app)
    {
        var g = app.MapGroup("/api/public");

        g.MapGet("/bootstrap", async (string? lang, PublicContentService svc, SiteService site, HttpContext ctx) =>
        {
            lang = Langs.IsValid(lang) && await site.IsLangEnabledAsync(lang!) ? lang! : Langs.Vi;
            ctx.Response.Headers.CacheControl = "public, max-age=60";
            return Results.Ok(await svc.GetBootstrapAsync(lang));
        });

        g.MapGet("/resolve", async (string? path, PublicContentService svc, HttpContext ctx) =>
        {
            if (string.IsNullOrWhiteSpace(path) || path.Length > 300) return Results.NotFound();
            var page = await svc.ResolveAsync(path, ctx.Request.Query);
            if (page is null) return Results.NotFound(new { error = "not_found" });
            ctx.Response.Headers.CacheControl = "public, max-age=30";
            return Results.Ok(page);
        });

        g.MapPost("/leads", async (HttpContext ctx, LeadService leads) =>
        {
            if (!ctx.Request.HasFormContentType) return Results.BadRequest(new { error = "invalid_request" });
            var form = await ctx.Request.ReadFormAsync();
            var input = LeadService.FromForm(form);
            var files = form.Files.GetFiles("attachments");
            var result = await leads.SubmitAsync(input, files, ctx);
            return result.Ok
                ? Results.Ok(new { code = result.Code })
                : Results.BadRequest(new { error = "validation", fields = result.Errors });
        })
        .RequireRateLimiting("forms")
        .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(40 * 1024 * 1024))
        .DisableAntiforgery();

        app.MapGet("/sitemap.xml", async (ContentRepository repo, PublicContentService svc, SiteService site, HttpContext ctx) =>
        {
            var entries = await repo.ListSitemapAsync();
            var enOn = await site.IsLangEnabledAsync(Langs.En);
            entries = entries.Where(e => enOn || e.Lang == Langs.Vi).ToList();
            var byContent = entries.GroupBy(e => e.ContentId).ToDictionary(g2 => g2.Key, g2 => g2.ToList());
            var sb = new StringBuilder();
            using (var w = XmlWriter.Create(sb, new XmlWriterSettings { Indent = true, Encoding = Encoding.UTF8 }))
            {
                w.WriteStartDocument();
                w.WriteStartElement("urlset", "http://www.sitemaps.org/schemas/sitemap/0.9");
                w.WriteAttributeString("xmlns", "xhtml", null, "http://www.w3.org/1999/xhtml");
                foreach (var e in entries)
                {
                    w.WriteStartElement("url");
                    w.WriteElementString("loc", svc.BaseUrl + e.Url);
                    w.WriteElementString("lastmod", e.UpdatedAt.ToString("yyyy-MM-dd"));
                    foreach (var alt in byContent[e.ContentId])
                    {
                        w.WriteStartElement("xhtml", "link", "http://www.w3.org/1999/xhtml");
                        w.WriteAttributeString("rel", "alternate");
                        w.WriteAttributeString("hreflang", alt.Lang);
                        w.WriteAttributeString("href", svc.BaseUrl + alt.Url);
                        w.WriteEndElement();
                    }
                    w.WriteEndElement();
                }
                w.WriteEndElement();
            }
            ctx.Response.Headers.CacheControl = "public, max-age=3600";
            return Results.Text(sb.ToString().Replace("encoding=\"utf-16\"", "encoding=\"utf-8\""), "application/xml; charset=utf-8");
        });

        app.MapGet("/robots.txt", async (PublicContentService svc, SiteService site, IConfiguration config) =>
        {
            var sb = new StringBuilder();
            sb.AppendLine("User-agent: *");
            if (config.GetValue("Site:AllowIndexing", true))
            {
                sb.AppendLine("Allow: /");
                sb.AppendLine("Disallow: /admin");
                sb.AppendLine("Disallow: /api/");
                sb.AppendLine("Disallow: /vi/cam-on");
                sb.AppendLine("Disallow: /en/thank-you");
                var extra = await site.GetSettingAsync("robots_extra");
                if (!string.IsNullOrWhiteSpace(extra)) sb.AppendLine(extra.Trim());
            }
            else
            {
                sb.AppendLine("Disallow: /");
            }
            sb.AppendLine();
            sb.AppendLine($"Sitemap: {svc.BaseUrl}/sitemap.xml");
            return Results.Text(sb.ToString(), "text/plain; charset=utf-8");
        });

        app.MapGet("/api/health", () => Results.Ok(new { status = "ok", time = DateTime.UtcNow }));
    }
}
