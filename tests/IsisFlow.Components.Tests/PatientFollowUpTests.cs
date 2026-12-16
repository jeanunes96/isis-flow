using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public class PatientFollowUpTests
{
    private static readonly DateOnly Today = new(2026, 12, 10);
    private static ClinicEntry Row(params (string Key, string Value)[] fields)
    {
        var row = new ClinicEntry();
        foreach (var (key, value) in fields) row[key] = value;
        return row;
    }

    [Fact]
    public void ExplicitReturnOverridesProcedureAndRespectsConsent()
    {
        var p = Row(("contact", "Sim"));
        var procedure = Row(("returnDays", "14"));
        var visit = Row(("patient", p.Id), ("procedure", procedure.Id), ("date", "2026-12-01"), ("status", "Concluído"));
        var result = PatientFollowUp.Opportunities([p], [visit], [], [], Today, 90, [procedure]);
        Assert.Equal(Today.AddDays(5), Assert.Single(result).Date);
        visit["return"] = "2027-01-01";
        Assert.Empty(PatientFollowUp.Opportunities([p], [visit], [], [], Today, 90, [procedure]));
        visit["return"] = "2026-12-10";
        p["contact"] = "Não";
        Assert.Empty(PatientFollowUp.Opportunities([p], [visit], [], [], Today, 90, [procedure]));
    }

    [Fact]
    public void ReactivationRequiresAnOldCompletedVisitAndNoFutureBooking()
    {
        var patient = Row(("name", "Paciente fictícia"), ("contact", "Sim"));
        var visit = Row(("patient", patient.Id), ("status", "Concluído"), ("date", "2026-08-01T09:00"));
        Assert.Empty(PatientFollowUp.Opportunities([patient], [], [], [], Today));
        Assert.Single(PatientFollowUp.Opportunities([patient], [visit], [], [], Today));
        var future = Row(("patient", patient.Id), ("status", "Confirmado"), ("date", "2026-12-12T10:00"));
        Assert.Empty(PatientFollowUp.Opportunities([patient], [visit, future], [], [], Today));
    }

    [Theory]
    [InlineData("Rascunho", 0)]
    [InlineData("Aprovado", 0)]
    [InlineData("Recusado", 0)]
    [InlineData("Pendente", 1)]
    [InlineData("Enviado", 1)]
    public void OnlyUnansweredQuotesAreSuggested(string status, int count)
    {
        var patient = Row(("name", "Paciente fictícia"), ("contact", "Sim"));
        var quote = Row(("patient", patient.Id), ("status", status), ("validUntil", "2026-12-19"));
        var items = PatientFollowUp.Opportunities([patient], [], [quote], [], Today);
        Assert.Equal(count, items.Count);
        if (count > 0) Assert.Contains("aguardando resposta", items[0].Reason);
    }

    [Fact]
    public void ExpiredQuotesAndOptOutStopSuggestions()
    {
        var patient = Row(("name", "Paciente fictícia"), ("contact", "Sim"));
        var quote = Row(("patient", patient.Id), ("status", "Enviado"), ("validUntil", "2026-12-09"));
        Assert.Empty(PatientFollowUp.Opportunities([patient], [], [quote], [], Today));
        quote["validUntil"] = "2026-12-30"; patient["contact"] = "Não";
        Assert.Empty(PatientFollowUp.Opportunities([patient], [], [quote], [], Today));
        var task = Row(("date", "2026-12-10"), ("lastContact", "2026-12-09"));
        Assert.False(PatientFollowUp.ContactDue(task, Today));
        Assert.True(PatientFollowUp.ContactDue(task, Today.AddDays(8)));
    }

    [Fact]
    public void ExistingTaskAndRecentContactPreventDuplicateSuggestions()
    {
        var patient = Row(("name", "Paciente fictícia"), ("contact", "Sim"));
        var quote = Row(("patient", patient.Id), ("status", "Enviado"), ("validUntil", "2026-12-30"));
        var item = Assert.Single(PatientFollowUp.Opportunities([patient], [], [quote], [], Today));
        var task = PatientFollowUp.CreateTask(item, Today);
        Assert.Equal(quote.Id, task["sourceId"]);
        Assert.Empty(PatientFollowUp.Opportunities([patient], [], [quote], [task], Today));
        task["status"] = "Concluída";
        Assert.Empty(PatientFollowUp.Opportunities([patient], [], [quote], [task], Today.AddDays(10)));
        var contact = Row(("patient", patient.Id), ("name", "Contato manual pelo WhatsApp"), ("date", "2026-12-08"), ("status", "Concluída"));
        Assert.Empty(PatientFollowUp.Opportunities([patient], [], [quote], [contact], Today));
        patient["status"] = "Arquivado";
        Assert.Empty(PatientFollowUp.Opportunities([patient], [], [quote], [], Today));
    }
}
