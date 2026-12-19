using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Http;
using XFlow.Api.Auth;
using XFlow.Api.Content;
using XFlow.Api.Endpoints;
using XFlow.Api.Infrastructure;
using XFlow.Api.Leads;
using XFlow.Api.Seed;
using System.Text.RegularExpressions;

namespace XFlow.Api.Tests;

public class RoutesTests
{
    [Theory]
    [InlineData("vi", "product", "hronline", null, "/vi/san-pham/hronline")]
    [InlineData("en", "product", "hronline", null, "/en/products/hronline")]
    [InlineData("vi", "post", "abc", "news", "/vi/tin-tuc/abc")]
    [InlineData("en", "post", "abc", "knowledge", "/en/insights/abc")]
    [InlineData("vi", "page", "", null, "/vi")]
    [InlineData("en", "page", "about", null, "/en/about")]
    [InlineData("vi", "job", "ky-su-ai-llm", null, "/vi/tuyen-dung/ky-su-ai-llm")]
    [InlineData("en", "job", "ai-engineer-llm", null, "/en/careers/ai-engineer-llm")]
    public void Build_creates_language_specific_urls(string lang, string type, string slug, string? kind, string expected) =>
        Assert.Equal(expected, Routes.Build(lang, type, slug, kind));

    [Fact]
    public void TypeForPrefix_roundtrips() =>
        Assert.Equal(("post", "news"), Routes.TypeForPrefix("en", "news"));

    [Theory]
    [InlineData("phan-mem-erp", true)]
    [InlineData("Phan-Mem", false)]
    [InlineData("a--b", false)]
    [InlineData("../etc", false)]
    [InlineData("<script>", false)]
    public void Slugs_are_strict(string slug, bool ok) => Assert.Equal(ok, Routes.IsValidSlug(slug));
}

public class SecurityTests
{
    [Theory]
    [InlineData("short1A", "password_too_short")]
    [InlineData("alllowercase123", "password_too_weak")]
    [InlineData("Strong@Pass123", null)]
    public void Password_policy(string pw, string? expected) => Assert.Equal(expected, PasswordPolicy.Validate(pw));

    [Theory]
    [InlineData("javascript:alert(1)", null)]
    [InlineData("//evil.example", null)]
    [InlineData("data:text/html,x", null)]
    [InlineData("/vi/lien-he", "/vi/lien-he")]
    [InlineData("https://zalo.me/1", "https://zalo.me/1")]
    [InlineData("tel:0900000000", "tel:0900000000")]
    public void SafeLink_blocks_script_urls(string input, string? expected) => Assert.Equal(expected, ContentAdminEndpoints.SafeLink(input));

    [Theory]
    [InlineData("/images/awards/sao-khue-2022.webp", "/images/awards/sao-khue-2022.webp")]
    [InlineData("https://cdn.example.com/a.webp", "https://cdn.example.com/a.webp")]
    [InlineData("javascript:alert(1)", null)]
    [InlineData("//evil.example/a.png", null)]
    [InlineData("http://insecure.example/a.png", null)]
    [InlineData("data:image/png;base64,AAAA", null)]
    public void SafeImage_allows_only_site_paths_and_https(string input, string? expected) => Assert.Equal(expected, ContentAdminEndpoints.SafeImage(input));

    [Fact]
    public void File_signatures_must_match_extension()
    {
        Assert.True(FileValidation.SignatureMatches(".pdf", "%PDF-1.7"u8));
        Assert.False(FileValidation.SignatureMatches(".pdf", "MZ\x90\0"u8));
        Assert.True(FileValidation.SignatureMatches(".png", new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D }));
        Assert.False(FileValidation.SignatureMatches(".exe", "MZ"u8));
        Assert.False(FileValidation.SignatureMatches(".txt", new byte[] { 0x41, 0x00 }));
    }

    [Fact]
    public void SafeFileName_strips_paths() =>
        Assert.Equal("passwd", FileValidation.SafeFileName("../../etc/passwd"));
}

public class LeadValidationTests
{
    private static LeadInput Valid() => new()
    {
        Type = "consultation", FullName = "Nguyen Van A", Email = "a@example.com", Phone = "0901234567",
        Company = "Company", Consent = true, Lang = "vi",
    };

    [Fact]
    public void Valid_lead_has_no_errors() => Assert.Empty(LeadService.Validate(Valid(), []));

    [Fact]
    public void Missing_fields_and_consent_are_rejected()
    {
        var e = LeadService.Validate(new LeadInput { Type = "consultation" }, []);
        Assert.Equal("required", e["fullName"]);
        Assert.Equal("required", e["email"]);
        Assert.Equal("required", e["phone"]);
        Assert.Equal("required", e["consent"]);
    }

    [Fact]
    public void Invalid_email_phone_and_enum_values_are_rejected()
    {
        var i = Valid();
        i.Email = "not-an-email"; i.Phone = "abc"; i.ProductKey = "x'; DROP TABLE Leads;--";
        var e = LeadService.Validate(i, []);
        Assert.Equal("email", e["email"]);
        Assert.Equal("phone", e["phone"]);
        Assert.Equal("invalid", e["productKey"]);
    }

