using System.Text.Json;
using Dapper;
using SkiaSharp;
using XFlow.Api.Auth;
using XFlow.Api.Content;
using XFlow.Api.Data;
using XFlow.Api.Infrastructure;

namespace XFlow.Api.Endpoints;

public sealed record MediaUpdateInput(string? AltVi, string? AltEn);

public static class MediaEndpoints
{
    public const long MaxImageSize = 8 * 1024 * 1024;
    private static readonly int[] Widths = [480, 960, 1600];

    public static string MediaRoot(IConfiguration config) =>
        Path.GetFullPath(config["Storage:MediaRoot"] ?? Path.Combine(AppContext.BaseDirectory, "App_Data", "media"));

    public static void Map(RouteGroupBuilder admin)
    {
        admin.MapGet("/media", async (string? q, Db db) =>
        {
            await using var c = await db.OpenAsync();
            return Results.Ok(await c.QueryAsync(
                "SELECT TOP 200 Id, FileName, OriginalName, ContentType, Size, Width, Height, Url, Variants, AltVi, AltEn, CreatedAt FROM Media WHERE (@q IS NULL OR OriginalName LIKE '%' + @q + '%') ORDER BY Id DESC",
                new { q = string.IsNullOrWhiteSpace(q) ? null : q }));
        }).RequireAuthorization(Perms.ContentView);

        admin.MapPost("/media", async (HttpContext ctx, Db db, IConfiguration config, AuditService audit) =>
        {
            if (!ctx.Request.HasFormContentType) return Results.BadRequest(new { error = "invalid_request" });
            var form = await ctx.Request.ReadFormAsync();
            var file = form.Files.GetFile("file");
            if (file is null) return Results.BadRequest(new { error = "validation", fields = new { file = "required" } });
            var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
            if (!FileValidation.ImageTypes.ContainsKey(ext)) return Results.BadRequest(new { error = "validation", fields = new { file = "file_type" } });
            if (file.Length == 0 || file.Length > MaxImageSize) return Results.BadRequest(new { error = "validation", fields = new { file = "file_size" } });
            var (ok, head) = await FileValidation.ReadHeadAsync(file);
            if (!ok || !FileValidation.SignatureMatches(ext, head)) return Results.BadRequest(new { error = "validation", fields = new { file = "file_type" } });

            using var ms = new MemoryStream();
            await file.CopyToAsync(ms);
            ms.Position = 0;
            using var codec = SKCodec.Create(ms);
            if (codec is null) return Results.BadRequest(new { error = "validation", fields = new { file = "file_type" } });
            using var decoded = SKBitmap.Decode(codec);
            if (decoded is null || decoded.Width > 12000 || decoded.Height > 12000) return Results.BadRequest(new { error = "validation", fields = new { file = "file_type" } });
            using var bitmap = ApplyOrientation(decoded, codec.EncodedOrigin);

            var root = MediaRoot(config);
            var folder = DateTime.UtcNow.ToString("yyyy/MM");
            Directory.CreateDirectory(Path.Combine(root, folder));
            var baseName = $"{Guid.NewGuid():N}"[..12] + "-" + Slugify(Path.GetFileNameWithoutExtension(file.FileName));
            var variants = new List<object>();
            string mainUrl = "";
            // Re-encoding strips metadata and neutralises polyglot files; WebP keeps payload small.
            foreach (var w in Widths.Where(w => w < bitmap.Width).Append(Math.Min(bitmap.Width, 2400)).Distinct())
            {
                var h = (int)Math.Round(bitmap.Height * (w / (double)bitmap.Width));
                using var resized = w == bitmap.Width ? bitmap.Copy() : bitmap.Resize(new SKImageInfo(w, h), new SKSamplingOptions(SKCubicResampler.Mitchell));
                using var img = SKImage.FromBitmap(resized);
                using var data = img.Encode(SKEncodedImageFormat.Webp, 82);
                var name = $"{baseName}-{w}.webp";
                await File.WriteAllBytesAsync(Path.Combine(root, folder, name), data.ToArray());
                var url = $"/media/{folder}/{name}";
                variants.Add(new { w, url });
                mainUrl = url;
            }
            await using var c = await db.OpenAsync();
            var id = await c.ExecuteScalarAsync<int>("""
                INSERT INTO Media(FileName, OriginalName, ContentType, Size, Width, Height, Url, Variants, AltVi, AltEn, CreatedBy)
                OUTPUT inserted.Id VALUES (@fn, @orig, 'image/webp', @size, @Width, @Height, @mainUrl, @variants, @altVi, @altEn, @uid)
                """, new
            {
                fn = $"{folder}/{baseName}", orig = FileValidation.SafeFileName(file.FileName), size = file.Length, bitmap.Width, bitmap.Height, mainUrl,
                variants = JsonSerializer.Serialize(variants, Json.Options), altVi = form["altVi"].ToString(), altEn = form["altEn"].ToString(), uid = ctx.User.UserId(),
            });
            await audit.LogAsync("media.upload", "media", id, new { file.FileName });
            return Results.Ok(new { id, url = mainUrl, variants, bitmap.Width, bitmap.Height });
        }).RequireAuthorization(Perms.MediaManage).WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(10 * 1024 * 1024));

