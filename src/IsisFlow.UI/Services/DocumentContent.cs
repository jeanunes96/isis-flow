namespace IsisFlow.UI.Services;

public sealed record AnamnesisQuestion(string Id, string Label, bool YesNo, string Help = "", bool Required = true, string Type = "text", string[]? Options = null);

public static class DocumentContent
{
    public static IReadOnlyDictionary<string, string> QuestionTypes { get; } = new Dictionary<string, string>
    {
        ["text"] = "Texto",
        ["longtext"] = "Texto longo",
        ["yesno"] = "Sim ou não",
        ["boolean"] = "Sim ou não com detalhes",
        ["date"] = "Data",
        ["number"] = "Número",
        ["choice"] = "Escolha única",
        ["multi"] = "Marcar várias opções",
        ["satisfaction"] = "Satisfação",
        ["quality"] = "Qualidade",
        ["size"] = "Tamanho",
        ["frequency"] = "Frequência",
        ["intensity"] = "Intensidade",
        ["pain"] = "Escala EVA (0–10)",
        ["evolution"] = "Evolução",
        ["agreement"] = "Concordância",
        ["info"] = "Texto informativo / declaração"
    };

    public static string[] Choices(AnamnesisQuestion question) => question.Type switch
    {
        "choice" or "multi" => question.Options ?? [],
        "yesno" or "boolean" => ["Não", "Sim", "Não informado"],
        "satisfaction" => ["Muito insatisfeita", "Insatisfeita", "Neutra", "Satisfeita", "Muito satisfeita"],
        "quality" => ["Muito ruim", "Ruim", "Regular", "Boa", "Muito boa"],
        "size" => ["Pequeno", "Médio", "Grande"],
        "frequency" => ["Nunca", "Raramente", "Às vezes", "Frequentemente", "Sempre"],
        "intensity" => ["Nenhuma", "Leve", "Moderada", "Intensa"],
        "pain" => Enumerable.Range(0, 11).Select(value => value.ToString(System.Globalization.CultureInfo.InvariantCulture)).ToArray(),
        "evolution" => ["Piorou", "Sem mudança", "Melhorou"],
        "agreement" => ["Discordo", "Concordo parcialmente", "Concordo"],
        _ => question.YesNo ? ["Não", "Sim", "Não informado"] : []
    };

    public static bool ValidAnswer(AnamnesisQuestion question, string value)
    {
        if (question.Type == "info") return true;
        if (string.IsNullOrWhiteSpace(value)) return !question.Required;
        var choices = Choices(question);
        if (question.Type == "multi") return value.Split('\n').All(option => choices.Contains(option, StringComparer.Ordinal));
        if (choices.Length > 0) return choices.Contains(value, StringComparer.Ordinal);
        return question.Type switch
        {
            "date" => DateOnly.TryParseExact(value, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out _),
            "number" => decimal.TryParse(value, System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out _),
            _ => true
        };
    }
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
        RichDocument.IsRich(body) ? RichDocument.Resolve(body, fields) : System.Text.RegularExpressions.Regex.Replace(body, @"\{([a-z]+)\}", match =>
            fields.TryGetValue(match.Groups[1].Value, out var value) ? value : match.Value);

    public static string AnswerText(IEnumerable<AnamnesisQuestion> questions, IReadOnlyDictionary<string, string> answers, IReadOnlyDictionary<string, string> details) =>
        string.Join("\n\n", questions.Select(question => question.Type == "info" ? $"{question.Label}\n{question.Help}" : $"{question.Label}\n{answers[question.Id]}" +
            (question.YesNo && answers[question.Id] == "Sim" && details[question.Id] != "" ? $"\nDetalhes: {details[question.Id]}" : "")));
}
