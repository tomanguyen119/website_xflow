using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Dapper;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;
using XFlow.Api.Content;
using XFlow.Api.Data;

namespace XFlow.Api.Email;

public sealed record EmailMessage(string To, string Subject, string Html, string Text, string? ReplyTo = null);
public sealed record WebhookMessage(string Url, string Event, object Data);

public sealed class SmtpOptions
{
    public string? Host { get; set; }
    public int Port { get; set; } = 587;
    public string? User { get; set; }
    public string? Password { get; set; }
    public string Security { get; set; } = "StartTls"; // None | StartTls | SslOnConnect | Auto
    public string FromEmail { get; set; } = "no-reply@localhost";
    public string FromName { get; set; } = "xFlow AI";
    public bool IsConfigured => !string.IsNullOrWhiteSpace(Host);
}

public sealed class OutboxService(Db db)
{
    public async Task EnqueueEmailAsync(EmailMessage msg, int? leadId, System.Data.IDbConnection? conn = null, System.Data.IDbTransaction? tx = null)
        => await EnqueueAsync("email", msg, leadId, conn, tx);

    public async Task EnqueueWebhookAsync(WebhookMessage msg, int? leadId, System.Data.IDbConnection? conn = null, System.Data.IDbTransaction? tx = null)
        => await EnqueueAsync("webhook", msg, leadId, conn, tx);

    private async Task EnqueueAsync(string channel, object payload, int? leadId, System.Data.IDbConnection? conn, System.Data.IDbTransaction? tx)
    {
        const string sql = "INSERT INTO OutboxMessages(Channel, Payload, LeadId) VALUES (@channel, @payload, @leadId)";
        var args = new { channel, payload = JsonSerializer.Serialize(payload, Json.Options), leadId };
        if (conn is not null) { await conn.ExecuteAsync(sql, args, tx); return; }
        await using var c = await db.OpenAsync();
        await c.ExecuteAsync(sql, args);
    }
}

