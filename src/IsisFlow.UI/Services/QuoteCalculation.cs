using System.Globalization;
using System.Text.Json;
using IsisFlow.Domain;

namespace IsisFlow.UI.Services;

public sealed class QuoteLine
{
    public string ProcedureId { get; set; } = "";
    public string Name { get; set; } = "";
    public int Quantity { get; set; } = 1;
    public decimal UnitPrice { get; set; }
}

public static class QuoteCalculation
{
    public static List<QuoteLine> Read(ClinicEntry entry) => string.IsNullOrWhiteSpace(entry["lines"])
        ? [] : JsonSerializer.Deserialize<List<QuoteLine>>(entry["lines"]) ?? [];

    public static void ValidateAndApply(ClinicEntry entry)
    {
        var lines = Read(entry);
        if (lines.Count == 0 || lines.Count > 100) throw new DomainException("Adicione de 1 a 100 procedimentos ao orçamento.");
        if (lines.Any(line => string.IsNullOrWhiteSpace(line.Name) || line.Quantity < 1 || line.Quantity > 1000 || line.UnitPrice < 0))
            throw new DomainException("Confira os procedimentos, quantidades e preços do orçamento.");
        var gross = lines.Sum(line => Money.Total(line.Quantity, line.UnitPrice, 0));
        var discount = Parse(entry["discount"], "Desconto");
        if (discount < 0 || discount > gross) throw new DomainException("O desconto deve estar entre zero e o valor bruto.");
        if (!int.TryParse(entry["installments"], out var count) || count < 1 || count > 120)
            throw new DomainException("Informe de 1 a 120 parcelas.");
        var total = Money.Round(gross - discount);
        entry["amount"] = gross.ToString(CultureInfo.InvariantCulture);
        entry["total"] = total.ToString(CultureInfo.InvariantCulture);
        entry["items"] = string.Join(Environment.NewLine, lines.Select(line => $"{line.Quantity} × {line.Name} — {line.UnitPrice.ToString("C", CultureInfo.GetCultureInfo("pt-BR"))}"));
        entry["paymentSchedule"] = JsonSerializer.Serialize(Money.Split(total, count));
    }

    private static decimal Parse(string value, string name)
    {
        if (string.IsNullOrWhiteSpace(value)) return 0;
        if (!decimal.TryParse(value, NumberStyles.AllowDecimalPoint | NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out var amount))
            throw new DomainException($"{name} inválido.");
        return amount;
    }
}
