using IsisFlow.Domain;

namespace IsisFlow.UI.Services;

public static class Profitability
{
    public sealed record Margin(string Procedure, decimal Revenue, decimal Costs, bool Estimated)
    {
        public decimal Contribution => Money.Round(Revenue - Costs);
    }

    public static decimal Forecast(IEnumerable<ClinicEntry> entries, DateOnly today, int days) =>
        Money.Round(entries.Where(x => ClinicalMetrics.InPeriod(x["date"], today, today.AddDays(days - 1)))
            .Sum(x => (x["type"] == "Receita" ? 1 : -1) * Math.Max(0, x.Number("amount") - x.Number("paid"))));

    public static IEnumerable<Margin> Rank(ClinicState state, DateOnly from, DateOnly to)
    {
        var visits = state.Rows("Appointments").Where(a => a["status"] == "Concluído" && ClinicalMetrics.InPeriod(a["date"], from, to));
        var bills = state.Rows("FinancialTransactions").Where(x => x["type"] == "Receita").ToLookup(x => x["appointment"]);
        var records = state.Rows("ClinicalRecords").Where(r => r["status"] == "Finalizado").ToLookup(r => r["appointment"]);
        return visits.GroupBy(a => a["procedure"]).Select(group =>
        {
            var procedure = state.Rows("Procedures").Find(p => p.Id == group.Key);
            var revenue = group.SelectMany(a => bills[a.Id]).Sum(b => b.Number("amount"));
            var fees = group.SelectMany(a => bills[a.Id]).Sum(b => b.Number("fee"));
            bool estimated = false;
            decimal cost = 0;
            foreach (var visit in group)
            {
                var record = records[visit.Id].FirstOrDefault();
                var hasCost = record is not null && record["actualCost"] != "" && ClinicalConsumption.Read(record).Count > 0;
                estimated |= !hasCost;
                cost += (hasCost ? record!.Number("actualCost") : procedure?.Number("cost") ?? 0) + (procedure?.Number("variableCost") ?? 0);
            }
            return new Margin(procedure?["name"] ?? "Sem cadastro", Money.Round(revenue), Money.Round(cost + fees), estimated);
        }).OrderByDescending(item => item.Contribution);
    }
}
