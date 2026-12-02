using System.Text.Json;
using System.Text.RegularExpressions;

namespace IsisFlow.UI.Services;

public sealed record RichRun(string Text, bool Bold = false, bool Italic = false, bool Underline = false, bool Strike = false, string Font = "sans", double Size = 16, string Color = "#302b32");
public sealed record RichBlock(string Kind, string Align, RichRun[] Runs);
public sealed record RichBody(RichBlock[] Blocks);

public static class RichDocument
{
    public const string Prefix = "isis-richtext:1\n";
    private static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web);
    public static bool IsRich(string text) => text.StartsWith(Prefix, StringComparison.Ordinal);
    public static RichBody? Read(string text)
    {
        if (!IsRich(text) || text.Length > 2_000_000) return null;
        try
        {
            var body = JsonSerializer.Deserialize<RichBody>(text[Prefix.Length..], Options);
            if (body?.Blocks is null || body.Blocks.Length > 10000 || body.Blocks.Any(block => block is null ||
                block.Kind is not ("paragraph" or "heading" or "bullet" or "number") || block.Align is not ("left" or "center" or "right" or "justify") ||
                block.Runs is null || block.Runs.Length > 10000 || block.Runs.Any(run => run is null || run.Text is null ||
                    run.Font is not ("sans" or "serif" or "mono") || !double.IsFinite(run.Size) || run.Size < 8 || run.Size > 48 ||
                    run.Color is null || !Regex.IsMatch(run.Color, "^#[0-9a-fA-F]{6}$")))) return null;
            return body;
        }
        catch (JsonException) { return null; }
    }
    public static string Write(RichBody body) => Prefix + JsonSerializer.Serialize(body, Options);
    public static string Text(string source) => Read(source) is { } body ? string.Join("\n", body.Blocks.Select(block => string.Concat(block.Runs.Select(run => run.Text)))) : source;
    public static string Resolve(string source, IReadOnlyDictionary<string, string> fields)
    {
        var body = Read(source) ?? throw new InvalidOperationException("O documento formatado não pôde ser lido.");
        // A variable may span multiple runs after part of it has been formatted.
        return Write(body with { Blocks = body.Blocks.Select(block => block with { Runs = ResolveRuns(block.Runs, fields) }).ToArray() });
    }
    private static RichRun[] ResolveRuns(RichRun[] runs, IReadOnlyDictionary<string, string> fields)
    {
        var text = string.Concat(runs.Select(run => run.Text));
        var matches = Regex.Matches(text, @"\{([a-z]+)\}");
        var result = new List<RichRun>();
        var cursor = 0;
        void Copy(int start, int end)
        {
            var offset = 0;
            foreach (var run in runs)
            {
                var from = Math.Max(start - offset, 0); var to = Math.Min(end - offset, run.Text.Length);
                if (to > from) result.Add(run with { Text = run.Text[from..to] });
                offset += run.Text.Length;
            }
        }
        foreach (Match match in matches)
        {
            if (!fields.TryGetValue(match.Groups[1].Value, out var value)) continue;
            Copy(cursor, match.Index);
            var offset = 0; var style = runs.FirstOrDefault() ?? new RichRun("");
            foreach (var run in runs) { if (offset + run.Text.Length > match.Index) { style = run; break; } offset += run.Text.Length; }
            result.Add(style with { Text = value }); cursor = match.Index + match.Length;
        }
        Copy(cursor, text.Length); return result.ToArray();
    }
    public static string Template(string plain)
    {
        var lines = plain.Replace("\r", "").Split('\n');
        return Write(new RichBody(lines.Select((line, index) => new RichBlock(index == 0 ? "heading" : "paragraph", index < 5 ? "center" : "left",
            [new RichRun(line, Bold: index == 0 || line.StartsWith("Paciente:", StringComparison.Ordinal), Size: index == 0 ? 22 : 14)])).ToArray()));
    }
}
