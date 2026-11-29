using System.Text.Json;
using IsisFlow.Domain;

namespace IsisFlow.UI.Services;

public sealed class OpeningHours
{
    public int Day { get; set; }
    public bool Enabled { get; set; }
    public string Opens { get; set; } = "09:00";
    public string Closes { get; set; } = "18:00";
}

public static class ClinicPreferences
{
    public const string DefaultMessage = "Olá, {paciente}! Aqui é da {clinica}. {contexto}";
    public static int IdleMinutes(ClinicEntry? profile) => Integer(profile?["idleMinutes"] ?? "", 5, 1, 60);
    public static int BackupDays(ClinicEntry? profile) => Integer(profile?["backupDays"] ?? "", 7, 1, 365);
    public static List<OpeningHours> Hours(ClinicEntry entry) => entry["openingHours"] == ""
        ? Enumerable.Range(0, 7).Select(day => new OpeningHours { Day = day }).ToList()
        : JsonSerializer.Deserialize<List<OpeningHours>>(entry["openingHours"]) ?? [];
    public static void Validate(ClinicEntry entry)
    {
        _ = IdleMinutes(entry); _ = BackupDays(entry);
        var hours = Hours(entry);
        if (hours.Count != 7 || hours.Select(day => day.Day).Distinct().Count() != 7 || hours.Any(day => day.Day < 0 || day.Day > 6)) throw new DomainException("Configure os sete dias da semana.");
        foreach (var day in hours.Where(day => day.Enabled))
            if (!TimeOnly.TryParse(day.Opens, out var opens) || !TimeOnly.TryParse(day.Closes, out var closes) || closes <= opens) throw new DomainException("O fechamento deve ser posterior à abertura em cada dia de atendimento.");
    }
    public static string Message(ClinicEntry? profile, string patient, string clinic, string context)
    {
        var template = profile?["whatsappTemplate"];
        return (string.IsNullOrWhiteSpace(template) ? DefaultMessage : template).Replace("{paciente}", patient, StringComparison.Ordinal).Replace("{clinica}", clinic, StringComparison.Ordinal).Replace("{contexto}", context, StringComparison.Ordinal);
    }
    public static decimal StockChange(string type, decimal quantity)
    {
        if (quantity == 0 || (type != "Ajuste" && quantity < 0)) throw new DomainException("Informe quantidade positiva para entradas, saídas e perdas. Em ajustes, use sinal negativo para reduzir o saldo.");
        return type switch { "Entrada" => quantity, "Saída" or "Perda" => -quantity, "Ajuste" => quantity, _ => throw new DomainException("Selecione o tipo de movimentação.") };
    }
    private static int Integer(string value, int defaultValue, int minimum, int maximum)
    {
        if (value == "") return defaultValue;
        if (!int.TryParse(value, out var result) || result < minimum || result > maximum) throw new DomainException($"Informe um número inteiro entre {minimum} e {maximum} para as preferências de segurança e backup.");
        return result;
    }
}
