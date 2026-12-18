using System.Text;
using System.Text.RegularExpressions;

namespace XFlow.Api.Content;

/// <summary>
/// Minimal Markdown → HTML for structured data (JobPosting description): headings, bullet/numbered
/// lists, paragraphs and **bold**. All text is HTML-encoded first, so the output cannot carry markup
/// from the source.
/// </summary>
public static partial class SimpleMarkdown
{
    public static string ToHtml(string markdown)
    {
        var sb = new StringBuilder();
        string? list = null;
        var para = new List<string>();
        void FlushPara()
        {
            if (para.Count > 0) sb.Append("<p>").Append(string.Join(" ", para)).Append("</p>");
            para.Clear();
        }
        void CloseList()
        {
            if (list is not null) sb.Append($"</{list}>");
            list = null;
        }
        foreach (var raw in markdown.Replace("\r", "").Split('\n'))
        {
            var line = raw.Trim();
            if (line.Length == 0) { FlushPara(); CloseList(); continue; }
            var h = Heading().Match(line);
            if (h.Success)
            {
                FlushPara(); CloseList();
                var level = Math.Clamp(h.Groups[1].Length, 2, 4);
                sb.Append($"<h{level}>").Append(Inline(h.Groups[2].Value)).Append($"</h{level}>");
                continue;
            }
            var b = Bullet().Match(line);
            var n = b.Success ? Match.Empty : Numbered().Match(line);
            if (b.Success || n.Success)
            {
                FlushPara();
                var tag = b.Success ? "ul" : "ol";
                if (list != tag) { CloseList(); sb.Append($"<{tag}>"); list = tag; }
                sb.Append("<li>").Append(Inline((b.Success ? b : n).Groups[1].Value)).Append("</li>");
                continue;
            }
            CloseList();
            para.Add(Inline(line));
        }
        FlushPara(); CloseList();
        return sb.ToString();
    }

    private static string Inline(string text)
    {
        var enc = text.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;").Replace("\"", "&quot;");
        enc = Bold().Replace(enc, "<strong>$1</strong>");
        return LinkMd().Replace(enc, "$1");
    }

    [GeneratedRegex(@"^(#{1,6})\s+(.+)$")] private static partial Regex Heading();
    [GeneratedRegex(@"^[-*+]\s+(.+)$")] private static partial Regex Bullet();
    [GeneratedRegex(@"^\d+[.)]\s+(.+)$")] private static partial Regex Numbered();
    [GeneratedRegex(@"\*\*(.+?)\*\*")] private static partial Regex Bold();
    [GeneratedRegex(@"\[([^\]]+)\]\([^)]+\)")] private static partial Regex LinkMd();
}
