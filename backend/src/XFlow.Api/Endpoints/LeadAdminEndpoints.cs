using System.Text;
using Dapper;
using XFlow.Api.Auth;
using XFlow.Api.Data;
using XFlow.Api.Infrastructure;
using XFlow.Api.Leads;

namespace XFlow.Api.Endpoints;

public sealed record LeadUpdateInput(string? Status, int? AssignedToId, bool ClearAssignee);
public sealed record LeadActivityInput(string? Type, string? Content);
public sealed record DemoUpdateInput(string? Status, DateTime? ScheduledAt, string? MeetingLink, string? Notes);

public static class LeadAdminEndpoints
{
    private const string ListSql = """
        FROM Leads l LEFT JOIN Users u ON u.Id = l.AssignedToId
        WHERE (@status IS NULL OR l.Status = @status)
          AND (@type IS NULL OR l.Type = @type)
          AND (@product IS NULL OR l.ProductKey = @product)
          AND (@industry IS NULL OR l.Industry = @industry)
          AND (@source IS NULL OR COALESCE(NULLIF(l.UtmSource, ''), 'direct') = @source)
          AND (@assigned IS NULL OR l.AssignedToId = @assigned)
          AND (@excludeSpam = 0 OR l.Status <> 'spam')
          AND (@q IS NULL OR l.FullName LIKE '%' + @q + '%' OR l.Email LIKE '%' + @q + '%' OR l.Company LIKE '%' + @q + '%' OR l.Code LIKE '%' + @q + '%' OR l.Phone LIKE '%' + @q + '%')
          AND (@from IS NULL OR l.CreatedAt >= @from)
          AND (@to IS NULL OR l.CreatedAt < DATEADD(DAY, 1, @to))
        """;

    private static object Filter(HttpRequest r)
    {
        string? Q(string k) { var v = r.Query[k].ToString(); return string.IsNullOrWhiteSpace(v) ? null : v.Trim(); }
        var status = Q("status");
        return new
        {
            status, type = Q("type"), product = Q("product"), industry = Q("industry"), source = Q("source"),
            assigned = int.TryParse(Q("assigned"), out var a) ? a : (int?)null, q = Q("q"),
            from = DateTime.TryParse(Q("from"), out var f) ? f : (DateTime?)null, to = DateTime.TryParse(Q("to"), out var t) ? t : (DateTime?)null,
            excludeSpam = status is null ? 1 : 0,
        };
    }

