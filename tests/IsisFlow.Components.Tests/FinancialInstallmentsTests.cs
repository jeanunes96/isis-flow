using IsisFlow.Domain;
using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class FinancialInstallmentsTests
{
    [Fact]
    public void MonthlyInstallmentsKeepExactTotalAndEndOfMonthDates()
    {
        var entry = Entry();
        var installments = FinancialInstallments.Create(entry);
        Assert.Equal(3, installments.Count);
        Assert.Equal(100m, installments.Sum(row => row.Number("amount")));
        Assert.Equal(33.34m, installments[0].Number("amount"));
        Assert.Equal(new[] { "2027-01-31", "2027-02-28", "2027-03-31" }, installments.Select(row => row["date"]));
        Assert.Equal(entry.Id, installments[0].Id);
        Assert.Equal(3, installments.Select(row => row.Id).Distinct().Count());
        Assert.All(installments, row => Assert.Equal(entry.Id, row["installmentGroup"]));
    }

    [Theory]
    [InlineData("0")]
    [InlineData("121")]
    [InlineData("1.5")]
    public void InvalidInstallmentCountIsRejected(string count)
    {
        var entry = Entry(); entry["splitCount"] = count;
        Assert.Throws<DomainException>(() => FinancialInstallments.Create(entry));
    }

    [Fact]
    public void CreationDoesNotDuplicatePreexistingPayments()
    {
        var entry = Entry(); entry["paid"] = "1";
        Assert.Throws<DomainException>(() => FinancialInstallments.Create(entry));
    }

    private static ClinicEntry Entry()
    {
        var entry = new ClinicEntry(); entry["name"] = "Receita fictícia"; entry["amount"] = "100";
        entry["date"] = "2027-01-31"; entry["splitCount"] = "3";
        return entry;
    }
}
