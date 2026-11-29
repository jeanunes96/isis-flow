namespace IsisFlow.UI.Services;

public sealed record AnamnesisQuestion(string Id, string Label, bool YesNo);

public static class DocumentContent
{
    // A question ending in |simnao presents a conditional detail field for positive answers.
    public static List<AnamnesisQuestion> ParseQuestions(string source) => source
        .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .Select((line, index) => new AnamnesisQuestion(index.ToString(System.Globalization.CultureInfo.InvariantCulture),
            line.EndsWith("|simnao", StringComparison.OrdinalIgnoreCase) ? line[..^7].Trim() : line,
            line.EndsWith("|simnao", StringComparison.OrdinalIgnoreCase)))
        .ToList();

    public static string Resolve(string body, string patient, string cpf, string professional, DateTime date) => body
        .Replace("{paciente}", patient, StringComparison.Ordinal)
        .Replace("{cpf}", cpf, StringComparison.Ordinal)
        .Replace("{profissional}", professional, StringComparison.Ordinal)
        .Replace("{data}", date.ToString("dd/MM/yyyy", System.Globalization.CultureInfo.GetCultureInfo("pt-BR")), StringComparison.Ordinal);

    public static string AnswerText(IEnumerable<AnamnesisQuestion> questions, IReadOnlyDictionary<string, string> answers, IReadOnlyDictionary<string, string> details) =>
        string.Join("\n\n", questions.Select(question => $"{question.Label}\n{answers[question.Id]}" +
            (question.YesNo && answers[question.Id] == "Sim" && details[question.Id] != "" ? $"\nDetalhes: {details[question.Id]}" : "")));
}
