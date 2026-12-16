using Bunit;
using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class ClinicalMetricsTests : TestContext
{
    [Fact]
    public void ForecastOnlyCountsUnpaidBalancesInWindow()
    {
        var sale = Entry(("type", "Receita"), ("date", "2026-02-01"), ("amount", "120"), ("paid", "20"));
        var expense = Entry(("type", "Despesa"), ("date", "2026-02-28"), ("amount", "45"), ("paid", "5"));
        var late = Entry(("type", "Receita"), ("date", "2026-01-31"), ("amount", "30"));
        Assert.Equal(60, Profitability.Forecast([sale, expense, late], new(2026, 2, 1), 28));
        Assert.Equal(100, Profitability.Forecast([sale, expense], new(2026, 2, 1), 27));
    }

    [Fact]
    public void MarginOnlyIncludesCompletedVisitsAndChargesEachCostOnce()
    {
        var state = new ClinicState(JSInterop.JSRuntime);
        var procedure = Entry(("cost", "25"), ("variableCost", "10"));
        var visit = Entry(("status", "Concluído"), ("date", "2026-02-01"), ("procedure", procedure.Id));
        state.Data["Procedures"] = [procedure];
        state.Data["Appointments"] = [visit];
        state.Data["FinancialTransactions"] = [Entry(("type", "Receita"), ("appointment", visit.Id), ("amount", "100"), ("fee", "3"))];
        var date = new DateOnly(2026, 2, 1);
        var result = Assert.Single(Profitability.Rank(state, date, date));
        Assert.True(result.Estimated);
        Assert.Equal(62, result.Contribution);
        visit["status"] = "Cancelado";
        Assert.Empty(Profitability.Rank(state, date, date));
    }

    [Fact]
    public void PaymentsUsePaymentDateInsteadOfInvoiceDueDate()
    {
        var state = new ClinicState(JSInterop.JSRuntime);
        var transaction = Entry(("type", "Receita"), ("date", "2026-01-10"), ("amount", "100"), ("paid", "60"));
        transaction.CreatedAt = DateTimeOffset.Parse("2026-01-01T12:00:00Z");
        var payment = Entry(("transaction", transaction.Id), ("amount", "60"));
        payment.CreatedAt = DateTimeOffset.Parse("2026-02-15T12:00:00Z");
        state.Data["FinancialTransactions"] = [transaction];
        state.Data["PaymentInstallments"] = [payment];
        var january = ClinicalMetrics.Calculate(state, new(2026, 1, 1), new(2026, 1, 31));
        var february = ClinicalMetrics.Calculate(state, new(2026, 2, 1), new(2026, 2, 28));
        Assert.Equal(0, january.Received);
        Assert.Equal(100, january.Billed);
        Assert.Equal(40, january.Pending);
        Assert.Equal(60, february.Received);
        Assert.Equal(0, february.Billed);
    }

    [Fact]
    public void LowStockUsesTotalAcrossBatchesAndExpiredAlertRequiresPositiveBalance()
    {
        var state = new ClinicState(JSInterop.JSRuntime);
        var product = Entry(("name", "Produto fictício"), ("minimum", "5"));
        var first = Entry(("product", product.Id), ("name", "A"), ("expires", "2020-01-01"));
        var second = Entry(("product", product.Id), ("name", "B"), ("expires", "2030-01-01"));
        state.Data["Products"] = [product];
        state.Data["ProductBatches"] = [first, second];
        state.Data["InventoryMovements"] = [Entry(("batch", second.Id), ("quantity", "6"))];
        Assert.Empty(ClinicalMetrics.Inventory(state, new(2026, 1, 1)));
    }

    [Fact]
    public void CompletedAppointmentsDetermineTicketAndCancelledAppointmentsDoNotCount()
    {
        var state = new ClinicState(JSInterop.JSRuntime);
        state.Data["Appointments"] = [Entry(("date", "2026-01-01T10:00"), ("status", "Concluído"), ("amount", "100")),
            Entry(("date", "2026-01-01T11:00"), ("status", "Cancelado"), ("amount", "900"))];
        var metrics = ClinicalMetrics.Calculate(state, new(2026, 1, 1), new(2026, 1, 31));
        Assert.Equal(100, metrics.AverageTicket);
        Assert.Equal(1, metrics.Completed);
        Assert.Equal(0, metrics.Scheduled);
    }

    private static ClinicEntry Entry(params (string Key, string Value)[] fields)
    {
        var entry = new ClinicEntry();
        foreach (var field in fields) entry[field.Key] = field.Value;
        return entry;
    }

    [Fact]
    public void RefundIsNegativeCashInRefundPeriodAndOpeningBalanceStaysInOriginalPeriod()
    {
        var state = new ClinicState(JSInterop.JSRuntime);
        var transaction = Entry(("type", "Receita"), ("date", "2026-01-10"), ("amount", "100"), ("paid", "70"), ("fee", "2"));
        transaction.CreatedAt = DateTimeOffset.Parse("2026-01-01T12:00:00Z");
        var refund = Entry(("transaction", transaction.Id), ("amount", "-30"), ("fee", "-1"));
        refund.CreatedAt = DateTimeOffset.Parse("2026-02-01T12:00:00Z");
        state.Data["FinancialTransactions"] = [transaction];
        state.Data["PaymentInstallments"] = [refund];
        Assert.Equal(97, ClinicalMetrics.Calculate(state, new(2026, 1, 1), new(2026, 1, 31)).Received);
        Assert.Equal(-29, ClinicalMetrics.Calculate(state, new(2026, 2, 1), new(2026, 2, 28)).Received);
    }
}
