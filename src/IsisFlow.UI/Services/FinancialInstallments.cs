using System.Globalization;
using IsisFlow.Domain;

namespace IsisFlow.UI.Services;

public static class FinancialInstallments
{
    public static IReadOnlyList<ClinicEntry> Create(ClinicEntry entry)
    {
        var countText = entry["splitCount"] == "" ? "1" : entry["splitCount"];
        if (!int.TryParse(countText, NumberStyles.None, CultureInfo.InvariantCulture, out var count) || count < 1 || count > 120)
            throw new DomainException("Informe entre 1 e 120 parcelas.");
        if (!DateOnly.TryParse(entry["date"], CultureInfo.InvariantCulture, DateTimeStyles.None, out var firstDue))
            throw new DomainException("Informe a data do primeiro vencimento.");
        if (entry.Number("amount") <= 0) throw new DomainException("O valor total deve ser maior que zero.");
        if (entry.Number("paid") != 0 || entry.Number("fee") != 0)
            throw new DomainException("Cadastre as parcelas e registre os pagamentos na ação Pagamento / estorno.");
        var values = Money.Split(entry.Number("amount"), count);
        var installments = new List<ClinicEntry>(count);
        for (var index = 0; index < count; index++)
        {
            var installment = entry.Copy();
            if (index > 0) installment.Id = Guid.NewGuid().ToString();
            installment["installmentGroup"] = entry.Id;
            installment["installmentNumber"] = (index + 1).ToString(CultureInfo.InvariantCulture);
            installment["installmentCount"] = count.ToString(CultureInfo.InvariantCulture);
            installment["originalTotal"] = Money.Round(entry.Number("amount")).ToString(CultureInfo.InvariantCulture);
            installment["splitCount"] = "1";
            installment["amount"] = values[index].ToString(CultureInfo.InvariantCulture);
            installment["date"] = firstDue.AddMonths(index).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            if (count > 1) installment["name"] = $"{entry["name"]} · parcela {index + 1}/{count}";
            installments.Add(installment);
        }
        return installments;
    }
}