    [Fact]
    public void Custom_software_requires_scope()
    {
        var i = Valid(); i.Type = "custom_software";
        var e = LeadService.Validate(i, []);
        Assert.Contains("jobTitle", e.Keys);
        Assert.Contains("systemTypes", e.Keys);
        Assert.Equal("min20", e["message"]);
    }

    [Fact]
    public void Career_application_requires_position_and_cv_but_not_company()
    {
        var i = Valid(); i.Type = "career"; i.Company = null;
        var e = LeadService.Validate(i, []);
        Assert.Equal("required", e["jobTitle"]);
        Assert.Equal("required", e["attachments"]);
        Assert.DoesNotContain("company", e.Keys);

        i.JobTitle = "Software Engineer";
        var cv = new FormFile(new MemoryStream([1, 2, 3]), 0, 3, "attachments", "cv.pdf");
        Assert.Empty(LeadService.Validate(i, [cv]));
    }

    [Fact]
    public void Disallowed_attachment_types_are_rejected()
    {
        var file = new FormFile(new MemoryStream([1, 2, 3]), 0, 3, "attachments", "setup.exe");
        Assert.Equal("file_type", LeadService.Validate(Valid(), [file])["attachments"]);
    }
}

public class JobPostingTests
{
    private static ContentRow Row(string tags) => new()
    {
        Id = 1, Type = ContentTypes.Job, Lang = "en", Slug = "ai-engineer-llm", Title = "AI Engineer", Subtitle = "AI & Data",
        Summary = "Bring AI <b>into</b> workflows.", Body = "## What you will do\n- Build **RAG**\n- Ship agents\n\nApply below.", Tags = tags,
        PublishedAt = new DateTime(2026, 12, 18), UpdatedAt = new DateTime(2026, 12, 18),
    };

    [Fact]
    public void JobPosting_has_required_google_fields_and_safe_html()
    {
        var j = PublicContentService.JobPosting(Row("Full-time, Ho Chi Minh City, 2+ years of experience"), "xFlow AI", "https://x/en/careers/ai-engineer-llm", "https://x");
        Assert.Equal("JobPosting", j["@type"]);
        Assert.Equal("AI Engineer", j["title"]);
        Assert.Equal("2026-12-18", j["datePosted"]);
        Assert.Equal("FULL_TIME", j["employmentType"]);
        Assert.NotNull(j["jobLocation"]);
        Assert.False(j.ContainsKey("baseSalary"));
        var paid = PublicContentService.JobPosting(Row("Full-time, VND 20–32 million gross"), "xFlow AI", "https://x/a", "https://x");
        var value = (Dictionary<string, object>)((Dictionary<string, object>)paid["baseSalary"]!)["value"];
        Assert.Equal(20_000_000L, value["minValue"]);
        Assert.Equal(32_000_000L, value["maxValue"]);
        var html = (string)j["description"]!;
        Assert.Contains("<h2>What you will do</h2><ul><li>Build <strong>RAG</strong></li><li>Ship agents</li></ul>", html);
        Assert.Contains("&lt;b&gt;into&lt;/b&gt;", html); // source markup is encoded, never passed through
    }

    [Fact]
    public void JobPosting_detects_internships_and_skips_unknown_location()
    {
        var j = PublicContentService.JobPosting(Row("Internship, Remote"), "xFlow AI", "https://x/a", "https://x");
        Assert.Equal("INTERN", j["employmentType"]);
        Assert.False(j.ContainsKey("jobLocation"));
    }
}

public class SeedContentTests
{
    private static readonly Regex Vietnamese = new("[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]", RegexOptions.IgnoreCase);
    private static readonly List<SeedItem> Items = Seeder.LoadContent();

    [Fact]
    public void Ten_job_openings_are_seeded_with_job_descriptions()
    {
        var jobs = Items.Where(i => i.Type == ContentTypes.Job).ToList();
        Assert.Equal(10, jobs.Count);
        Assert.All(jobs, j =>
        {
            Assert.Contains("## ", j.Vi!.Body);
            Assert.Contains("## ", j.En!.Body);
            Assert.False(string.IsNullOrWhiteSpace(j.Vi.Tags));
            Assert.DoesNotMatch(Vietnamese, j.En.Title + j.En.Summary + j.En.Body + j.En.Tags + j.En.Subtitle);
        });
    }

    [Fact]
    public void Seed_content_loads_and_slugs_are_valid_and_unique()
    {
        Assert.NotEmpty(Items);
        foreach (var lang in new[] { "vi", "en" })
        {
            var urls = Items.Select(i => (i, t: lang == "vi" ? i.Vi : i.En)).Where(x => x.t is not null)
                .Select(x => Routes.Build(lang, x.i.Type, x.t!.Slug, x.i.PostKind)).ToList();
            Assert.Equal(urls.Count, urls.Distinct().Count());
        }
        Assert.All(Items.SelectMany(i => new[] { i.Vi, i.En }).Where(t => t is not null && t.Slug != ""), t => Assert.True(Routes.IsValidSlug(t!.Slug), t!.Slug));
    }

