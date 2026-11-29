using IsisFlow.Domain;

namespace IsisFlow.UI.Services;

public sealed record PeriodMetrics(decimal Billed, decimal Received, decimal Expenses, decimal Pending,
    decimal Profit, decimal AverageTicket, int Patients, int NewPatients, int Completed, int Scheduled);
public sealed record InventoryAlert(string Product, string Lot, decimal Balance, DateOnly? Expires, bool Low, bool Expiring);

public static class ClinicalMetrics
{
    public static DateOnly SaoPauloDate(DateTimeOffset timestamp) => DateOnly.FromDateTime(timestamp.ToOffset(TimeSpan.FromHours(-3)).DateTime);
    public static bool InPeriod(string value, DateOnly from, DateOnly to) => DateOnly.TryParse(value.Split('T')[0], out var date) && date >= from && date <= to;

    public static PeriodMetrics Calculate(ClinicState state, DateOnly from, DateOnly to)
    {
        var transactions = state.Rows("FinancialTransactions");
        var payments = state.Rows("PaymentInstallments");
        decimal Cash(string kind)
        {
            decimal total = 0;
            foreach (var transaction in transactions.Where(row => row["type"] == kind))
            {
                var movements = payments.Where(row => row["transaction"] == transaction.Id).ToArray();
                foreach (var movement in movements.Where(row => SaoPauloDate(row.CreatedAt) >= from && SaoPauloDate(row.CreatedAt) <= to))
                    total += movement.Number("amount") - (kind == "Receita" ? movement.Number("fee") : 0);
                // Opening balances entered before payment journaling retain their original creation date.
                var openingPaid = transaction.Number("paid") - movements.Sum(row => row.Number("amount"));
                var openingFees = transaction.Number("fee") - movements.Sum(row => row.Number("fee"));
                if (SaoPauloDate(transaction.CreatedAt) >= from && SaoPauloDate(transaction.CreatedAt) <= to)
                    total += openingPaid - (kind == "Receita" ? openingFees : 0);
            }
            return Money.Round(total);
        }
        var income = transactions.Where(row => row["type"] == "Receita" && InPeriod(row["date"], from, to)).ToArray();
        var appointments = state.Rows("Appointments").Where(row => InPeriod(row["date"], from, to)).ToArray();
        var completed = appointments.Where(row => row["status"] == "Concluído").ToArray();
        var received = Cash("Receita");
        var expenses = Cash("Despesa");
        return new(income.Sum(row => row.Number("amount")), received, expenses,
            income.Sum(row => row.Number("amount") - row.Number("paid")), received - expenses,
            completed.Length == 0 ? 0 : Money.Round(completed.Sum(row => row.Number("amount")) / completed.Length),
            state.Rows("Patients").Count,
            state.Rows("Patients").Count(row => SaoPauloDate(row.CreatedAt) >= from && SaoPauloDate(row.CreatedAt) <= to),
            completed.Length, appointments.Count(row => row["status"] is "Agendado" or "Confirmado" or "Em atendimento"));
    }

    public static IReadOnlyList<InventoryAlert> Inventory(ClinicState state, DateOnly today)
    {
        var result = new List<InventoryAlert>();
        foreach (var product in state.Rows("Products"))
        {
            var batches = state.Rows("ProductBatches").Where(row => row["product"] == product.Id).ToArray();
            decimal Balance(ClinicEntry batch) => state.Rows("InventoryMovements").Where(row => row["batch"] == batch.Id).Sum(row => row.Number("quantity"));
            var total = batches.Sum(Balance);
            if (total <= product.Number("minimum")) result.Add(new(product["name"], "Todos os lotes", total, null, true, false));
            foreach (var batch in batches)
                if (Balance(batch) > 0 && DateOnly.TryParse(batch["expires"], out var expiry) && expiry <= today.AddDays(30))
                    result.Add(new(product["name"], batch["name"], Balance(batch), expiry, false, true));
        }
        return result;
    }

    public static IReadOnlyList<ClinicEntry> InactivePatients(ClinicState state, DateOnly today) => state.Rows("Patients")
        .Where(patient => patient["status"] != "Arquivado")
        .Where(patient => !state.Rows("Appointments").Any(appointment => appointment["patient"] == patient.Id && appointment["status"] == "Concluído"
            && InPeriod(appointment["date"], today.AddDays(-90), today))).ToArray();
}