/// <summary>Background worker delivering queued emails (SMTP) and webhooks with exponential retry.</summary>
public sealed class OutboxWorker(Db db, IConfiguration config, IHttpClientFactory httpFactory, SiteService site, ILogger<OutboxWorker> logger) : BackgroundService
{
    private const int MaxAttempts = 8;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var interval = TimeSpan.FromSeconds(config.GetValue("Outbox:IntervalSeconds", 10));
        while (!stoppingToken.IsCancellationRequested)
        {
            try { await ProcessBatchAsync(stoppingToken); }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested) { logger.LogError(ex, "Outbox processing failed"); }
            try { await Task.Delay(interval, stoppingToken); } catch (TaskCanceledException) { }
        }
    }

    public async Task ProcessBatchAsync(CancellationToken ct)
    {
        var smtp = config.GetSection("Smtp").Get<SmtpOptions>() ?? new SmtpOptions();
        await using var c = await db.OpenAsync(ct);
        // Claim a batch atomically so multiple instances never send twice.
        var batch = (await c.QueryAsync<(long Id, string Channel, string Payload, int Attempts, int? LeadId)>("""
            UPDATE TOP (20) OutboxMessages WITH (READPAST, ROWLOCK)
            SET Status = 'processing', Attempts = Attempts + 1, NextAttemptAt = DATEADD(MINUTE, 5, SYSUTCDATETIME())
            OUTPUT inserted.Id, inserted.Channel, inserted.Payload, inserted.Attempts, inserted.LeadId
            WHERE (Status = 'pending' OR Status = 'processing') AND NextAttemptAt <= SYSUTCDATETIME()
            """)).ToList();

        foreach (var m in batch)
        {
            try
            {
                if (m.Channel == "email")
                {
                    if (!smtp.IsConfigured)
                    {
                        // Keep it pending: it will be delivered as soon as SMTP is configured.
                        await c.ExecuteAsync("UPDATE OutboxMessages SET Status='pending', Attempts = Attempts - 1, LastError = 'SMTP not configured', NextAttemptAt = DATEADD(MINUTE, 5, SYSUTCDATETIME()) WHERE Id = @Id", new { m.Id });
                        continue;
                    }
                    var msg = JsonSerializer.Deserialize<EmailMessage>(m.Payload, Json.Options)!;
                    await SendEmailAsync(smtp, msg, ct);
                    if (m.LeadId is not null)
                        await c.ExecuteAsync("INSERT INTO LeadActivities(LeadId, Type, Content) VALUES (@LeadId, 'email', @content)",
                            new { m.LeadId, content = $"Email sent to {msg.To}: {msg.Subject}" });
                }
                else if (m.Channel == "webhook")
                {
                    var msg = JsonSerializer.Deserialize<WebhookMessage>(m.Payload, Json.Options)!;
                    await SendWebhookAsync(msg, ct);
                }
                await c.ExecuteAsync("UPDATE OutboxMessages SET Status='sent', ProcessedAt = SYSUTCDATETIME(), LastError = NULL WHERE Id = @Id", new { m.Id });
            }
            catch (Exception ex)
            {
                var failed = m.Attempts >= MaxAttempts;
                var delay = Math.Min(Math.Pow(2, m.Attempts), 240);
                await c.ExecuteAsync("UPDATE OutboxMessages SET Status=@status, LastError=@err, NextAttemptAt = DATEADD(MINUTE, @delay, SYSUTCDATETIME()) WHERE Id = @Id",
                    new { status = failed ? "failed" : "pending", err = ex.Message.Length > 1900 ? ex.Message[..1900] : ex.Message, delay = (int)delay, m.Id });
                logger.LogWarning("Outbox {Channel} message {Id} attempt {Attempt} failed: {Error}", m.Channel, m.Id, m.Attempts, ex.Message);
            }
        }
    }

    private static async Task SendEmailAsync(SmtpOptions o, EmailMessage msg, CancellationToken ct)
    {
        var mime = new MimeMessage();
        mime.From.Add(new MailboxAddress(o.FromName, o.FromEmail));
        mime.To.Add(MailboxAddress.Parse(msg.To));
        if (!string.IsNullOrWhiteSpace(msg.ReplyTo)) mime.ReplyTo.Add(MailboxAddress.Parse(msg.ReplyTo));
        mime.Subject = msg.Subject;
        mime.Body = new BodyBuilder { HtmlBody = msg.Html, TextBody = msg.Text }.ToMessageBody();
        using var client = new SmtpClient();
        var sec = Enum.TryParse<SecureSocketOptions>(o.Security, true, out var s) ? s : SecureSocketOptions.StartTls;
        await client.ConnectAsync(o.Host!, o.Port, sec, ct);
        if (!string.IsNullOrEmpty(o.User)) await client.AuthenticateAsync(o.User, o.Password ?? "", ct);
        await client.SendAsync(mime, ct);
        await client.DisconnectAsync(true, ct);
    }

    private async Task SendWebhookAsync(WebhookMessage msg, CancellationToken ct)
    {
        var secret = await site.GetSettingAsync("webhook_secret");
        var body = JsonSerializer.Serialize(new { @event = msg.Event, sentAt = DateTime.UtcNow, data = msg.Data }, Json.Options);
        using var req = new HttpRequestMessage(HttpMethod.Post, msg.Url) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        if (!string.IsNullOrEmpty(secret))
        {
            var sig = Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
            req.Headers.Add("X-XFlow-Signature", $"sha256={sig}");
        }
        req.Headers.Add("X-XFlow-Event", msg.Event);
        var http = httpFactory.CreateClient("webhook");
        using var res = await http.SendAsync(req, ct);
        if (!res.IsSuccessStatusCode) throw new HttpRequestException($"Webhook returned {(int)res.StatusCode}");
    }
}

public static class EmailTemplates
{
    private static string E(string? s) => WebUtility.HtmlEncode(s ?? "");

    private static string Layout(string title, string bodyHtml, string footer) => $$"""
        <!DOCTYPE html><html><head><meta charset="utf-8"><title>{{E(title)}}</title></head>
        <body style="margin:0;background:#F5F8FF;font-family:Inter,Segoe UI,Arial,sans-serif;color:#0B1F4B">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F8FF;padding:32px 0"><tr><td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E3E9F7">
        <tr><td style="background:linear-gradient(120deg,#0B1F4B,#0B1F4B 60%,#8B5CF6);padding:28px 32px">
          <div style="font-size:26px;font-weight:800;font-style:italic;color:#ffffff;letter-spacing:-0.5px">xFlow <span style="color:#06B6D4">AI</span></div>
          <div style="font-size:11px;letter-spacing:4px;color:#BFD3FF;margin-top:4px">ENTERPRISE AI PLATFORM</div>
        </td></tr>
        <tr><td style="padding:32px">{{bodyHtml}}</td></tr>
        <tr><td style="padding:20px 32px;background:#F5F8FF;font-size:12px;color:#5B6B8C">{{footer}}</td></tr>
        </table></td></tr></table></body></html>
        """;

