namespace XFlow.Api.Infrastructure;

public static class FileValidation
{
    private static readonly byte[] Pdf = "%PDF"u8.ToArray();
    private static readonly byte[] Ole = [0xD0, 0xCF, 0x11, 0xE0];
    private static readonly byte[] Zip = [0x50, 0x4B, 0x03, 0x04];
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47];
    private static readonly byte[] Jpg = [0xFF, 0xD8, 0xFF];
    private static readonly byte[] Gif = "GIF8"u8.ToArray();
    private static readonly byte[] Riff = "RIFF"u8.ToArray();

    public static readonly Dictionary<string, string> DocumentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".pdf"] = "application/pdf",
        [".doc"] = "application/msword",
        [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        [".xls"] = "application/vnd.ms-excel",
        [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        [".ppt"] = "application/vnd.ms-powerpoint",
        [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".txt"] = "text/plain",
    };

    public static readonly Dictionary<string, string> ImageTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".webp"] = "image/webp",
        [".gif"] = "image/gif",
    };

    /// <summary>Checks the file signature (magic bytes) matches the extension. Never trust client content-type.</summary>
    public static bool SignatureMatches(string ext, ReadOnlySpan<byte> head)
    {
        ext = ext.ToLowerInvariant();
        return ext switch
        {
            ".pdf" => head.StartsWith(Pdf),
            ".doc" or ".xls" or ".ppt" => head.StartsWith(Ole),
            ".docx" or ".xlsx" or ".pptx" => head.StartsWith(Zip),
            ".png" => head.StartsWith(Png),
            ".jpg" or ".jpeg" => head.StartsWith(Jpg),
            ".gif" => head.StartsWith(Gif),
            ".webp" => head.Length >= 12 && head.StartsWith(Riff) && head.Slice(8, 4).SequenceEqual("WEBP"u8),
            ".txt" => !head.Contains((byte)0),
            _ => false,
        };
    }

    public static async Task<(bool Ok, byte[] Head)> ReadHeadAsync(IFormFile file)
    {
        var buf = new byte[16];
        await using var s = file.OpenReadStream();
        var read = await s.ReadAtLeastAsync(buf, buf.Length, throwOnEndOfStream: false);
        return (read > 0, buf[..read]);
    }

    public static string SafeFileName(string name)
    {
        var baseName = Path.GetFileName(name);
        var invalid = Path.GetInvalidFileNameChars();
        var cleaned = new string(baseName.Select(ch => invalid.Contains(ch) || ch is '<' or '>' or '"' ? '_' : ch).ToArray());
        return cleaned.Length > 150 ? cleaned[^150..] : cleaned;
    }
}