    public static void Map(RouteGroupBuilder admin)
    {
        var g = admin.MapGroup("/leads");

        g.MapGet("", async (HttpRequest req, Db db) =>
        {
            var page = int.TryParse(req.Query["page"], out var p) && p > 0 ? p : 1;
            var args = new DynamicParameters(Filter(req));
            args.Add("off", (page - 1) * 25);
            await using var c = await db.OpenAsync();
            var rows = await c.QueryAsync($"""
                SELECT l.Id, l.Code, l.Type, l.Status, l.FullName, l.Company, l.Email, l.Phone, l.ProductKey, l.Industry, l.UtmSource, l.Lang,
                       l.CreatedAt, l.AssignedToId, u.FullName AS AssignedToName
                {ListSql} ORDER BY l.Id DESC OFFSET @off ROWS FETCH NEXT 25 ROWS ONLY
                """, args);
            var total = await c.ExecuteScalarAsync<int>($"SELECT COUNT(*) {ListSql}", args);
            return Results.Ok(new { items = rows, total, page, pageSize = 25 });
        }).RequireAuthorization(Perms.LeadsView);

        g.MapGet("/export", async (HttpRequest req, Db db, AuditService audit) =>
        {
            await using var c = await db.OpenAsync();
            var rows = await c.QueryAsync<Lead>($"SELECT l.*, u.FullName AS AssignedToName {ListSql} ORDER BY l.Id DESC", Filter(req));
            var sb = new StringBuilder();
            sb.AppendLine("Code,Type,Status,CreatedAt,FullName,JobTitle,Company,Email,Phone,Industry,CompanySize,Product,SystemTypes,Budget,Timeline,Lang,UtmSource,UtmMedium,UtmCampaign,SourcePage,AssignedTo");
            static string Csv(object? v)
            {
                var s = v?.ToString() ?? "";
                if (s.Length > 0 && "=+-@\t\r".Contains(s[0])) s = "'" + s; // CSV/Excel formula injection guard
                return "\"" + s.Replace("\"", "\"\"") + "\"";
            }
            foreach (var l in rows)
                sb.AppendLine(string.Join(",", new object?[] { l.Code, l.Type, l.Status, l.CreatedAt.ToString("u"), l.FullName, l.JobTitle, l.Company, l.Email, l.Phone, l.Industry, l.CompanySize, l.ProductKey, l.SystemTypes, l.Budget, l.Timeline, l.Lang, l.UtmSource, l.UtmMedium, l.UtmCampaign, l.SourcePage, l.AssignedToName }.Select(Csv)));
            await audit.LogAsync("lead.export", "lead");
            return Results.File(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray(), "text/csv; charset=utf-8", $"xflow-leads-{DateTime.UtcNow:yyyyMMdd}.csv");
        }).RequireAuthorization(Perms.LeadsManage);

        g.MapGet("/{id:int}", async (int id, Db db) =>
        {
            await using var c = await db.OpenAsync();
            var lead = await c.QuerySingleOrDefaultAsync<Lead>("SELECT l.*, u.FullName AS AssignedToName FROM Leads l LEFT JOIN Users u ON u.Id = l.AssignedToId WHERE l.Id = @id", new { id });
            if (lead is null) return Results.NotFound();
            var activities = await c.QueryAsync("SELECT a.Id, a.Type, a.Content, a.CreatedAt, u.FullName AS UserName FROM LeadActivities a LEFT JOIN Users u ON u.Id = a.UserId WHERE a.LeadId = @id ORDER BY a.Id DESC", new { id });
            var attachments = await c.QueryAsync("SELECT Id, OriginalName, ContentType, Size, CreatedAt FROM LeadAttachments WHERE LeadId = @id", new { id });
            var demo = await c.QuerySingleOrDefaultAsync("SELECT * FROM DemoBookings WHERE LeadId = @id", new { id });
            var emails = await c.QueryAsync("SELECT Id, Channel, Status, Attempts, LastError, CreatedAt, ProcessedAt FROM OutboxMessages WHERE LeadId = @id ORDER BY Id", new { id });
            return Results.Ok(new { lead, activities, attachments, demo, outbox = emails });
        }).RequireAuthorization(Perms.LeadsView);

        g.MapPut("/{id:int}", async (int id, LeadUpdateInput req, HttpContext ctx, Db db, AuditService audit) =>
        {
            if (req.Status is not null && !LeadStatuses.All.Contains(req.Status)) return Results.BadRequest(new { error = "validation", fields = new { status = "invalid" } });
            await using var c = await db.OpenAsync();
            var cur = await c.QuerySingleOrDefaultAsync<(string Status, int? AssignedToId)>("SELECT Status, AssignedToId FROM Leads WHERE Id = @id", new { id });
            if (cur.Status is null) return Results.NotFound();
            var uid = ctx.User.UserId();
            if (req.Status is not null && req.Status != cur.Status)
            {
                await c.ExecuteAsync("UPDATE Leads SET Status = @Status, UpdatedAt = SYSUTCDATETIME() WHERE Id = @id", new { req.Status, id });
                await c.ExecuteAsync("INSERT INTO LeadActivities(LeadId, Type, Content, UserId) VALUES (@id, 'status_change', @content, @uid)", new { id, content = $"{cur.Status} → {req.Status}", uid });
            }
            if (req.ClearAssignee || (req.AssignedToId is not null && req.AssignedToId != cur.AssignedToId))
            {
                var newId = req.ClearAssignee ? null : req.AssignedToId;
                string? name = null;
                if (newId is not null)
                {
                    name = await c.ExecuteScalarAsync<string?>("SELECT FullName FROM Users WHERE Id = @newId AND IsActive = 1", new { newId });
                    if (name is null) return Results.BadRequest(new { error = "validation", fields = new { assignedToId = "invalid" } });
                }
                await c.ExecuteAsync("UPDATE Leads SET AssignedToId = @newId, UpdatedAt = SYSUTCDATETIME() WHERE Id = @id", new { newId, id });
                await c.ExecuteAsync("INSERT INTO LeadActivities(LeadId, Type, Content, UserId) VALUES (@id, 'assignment', @content, @uid)", new { id, content = name ?? "—", uid });
            }
            await audit.LogAsync("lead.update", "lead", id, req);
            return Results.Ok();
        }).RequireAuthorization(Perms.LeadsManage);

        g.MapPost("/{id:int}/activities", async (int id, LeadActivityInput req, HttpContext ctx, Db db, AuditService audit) =>
        {
            var type = req.Type is "note" or "call" or "email" or "meeting" ? req.Type : "note";
            if (string.IsNullOrWhiteSpace(req.Content) || req.Content.Length > 5000) return Results.BadRequest(new { error = "validation", fields = new { content = "required" } });
            await using var c = await db.OpenAsync();
            if (await c.ExecuteScalarAsync<int>("SELECT COUNT(*) FROM Leads WHERE Id = @id", new { id }) == 0) return Results.NotFound();
            await c.ExecuteAsync("INSERT INTO LeadActivities(LeadId, Type, Content, UserId) VALUES (@id, @type, @content, @uid); UPDATE Leads SET UpdatedAt = SYSUTCDATETIME() WHERE Id = @id",
                new { id, type, content = req.Content.Trim(), uid = ctx.User.UserId() });
            await audit.LogAsync("lead.activity", "lead", id, new { type });
            return Results.Ok();
        }).RequireAuthorization(Perms.LeadsManage);

        g.MapGet("/{id:int}/attachments/{attId:int}", async (int id, int attId, Db db, LeadService leads, AuditService audit) =>
        {
            await using var c = await db.OpenAsync();
            var a = await c.QuerySingleOrDefaultAsync<(string OriginalName, string StoredName, string ContentType)>(
                "SELECT OriginalName, StoredName, ContentType FROM LeadAttachments WHERE Id = @attId AND LeadId = @id", new { id, attId });
            if (a.StoredName is null) return Results.NotFound();
            var path = Path.Combine(leads.PrivateRoot, a.StoredName);
            if (!File.Exists(path)) return Results.NotFound();
            await audit.LogAsync("lead.attachment_download", "lead", id, new { attId });
            return Results.File(path, a.ContentType, a.OriginalName);
        }).RequireAuthorization(Perms.LeadsView);

        // Demo bookings
        admin.MapGet("/demos", async (string? status, Db db) =>
        {
            await using var c = await db.OpenAsync();
            return Results.Ok(await c.QueryAsync("""
                SELECT d.Id, d.LeadId, d.PreferredDate, d.PreferredTimeSlot, d.ScheduledAt, d.MeetingLink, d.Status, d.Notes, d.UpdatedAt,
                       l.Code, l.FullName, l.Company, l.Email, l.Phone, l.ProductKey, l.CreatedAt, u.FullName AS AssignedToName
                FROM DemoBookings d JOIN Leads l ON l.Id = d.LeadId LEFT JOIN Users u ON u.Id = l.AssignedToId
                WHERE (@status IS NULL OR d.Status = @status) AND l.Status <> 'spam'
                ORDER BY CASE WHEN d.Status IN ('requested','confirmed') THEN 0 ELSE 1 END, COALESCE(d.ScheduledAt, CAST(d.PreferredDate AS DATETIME2), l.CreatedAt)
                """, new { status }));
        }).RequireAuthorization(Perms.LeadsView);

        admin.MapPut("/demos/{id:int}", async (int id, DemoUpdateInput req, HttpContext ctx, Db db, AuditService audit) =>
        {
            if (req.Status is null || !DemoStatuses.All.Contains(req.Status)) return Results.BadRequest(new { error = "validation", fields = new { status = "invalid" } });
            if (req.MeetingLink is not null && req.MeetingLink.Length > 0 && !req.MeetingLink.StartsWith("https://")) return Results.BadRequest(new { error = "validation", fields = new { meetingLink = "url" } });
            await using var c = await db.OpenAsync();
            var leadId = await c.ExecuteScalarAsync<int?>("SELECT LeadId FROM DemoBookings WHERE Id = @id", new { id });
            if (leadId is null) return Results.NotFound();
            await c.ExecuteAsync("UPDATE DemoBookings SET Status = @Status, ScheduledAt = @ScheduledAt, MeetingLink = @MeetingLink, Notes = @Notes, UpdatedAt = SYSUTCDATETIME() WHERE Id = @id",
                new { req.Status, req.ScheduledAt, MeetingLink = string.IsNullOrWhiteSpace(req.MeetingLink) ? null : req.MeetingLink, req.Notes, id });
            await c.ExecuteAsync("INSERT INTO LeadActivities(LeadId, Type, Content, UserId) VALUES (@leadId, 'meeting', @content, @uid)",
                new { leadId, content = $"Demo: {req.Status}{(req.ScheduledAt is { } s ? $" · {s:yyyy-MM-dd HH:mm}" : "")}", uid = ctx.User.UserId() });
            await audit.LogAsync("demo.update", "demo", id, req);
            return Results.Ok();
        }).RequireAuthorization(Perms.LeadsManage);
    }
}