    public static EmailMessage CustomerConfirmation(string lang, string to, string name, string code, string typeLabel, string? replyTo, string? type = null)
    {
        if (type == "career") return CareerConfirmation(lang, to, name, code, replyTo);
        if (lang == Langs.En)
        {
            var html = Layout("We have received your request", $"""
                <h1 style="font-size:22px;margin:0 0 16px">Thank you, {E(name)}.</h1>
                <p style="line-height:1.6">We have received your <strong>{E(typeLabel)}</strong> request. A xFlow AI solution consultant will review your needs and get back to you within one business day.</p>
                <p style="margin:24px 0;padding:16px 20px;background:#F5F8FF;border-radius:12px;border-left:4px solid #06B6D4">Your request reference: <strong style="font-size:18px;color:#0B1F4B">{E(code)}</strong></p>
                <p style="line-height:1.6">Please quote this reference in any follow-up communication. If you have additional documents describing your business processes, simply reply to this email.</p>
                <p style="line-height:1.6">Best regards,<br><strong>The xFlow AI team</strong></p>
                """, "This is an automated message from xFlow AI – Enterprise AI Platform.");
            return new EmailMessage(to, $"[xFlow AI] We have received your request – {code}", html,
                $"Thank you, {name}. We have received your {typeLabel} request. Reference: {code}. Our consultant will contact you within one business day.\n\nxFlow AI", replyTo);
        }
        var htmlVi = Layout("xFlow AI đã nhận yêu cầu của bạn", $"""
            <h1 style="font-size:22px;margin:0 0 16px">Cảm ơn anh/chị {E(name)}.</h1>
            <p style="line-height:1.6">xFlow AI đã nhận được yêu cầu <strong>{E(typeLabel)}</strong> của anh/chị. Chuyên viên tư vấn giải pháp sẽ nghiên cứu nhu cầu và liên hệ lại trong vòng một ngày làm việc.</p>
            <p style="margin:24px 0;padding:16px 20px;background:#F5F8FF;border-radius:12px;border-left:4px solid #06B6D4">Mã yêu cầu tư vấn: <strong style="font-size:18px;color:#0B1F4B">{E(code)}</strong></p>
            <p style="line-height:1.6">Vui lòng sử dụng mã này khi trao đổi tiếp theo. Nếu có thêm tài liệu mô tả quy trình nghiệp vụ, anh/chị có thể phản hồi trực tiếp email này.</p>
            <p style="line-height:1.6">Trân trọng,<br><strong>Đội ngũ xFlow AI</strong></p>
            """, "Đây là email tự động từ xFlow AI – Enterprise AI Platform.");
        return new EmailMessage(to, $"[xFlow AI] Xác nhận yêu cầu tư vấn – {code}", htmlVi,
            $"Cảm ơn anh/chị {name}. xFlow AI đã nhận yêu cầu {typeLabel}. Mã yêu cầu: {code}. Chuyên viên sẽ liên hệ lại trong vòng một ngày làm việc.\n\nxFlow AI", replyTo);
    }

