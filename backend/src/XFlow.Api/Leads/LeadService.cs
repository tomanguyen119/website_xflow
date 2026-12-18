using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using Dapper;
using XFlow.Api.Content;
using XFlow.Api.Data;
using XFlow.Api.Email;
using XFlow.Api.Infrastructure;

namespace XFlow.Api.Leads;

public sealed record LeadSubmitResult(bool Ok, string? Code, Dictionary<string, string>? Errors);

public sealed class LeadService(Db db, OutboxService outbox, SiteService site, IConfiguration config, ILogger<LeadService> logger)
{
    public const long MaxFileSize = 10 * 1024 * 1024;
    public const int MaxFiles = 3;
    private const string CodeAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    public string PrivateRoot => Path.GetFullPath(config["Storage:PrivateRoot"] ?? Path.Combine(AppContext.BaseDirectory, "App_Data", "private"));

    public static LeadInput FromForm(IFormCollection f)
    {
        string? S(string k, int max)
        {
            var v = f[k].ToString().Trim();
            if (v.Length == 0) return null;
            return v.Length > max ? v[..max] : v;
        }
        return new LeadInput
        {
            Type = S("type", 30) ?? "consultation",
            FullName = S("fullName", 200), JobTitle = S("jobTitle", 200), Company = S("company", 300), Website = S("website", 300),
            Email = S("email", 256), Phone = S("phone", 50), Industry = S("industry", 100), CompanySize = S("companySize", 50),
            ProductKey = S("productKey", 100),
            SystemTypes = f["systemTypes"].SelectMany(v => (v ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)).Distinct().ToList(),
            Message = S("message", 8000), CurrentSoftware = S("currentSoftware", 1000), Budget = S("budget", 100), Timeline = S("timeline", 100),
            PreferredDate = S("preferredDate", 20), PreferredTimeSlot = S("preferredTimeSlot", 50),
            Lang = S("lang", 5) ?? "vi", SourcePage = S("sourcePage", 500), Referrer = S("referrer", 500),
            UtmSource = S("utmSource", 200), UtmMedium = S("utmMedium", 200), UtmCampaign = S("utmCampaign", 200),
            Consent = f["consent"].ToString() is "true" or "on" or "1",
            Honeypot = S("companyFax", 200),
            RenderedAt = long.TryParse(f["renderedAt"], out var ts) ? ts : null,
        };
    }

