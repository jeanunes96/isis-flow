using Bunit;
using IsisFlow.Domain;
using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class ReportDataTests : TestContext
{
    [Fact]
    public void AllTenReportsHaveHumanLabelsAndConsistentColumns()
    {
        var state = new ClinicState(JSInterop.JSRuntime);
        Assert.Equal(10, ReportData.Types.Length);
        foreach (var type in ReportData.Types)
        {
            var report = ReportData.Build(state, type.Key, new(2026, 1, 1), new(2026, 1, 31));
            Assert.Equal(type.Title, report.Title);
            Assert.NotEmpty(report.Note);
            Assert.All(report.Rows, row => Assert.Equal(report.Columns.Length, row.Length));
        }
        Assert.Throws<DomainException>(() => ReportData.Build(state, "profit", new(2026, 2, 1), new(2026, 1, 1)));
    }

    [Fact]
    public void ReceivablesExcludePaidAndOutOfPeriodTransactions()
    {
        var state = new ClinicState(JSInterop.JSRuntime);
        state.Data["FinancialTransactions"] = [Entry(("name", "Pendente"), ("type", "Receita"), ("date", "2026-01-15"), ("amount", "100"), ("paid", "20")),
            Entry(("name", "Pago"), ("type", "Receita"), ("date", "2026-01-15"), ("amount", "100"), ("paid", "100")),
            Entry(("name", "Futuro"), ("type", "Receita"), ("date", "2026-02-15"), ("amount", "100"))];
        var report = ReportData.Build(state, "receivables", new(2026, 1, 1), new(2026, 1, 31));
        var row = Assert.Single(report.Rows);
        Assert.Equal("Pendente", row[2]);
        Assert.Contains("80,00", row[5]);
    }

    [Fact]
    public void MarginUsesRecordedConsumptionCostsAndFlagsMissingCosts()
    {
        var state = new ClinicState(JSInterop.JSRuntime);
        var procedure = Entry(("name", "Teste"));
        var appointment = Entry(("procedure", procedure.Id), ("date", "2026-01-01T10:00"), ("amount", "200"), ("status", "Concluído"));
        state.Data["Procedures"] = [procedure]; state.Data["Appointments"] = [appointment];
        state.Data["ClinicalRecords"] = [Entry(("appointment", appointment.Id), ("status", "Finalizado"), ("actualCost", "50"))];
        var report = ReportData.Build(state, "margin", new(2026, 1, 1), new(2026, 1, 31));
        var row = Assert.Single(report.Rows);
        Assert.Contains("150,00", row[4]); Assert.Equal("75", row[5]); Assert.Equal("0", row[6]);
        state.Data["ClinicalRecords"].Clear();
        Assert.Equal("1", Assert.Single(ReportData.Build(state, "margin", new(2026, 1, 1), new(2026, 1, 31)).Rows)[6]);
    }

    [Theory]
    [InlineData("=1+1")]
    [InlineData("\t=1+1")]
    [InlineData("  @SUM(A1)")]
    [InlineData("\r\n+1")]
    public void CsvNeutralizesFormulaPrefixesIncludingLeadingWhitespace(string value)
    {
        var csv = ReportData.Csv(new("Teste", "", ["Nome"], [new[] { value }]));
        Assert.Contains("\"'" + value + "\"", csv);
    }

    private static ClinicEntry Entry(params (string Key, string Value)[] fields)
    {
        var entry = new ClinicEntry();
        foreach (var field in fields) entry[field.Key] = field.Value;
        return entry;
    }
}