    private static EmailMessage CareerConfirmation(string lang, string to, string name, string code, string? replyTo)
    {
        if (lang == Langs.En)
        {
            var html = Layout("We have received your application", $"""
                <h1 style="font-size:22px;margin:0 0 16px">Thank you, {E(name)}.</h1>
                <p style="line-height:1.6">Thank you for your interest in xFlow AI. We have received your job application and CV. Our recruitment team will review it and contact you if your profile matches a suitable role.</p>
                <p style="margin:24px 0;padding:16px 20px;background:#F5F8FF;border-radius:12px;border-left:4px solid #06B6D4">Application reference: <strong style="font-size:18px;color:#0B1F4B">{E(code)}</strong></p>
                <p style="line-height:1.6">Best regards,<br><strong>The xFlow AI team</strong></p>
                """, "This is an automated message from xFlow AI – Enterprise AI Platform.");
            return new EmailMessage(to, $"[xFlow AI] We have received your application – {code}", html,
                $"Thank you, {name}. We have received your job application. Reference: {code}. Our recruitment team will contact you if your profile matches a suitable role.\n\nxFlow AI", replyTo);
        }
        var htmlVi = Layout("xFlow AI đã nhận hồ sơ ứng tuyển của bạn", $"""
            <h1 style="font-size:22px;margin:0 0 16px">Cảm ơn bạn {E(name)}.</h1>
            <p style="line-height:1.6">Cảm ơn bạn đã quan tâm đến xFlow AI. Chúng tôi đã nhận được hồ sơ ứng tuyển và CV của bạn. Bộ phận tuyển dụng sẽ xem xét và liên hệ khi hồ sơ phù hợp với vị trí cần tuyển.</p>
            <p style="margin:24px 0;padding:16px 20px;background:#F5F8FF;border-radius:12px;border-left:4px solid #06B6D4">Mã hồ sơ: <strong style="font-size:18px;color:#0B1F4B">{E(code)}</strong></p>
            <p style="line-height:1.6">Trân trọng,<br><strong>Đội ngũ xFlow AI</strong></p>
            """, "Đây là email tự động từ xFlow AI – Enterprise AI Platform.");
        return new EmailMessage(to, $"[xFlow AI] Xác nhận đã nhận hồ sơ ứng tuyển – {code}", htmlVi,
            $"Cảm ơn bạn {name}. xFlow AI đã nhận hồ sơ ứng tuyển của bạn. Mã hồ sơ: {code}. Bộ phận tuyển dụng sẽ liên hệ khi hồ sơ phù hợp.\n\nxFlow AI", replyTo);
    }

    public static EmailMessage SalesNotification(string to, Leads.Lead lead, string adminUrl, IEnumerable<string> attachmentNames)
    {
        var rows = new (string Label, string? Value)[]
        {
            ("Mã yêu cầu / Code", lead.Code), ("Loại / Type", lead.Type), ("Họ tên / Name", lead.FullName), ("Chức vụ / Title", lead.JobTitle),
            ("Doanh nghiệp / Company", lead.Company), ("Website", lead.Website), ("Email", lead.Email), ("Điện thoại / Phone", lead.Phone),
            ("Ngành / Industry", lead.Industry), ("Quy mô / Size", lead.CompanySize), ("Sản phẩm / Product", lead.ProductKey),
            ("Loại hệ thống / Systems", lead.SystemTypes), ("Phần mềm hiện tại / Current software", lead.CurrentSoftware),
            ("Ngân sách / Budget", lead.Budget), ("Thời gian / Timeline", lead.Timeline), ("Ngôn ngữ / Language", lead.Lang),
            ("Trang nguồn / Source page", lead.SourcePage), ("UTM", string.Join(" / ", new[] { lead.UtmSource, lead.UtmMedium, lead.UtmCampaign }.Where(x => !string.IsNullOrEmpty(x)))),
            ("Tệp đính kèm / Attachments", string.Join(", ", attachmentNames)),
        };
        var table = string.Join("", rows.Where(r => !string.IsNullOrWhiteSpace(r.Value)).Select(r =>
            $"<tr><td style=\"padding:6px 12px 6px 0;color:#5B6B8C;vertical-align:top;white-space:nowrap\">{E(r.Label)}</td><td style=\"padding:6px 0\"><strong>{E(r.Value)}</strong></td></tr>"));
        var html = Layout("New lead", $"""
            <h1 style="font-size:20px;margin:0 0 16px">Khách hàng tiềm năng mới · New lead {E(lead.Code)}</h1>
            <table role="presentation" style="font-size:14px;border-collapse:collapse">{table}</table>
            <p style="margin-top:20px;white-space:pre-wrap;padding:16px;background:#F5F8FF;border-radius:12px">{E(lead.Message)}</p>
            <p style="margin-top:24px"><a href="{E(adminUrl)}" style="display:inline-block;background:#0B1F4B;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:600">Mở trong CMS / Open in CMS</a></p>
            """, "xFlow AI Lead Management");
        return new EmailMessage(to, $"[Lead] {lead.Code} · {lead.Type} · {lead.Company ?? lead.FullName}", html,
            $"New lead {lead.Code} ({lead.Type})\n{lead.FullName} <{lead.Email}> {lead.Phone}\n{lead.Company}\n\n{lead.Message}\n\n{adminUrl}", lead.Email);
    }
}