        admin.MapPut("/media/{id:int}", async (int id, MediaUpdateInput req, Db db, AuditService audit) =>
        {
            await using var c = await db.OpenAsync();
            var n = await c.ExecuteAsync("UPDATE Media SET AltVi = @AltVi, AltEn = @AltEn WHERE Id = @id", new { req.AltVi, req.AltEn, id });
            await audit.LogAsync("media.update", "media", id);
            return n > 0 ? Results.Ok() : Results.NotFound();
        }).RequireAuthorization(Perms.MediaManage);

        admin.MapDelete("/media/{id:int}", async (int id, Db db, IConfiguration config, AuditService audit) =>
        {
            await using var c = await db.OpenAsync();
            var variants = await c.ExecuteScalarAsync<string?>("SELECT Variants FROM Media WHERE Id = @id", new { id });
            if (variants is null) return Results.NotFound();
            var root = MediaRoot(config);
            foreach (var v in JsonSerializer.Deserialize<List<JsonElement>>(variants) ?? [])
            {
                var url = v.GetProperty("url").GetString() ?? "";
                var full = Path.GetFullPath(Path.Combine(root, url["/media/".Length..]));
                if (full.StartsWith(root, StringComparison.Ordinal) && File.Exists(full)) File.Delete(full);
            }
            await c.ExecuteAsync("DELETE FROM Media WHERE Id = @id", new { id });
            await audit.LogAsync("media.delete", "media", id);
            return Results.Ok();
        }).RequireAuthorization(Perms.MediaManage);
    }

    private static SKBitmap ApplyOrientation(SKBitmap src, SKEncodedOrigin origin)
    {
        if (origin is SKEncodedOrigin.TopLeft or SKEncodedOrigin.Default) return src.Copy();
        var rotate = origin is SKEncodedOrigin.RightTop or SKEncodedOrigin.LeftBottom;
        var result = new SKBitmap(rotate ? src.Height : src.Width, rotate ? src.Width : src.Height);
        using var canvas = new SKCanvas(result);
        switch (origin)
        {
            case SKEncodedOrigin.BottomRight: canvas.RotateDegrees(180, src.Width / 2f, src.Height / 2f); break;
            case SKEncodedOrigin.RightTop: canvas.Translate(result.Width, 0); canvas.RotateDegrees(90); break;
            case SKEncodedOrigin.LeftBottom: canvas.Translate(0, result.Height); canvas.RotateDegrees(270); break;
        }
        canvas.DrawImage(SKImage.FromBitmap(src), 0, 0);
        return result;
    }

    private static string Slugify(string s)
    {
        var normalized = s.Normalize(System.Text.NormalizationForm.FormD);
        var sb = new System.Text.StringBuilder();
        foreach (var ch in normalized)
        {
            if (System.Globalization.CharUnicodeInfo.GetUnicodeCategory(ch) == System.Globalization.UnicodeCategory.NonSpacingMark) continue;
            var c = char.ToLowerInvariant(ch == 'đ' || ch == 'Đ' ? 'd' : ch);
            sb.Append(char.IsAsciiLetterOrDigit(c) ? c : '-');
        }
        var slug = System.Text.RegularExpressions.Regex.Replace(sb.ToString(), "-+", "-").Trim('-');
        return slug.Length == 0 ? "image" : slug.Length > 60 ? slug[..60] : slug;
    }
}
