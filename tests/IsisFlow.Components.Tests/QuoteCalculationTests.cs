using System.Text.Json;
using IsisFlow.Domain;
using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public class QuoteCalculationTests
{
    [Fact]
    public void MultipleProceduresAndDiscountProduceExactInstallmentSum()
    {
        var quote = new ClinicEntry();
        quote["lines"] = JsonSerializer.Serialize(new[]
        {
            new QuoteLine { Name = "Procedimento fictício A", Quantity = 2, UnitPrice = 50.25m },
            new QuoteLine { Name = "Procedimento fictício B", Quantity = 1, UnitPrice = 20.01m }
        });
        quote["discount"] = "10.50";
        quote["installments"] = "3";
        QuoteCalculation.ValidateAndApply(quote);
        Assert.Equal(120.51m, quote.Number("amount"));
        Assert.Equal(110.01m, quote.Number("total"));
        Assert.Equal(110.01m, JsonSerializer.Deserialize<decimal[]>(quote["paymentSchedule"])!.Sum());
    }

    [Theory]
    [InlineData("101", "1")]
    [InlineData("-1", "1")]
    [InlineData("0", "0")]
    [InlineData("0", "121")]
    [InlineData("invalid", "3")]
    public void InvalidDiscountAndInstallmentCountAreRejected(string discount, string installments)
    {
        var quote = new ClinicEntry();
        quote["lines"] = JsonSerializer.Serialize(new[] { new QuoteLine { Name = "Fictício", Quantity = 1, UnitPrice = 100m } });
        quote["discount"] = discount;
        quote["installments"] = installments;
        Assert.Throws<DomainException>(() => QuoteCalculation.ValidateAndApply(quote));
    }

    [Fact]
    public void MissingStructuredItemsCannotSilentlyUseManuallyEnteredTotal()
    {
        var quote = new ClinicEntry();
        quote["items"] = "Texto antigo";
        quote["amount"] = "100";
        quote["installments"] = "1";
        Assert.Throws<DomainException>(() => QuoteCalculation.ValidateAndApply(quote));
    }
}