    public static Dictionary<string, string> Validate(LeadInput i, IReadOnlyList<IFormFile> files)
    {
        var e = new Dictionary<string, string>();
        if (!LeadTypes.All.Contains(i.Type)) e["type"] = "invalid";
        if (!Langs.IsValid(i.Lang)) i.Lang = Langs.Vi;
        if (string.IsNullOrWhiteSpace(i.FullName) || i.FullName.Length < 2) e["fullName"] = "required";
        if (string.IsNullOrWhiteSpace(i.Email)) e["email"] = "required";
        else if (!IsEmail(i.Email)) e["email"] = "email";
        if (string.IsNullOrWhiteSpace(i.Phone)) e["phone"] = "required";
        else if (!System.Text.RegularExpressions.Regex.IsMatch(i.Phone, @"^[+0-9][0-9 .()\-]{7,19}$")) e["phone"] = "phone";
        if (!i.Consent) e["consent"] = "required";
        if (i.Website is not null && !Uri.TryCreate(i.Website.Contains("://") ? i.Website : "https://" + i.Website, UriKind.Absolute, out _)) e["website"] = "url";
        if (i.Industry is not null && !LeadOptions.Industries.Contains(i.Industry)) e["industry"] = "invalid";
        if (i.CompanySize is not null && !LeadOptions.CompanySizes.Contains(i.CompanySize)) e["companySize"] = "invalid";
        if (i.Budget is not null && !LeadOptions.Budgets.Contains(i.Budget)) e["budget"] = "invalid";
        if (i.Timeline is not null && !LeadOptions.Timelines.Contains(i.Timeline)) e["timeline"] = "invalid";
        if (i.ProductKey is not null && !LeadOptions.Products.Contains(i.ProductKey)) e["productKey"] = "invalid";
        if (i.SystemTypes.Any(s => !LeadOptions.SystemTypes.Contains(s))) e["systemTypes"] = "invalid";

        switch (i.Type)
        {
            case "custom_software":
                if (string.IsNullOrWhiteSpace(i.Company)) e["company"] = "required";
                if (string.IsNullOrWhiteSpace(i.JobTitle)) e["jobTitle"] = "required";
                if (i.SystemTypes.Count == 0) e["systemTypes"] = "required";
                if (string.IsNullOrWhiteSpace(i.Message) || i.Message.Length < 20) e["message"] = "min20";
                break;
            case "demo":
                if (string.IsNullOrWhiteSpace(i.Company)) e["company"] = "required";
                if (i.PreferredDate is not null)
                {
                    if (!DateOnly.TryParse(i.PreferredDate, System.Globalization.CultureInfo.InvariantCulture, out var d)) e["preferredDate"] = "date";
                    else if (d < DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7))) e["preferredDate"] = "future";
                }
                if (i.PreferredTimeSlot is not null && !LeadOptions.TimeSlots.Contains(i.PreferredTimeSlot)) e["preferredTimeSlot"] = "invalid";
                break;
            case "contact":
                if (string.IsNullOrWhiteSpace(i.Message)) e["message"] = "required";
                break;
            case "career":
                // job application: the position goes in JobTitle, a CV attachment is mandatory
                if (string.IsNullOrWhiteSpace(i.JobTitle)) e["jobTitle"] = "required";
                if (files.Count == 0) e["attachments"] = "required";
                break;
            default:
                if (string.IsNullOrWhiteSpace(i.Company)) e["company"] = "required";
                break;
        }

        if (files.Count > MaxFiles) e["attachments"] = "too_many";
        foreach (var f in files)
        {
            var ext = Path.GetExtension(f.FileName);
            if (!FileValidation.DocumentTypes.ContainsKey(ext)) { e["attachments"] = "file_type"; break; }
            if (f.Length == 0 || f.Length > MaxFileSize) { e["attachments"] = "file_size"; break; }
        }
        return e;
    }

    private static bool IsEmail(string s)
    {
        if (s.Length > 256 || !s.Contains('@')) return false;
        try { return new MailAddress(s).Address == s; } catch { return false; }
    }

    public static string NewCode()
    {
        var sb = new StringBuilder("XF");
        sb.Append(DateTime.UtcNow.AddHours(7).ToString("yyMMdd")).Append('-');
        Span<byte> bytes = stackalloc byte[5];
        RandomNumberGenerator.Fill(bytes);
        foreach (var b in bytes) sb.Append(CodeAlphabet[b % CodeAlphabet.Length]);
        return sb.ToString();
    }

    public async Task<LeadSubmitResult> SubmitAsync(LeadInput input, IReadOnlyList<IFormFile> files, HttpContext ctx)
    {
        var errors = Validate(input, files);

        // File signatures are validated before anything is stored.
        foreach (var f in files)
        {
            var (ok, head) = await FileValidation.ReadHeadAsync(f);
            if (!ok || !FileValidation.SignatureMatches(Path.GetExtension(f.FileName), head)) { errors["attachments"] = "file_type"; break; }
        }
        if (errors.Count > 0) return new LeadSubmitResult(false, null, errors);

        // Spam traps: hidden honeypot field, or a form submitted implausibly fast. Respond like a success, store nothing.
        var tooFast = input.RenderedAt is { } r && DateTimeOffset.UtcNow.ToUnixTimeMilliseconds() - r < 2500;
        if (!string.IsNullOrEmpty(input.Honeypot) || tooFast)
        {
            logger.LogInformation("Lead submission dropped by spam filter (honeypot={Hp}, tooFast={Fast})", !string.IsNullOrEmpty(input.Honeypot), tooFast);
            return new LeadSubmitResult(true, NewCode(), null);
        }

        var code = NewCode();
        var ipHash = HashIp(ctx.Connection.RemoteIpAddress?.ToString());
        var ua = ctx.Request.Headers.UserAgent.ToString();
        if (ua.Length > 500) ua = ua[..500];

        Directory.CreateDirectory(PrivateRoot);
        var stored = new List<(string Original, string StoredName, string ContentType, long Size)>();
        foreach (var f in files)
        {
            var ext = Path.GetExtension(f.FileName).ToLowerInvariant();
            var storedName = $"{Guid.NewGuid():N}{ext}.bin";
            await using (var fs = File.Create(Path.Combine(PrivateRoot, storedName)))
                await f.CopyToAsync(fs);
            stored.Add((FileValidation.SafeFileName(f.FileName), storedName, FileValidation.DocumentTypes[ext], f.Length));
        }

        await using var c = await db.OpenAsync();
        await using var tx = await c.BeginTransactionAsync();
        var leadId = await c.ExecuteScalarAsync<int>("""
            INSERT INTO Leads(Code, Type, FullName, JobTitle, Company, Website, Email, Phone, Industry, CompanySize, ProductKey, SystemTypes,
                Message, CurrentSoftware, Budget, Timeline, Lang, SourcePage, Referrer, UtmSource, UtmMedium, UtmCampaign, IpHash, UserAgent, ConsentAt)
            OUTPUT inserted.Id
            VALUES (@code, @Type, @FullName, @JobTitle, @Company, @Website, @Email, @Phone, @Industry, @CompanySize, @ProductKey, @SystemTypesCsv,
                @Message, @CurrentSoftware, @Budget, @Timeline, @Lang, @SourcePage, @Referrer, @UtmSource, @UtmMedium, @UtmCampaign, @ipHash, @ua, SYSUTCDATETIME())
            """, new
        {
            code, input.Type, input.FullName, input.JobTitle, input.Company, input.Website, Email = input.Email!.ToLowerInvariant(), input.Phone,
            input.Industry, input.CompanySize, input.ProductKey, SystemTypesCsv = input.SystemTypes.Count == 0 ? null : string.Join(",", input.SystemTypes),
            input.Message, input.CurrentSoftware, input.Budget, input.Timeline, input.Lang, input.SourcePage, input.Referrer,
            input.UtmSource, input.UtmMedium, input.UtmCampaign, ipHash, ua,
        }, tx);

        foreach (var s in stored)
            await c.ExecuteAsync("INSERT INTO LeadAttachments(LeadId, OriginalName, StoredName, ContentType, Size) VALUES (@leadId, @Original, @StoredName, @ContentType, @Size)",
                new { leadId, s.Original, s.StoredName, s.ContentType, s.Size }, tx);

        if (input.Type == "demo")
            await c.ExecuteAsync("INSERT INTO DemoBookings(LeadId, PreferredDate, PreferredTimeSlot) VALUES (@leadId, @date, @slot)",
                new { leadId, date = DateOnly.TryParse(input.PreferredDate, System.Globalization.CultureInfo.InvariantCulture, out var d) ? d.ToDateTime(TimeOnly.MinValue) : (DateTime?)null, slot = input.PreferredTimeSlot }, tx);

        await c.ExecuteAsync("INSERT INTO LeadActivities(LeadId, Type, Content) VALUES (@leadId, 'created', @content)",
            new { leadId, content = $"Lead submitted from {input.SourcePage ?? "website"}" }, tx);

        var lead = await c.QuerySingleAsync<Lead>("SELECT * FROM Leads WHERE Id = @leadId", new { leadId }, tx);
        var replyTo = await site.GetSettingAsync("sales_email");
        await outbox.EnqueueEmailAsync(EmailTemplates.CustomerConfirmation(lead.Lang, lead.Email, lead.FullName, code, TypeLabel(lead.Type, lead.Lang),
            string.IsNullOrWhiteSpace(replyTo) ? null : replyTo, lead.Type), leadId, c, tx);

        var recipients = (await site.GetSettingAsync("lead_notify_emails"))
            .Split([',', ';', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(IsEmail).Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        var adminUrl = $"{(config["Site:BaseUrl"] ?? "").TrimEnd('/')}/admin/leads/{leadId}";
        foreach (var to in recipients)
            await outbox.EnqueueEmailAsync(EmailTemplates.SalesNotification(to, lead, adminUrl, stored.Select(s => s.Original)), leadId, c, tx);
        if (recipients.Count == 0)
            await c.ExecuteAsync("INSERT INTO LeadActivities(LeadId, Type, Content) VALUES (@leadId, 'system', 'No sales notification recipients configured (Settings › lead_notify_emails)')", new { leadId }, tx);

        var webhook = await site.GetSettingAsync("webhook_url");
        if (Uri.TryCreate(webhook, UriKind.Absolute, out var wh) && wh.Scheme is "https" or "http")
            await outbox.EnqueueWebhookAsync(new WebhookMessage(webhook, "lead.created", ToWebhookPayload(lead, stored.Count)), leadId, c, tx);

        await tx.CommitAsync();
        return new LeadSubmitResult(true, code, null);
    }

    public static object ToWebhookPayload(Lead l, int attachmentCount) => new
    {
        l.Id, l.Code, l.Type, l.Status, l.FullName, l.JobTitle, l.Company, l.Website, l.Email, l.Phone, l.Industry, l.CompanySize,
        l.ProductKey, systemTypes = l.SystemTypes?.Split(',') ?? [], l.Message, l.CurrentSoftware, l.Budget, l.Timeline, l.Lang,
        l.SourcePage, l.UtmSource, l.UtmMedium, l.UtmCampaign, attachmentCount, l.CreatedAt,
    };

    public static string TypeLabel(string type, string lang) => (type, lang) switch
    {
        ("demo", "en") => "product demo", ("demo", _) => "đặt lịch demo",
        ("quote", "en") => "quotation", ("quote", _) => "báo giá",
        ("custom_software", "en") => "custom software development", ("custom_software", _) => "thiết kế phần mềm theo yêu cầu",
        ("erp_consulting", "en") => "ERP consulting", ("erp_consulting", _) => "tư vấn giải pháp ERP",
        ("ai_consulting", "en") => "AI consulting", ("ai_consulting", _) => "tư vấn AI cho doanh nghiệp",
        ("contact", "en") => "contact", ("contact", _) => "liên hệ",
        ("career", "en") => "job application", ("career", _) => "ứng tuyển",
        (_, "en") => "consultation", _ => "tư vấn giải pháp",
    };

    private static string? HashIp(string? ip) =>
        ip is null ? null : Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes("xflow-lead:" + ip)))[..32];
}
