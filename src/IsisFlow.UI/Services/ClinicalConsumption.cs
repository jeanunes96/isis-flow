using System.Text.Json;
using IsisFlow.Domain;

namespace IsisFlow.UI.Services;

public sealed class ConsumableLine
{
    public string BatchId { get; set; } = "";
    public decimal Quantity { get; set; }
}

public static class ClinicalConsumption
{
    public static List<ConsumableLine> Read(ClinicEntry entry) => entry["consumptions"] == "" ? [] : JsonSerializer.Deserialize<List<ConsumableLine>>(entry["consumptions"]) ?? [];

    public static decimal Validate(ClinicState state, IEnumerable<ConsumableLine> lines, DateOnly procedureDate)
    {
        decimal cost = 0;
        foreach (var line in lines.GroupBy(line => line.BatchId))
        {
            if (line.Any(item => item.Quantity <= 0)) throw new DomainException("Informe uma quantidade positiva para cada produto utilizado.");
            var batch = state.Rows("ProductBatches").SingleOrDefault(batch => batch.Id == line.Key) ?? throw new DomainException("Selecione um lote válido.");
            if (!DateOnly.TryParse(batch["expires"], out var expiry) || expiry < procedureDate) throw new DomainException("O lote está vencido na data do atendimento. Revise o produto utilizado.");
            var balance = state.Rows("InventoryMovements").Where(movement => movement["batch"] == line.Key).Sum(movement => movement.Number("quantity"));
            var quantity = line.Sum(item => item.Quantity);
            if (quantity > balance) throw new DomainException("Quantidade utilizada supera o saldo do lote.");
            cost += Money.Round(quantity * batch.Number("cost"));
        }
        return cost;
    }
}