    [Fact]
    public void Section_types_are_known() =>
        Assert.All(Items.SelectMany(i => new[] { i.Vi, i.En }).Where(t => t?.Sections is not null).SelectMany(t => t!.Sections!),
            s => Assert.Contains(s.Type, Section.Types));

    [Fact]
    public void English_content_contains_no_vietnamese_text()
    {
        foreach (var i in Items.Where(i => i.En is not null))
        {
            var json = System.Text.Json.JsonSerializer.Serialize(i.En, Json.Options);
            // Personal names are allowed per the brief.
            json = json.Replace("Nguyễn Thành Danh", "");
            Assert.False(Vietnamese.IsMatch(json), $"Vietnamese text in EN seed item {i.Key ?? i.En!.Slug}: {Vietnamese.Match(json).Value}");
        }
    }

    [Fact]
    public void Sample_projects_are_flagged_demo_and_published_case_studies_are_customer_stories()
    {
        foreach (var p in Items.Where(i => i.Type == "project"))
        {
            if (p.Key?.StartsWith("demo-") == true) Assert.True(p.Demo, $"Sample project {p.Key} must be flagged demo");
            else
            {
                // Real case studies are only HrOnline customer stories rewritten from published sources (see backend/tools/customers).
                Assert.False(p.Demo);
                Assert.StartsWith("customer-", p.Key);
                Assert.Equal("hronline", p.Related);
            }
        }
    }
}

public class BlogContentTests
{
    private static readonly string FrontendPublic = Path.GetFullPath(Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "..", "frontend", "public"));
    private static readonly List<SeedItem> Posts = Seeder.LoadContent().Where(i => i.Type is "post" or "project").ToList();

    [Fact]
    public void Every_post_cover_and_inline_image_exists_in_the_repository()
    {
        foreach (var p in Posts.Where(p => p.Cover is not null))
        {
            Assert.True(File.Exists(Path.Combine(FrontendPublic, p.Cover!.TrimStart('/'))), p.Cover);
            foreach (var t in new[] { p.Vi, p.En }.Where(t => t?.Body is not null))
                foreach (Match m in Regex.Matches(t!.Body!, @"!\[[^\]]+\]\((/images/[^)\s]+)\)"))
                    Assert.True(File.Exists(Path.Combine(FrontendPublic, m.Groups[1].Value.TrimStart('/'))), m.Groups[1].Value);
        }
    }

    [Fact]
    public void Blog_articles_have_seo_fields_and_faq_structured_data()
    {
        var blog = Posts.Where(p => p.Key?.StartsWith("blog-") == true).ToList();
        Assert.Equal(150, blog.Count);
        foreach (var t in blog.SelectMany(p => new[] { p.Vi!, p.En! }))
        {
            Assert.InRange(t.SeoTitle!.Length, 30, 60);
            Assert.InRange(t.SeoDescription!.Length, 120, 160);
            Assert.InRange(PublicContentService.MarkdownFaq(t.Body).Count, 3, 6);
        }
    }

    [Fact]
    public void Customer_stories_have_seo_fields_cover_and_faq_in_both_languages()
    {
        var stories = Posts.Where(p => p.Key?.StartsWith("customer-") == true).ToList();
        Assert.Equal(24, stories.Count);
        Assert.Equal(stories.Count, stories.Select(s => s.Vi!.Slug).Distinct().Count());
        foreach (var s in stories)
        {
            Assert.Equal($"/images/customers/{s.Key!["customer-".Length..]}.webp", s.Cover);
            foreach (var t in new[] { s.Vi!, s.En! })
            {
                Assert.Contains("HrOnline", t.Title);
                Assert.InRange(t.SeoTitle!.Length, 30, 60);
                Assert.InRange(t.SeoDescription!.Length, 120, 160);
                Assert.InRange(PublicContentService.MarkdownFaq(t.Body).Count, 3, 4);
                Assert.Contains("https://hronline.vn/", t.Body);
            }
        }
    }
}

public class CanonicalRedirectTests
{
    private static readonly Uri Canonical = new("https://xflow.vn");

    [Theory]
    [InlineData(false, "xflow.vn", "/vi?a=1", "https://xflow.vn/vi?a=1")]
    [InlineData(false, "www.xflow.vn", "/", "https://xflow.vn/")]
    [InlineData(true, "WWW.xflow.vn", "/en/insights", "https://xflow.vn/en/insights")]
    [InlineData(true, "xflow.vn", "/vi", null)]
    [InlineData(false, "localhost", "/api/health", null)]
    [InlineData(false, "10.0.0.5", "/admin", null)]
    [InlineData(false, "xflow.vn", "/.well-known/acme-challenge/abc", null)]
    public void Redirects_http_and_www_to_canonical_https(bool https, string host, string path, string? expected) =>
        Assert.Equal(expected, XFlow.Api.Infrastructure.CanonicalRedirect.Location(Canonical, https, host, path));
}
