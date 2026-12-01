namespace IsisFlow.UI.Services;

public sealed record AnamnesisQuestion(string Id, string Label, bool YesNo, string Help = "", bool Required = true, string Type = "text");

public static class DocumentContent
{
    public static IReadOnlyList<(string Label, string Token)> Fields { get; } =
        [("Nome do paciente", "paciente"), ("Primeiro nome", "primeironome"), ("CPF", "cpf"), ("RG", "rg"),
         ("Nascimento", "nascimento"), ("Telefone", "telefone"), ("E-mail", "email"), ("Endereço", "endereco"),
         ("Profissional", "profissional"), ("Clínica", "clinica"), ("Endereço da clínica", "enderecoclinica"),
         ("Telefone da clínica", "telefoneclinica"), ("Data", "data"), ("Data por extenso", "dataextenso")];

    // A question ending in |simnao presents a conditional detail field for positive answers.
    public static List<AnamnesisQuestion> ParseQuestions(string source) => source.StartsWith("schema:", StringComparison.Ordinal)
        ? System.Text.Json.JsonSerializer.Deserialize<List<AnamnesisQuestion>>(source[7..]) ?? []
        : source
        .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .Select((line, index) => new AnamnesisQuestion(index.ToString(System.Globalization.CultureInfo.InvariantCulture),
            line.EndsWith("|simnao", StringComparison.OrdinalIgnoreCase) ? line[..^7].Trim() : line,
            line.EndsWith("|simnao", StringComparison.OrdinalIgnoreCase)))
        .ToList();

    public static string Resolve(string body, string patient, string cpf, string professional, DateTime date) =>
        Resolve(body, new Dictionary<string, string>
        {
            ["paciente"] = patient,
            ["cpf"] = cpf,
            ["profissional"] = professional,
            ["data"] = date.ToString("dd/MM/yyyy")
        });

    public static string Resolve(string body, IReadOnlyDictionary<string, string> fields) =>
        System.Text.RegularExpressions.Regex.Replace(body, @"\{([a-z]+)\}", match =>
            fields.TryGetValue(match.Groups[1].Value, out var value) ? value : match.Value);

    public static string AnswerText(IEnumerable<AnamnesisQuestion> questions, IReadOnlyDictionary<string, string> answers, IReadOnlyDictionary<string, string> details) =>
        string.Join("\n\n", questions.Select(question => $"{question.Label}\n{answers[question.Id]}" +
            (question.YesNo && answers[question.Id] == "Sim" && details[question.Id] != "" ? $"\nDetalhes: {details[question.Id]}" : "")));
}
