using Bunit;
using IsisFlow.Domain;
using IsisFlow.UI.Components;
using IsisFlow.UI.Services;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class ComponentTests : TestContext
{
    public ComponentTests() => Services.AddScoped<ClinicState>();

    [Fact]
    public void PatientFormUpdatesTheBoundEntryAndEscapesInput()
    {
        var entry = new ClinicEntry();
        var component = RenderComponent<EntryForm>(parameters => parameters
            .Add(part => part.Spec, Modules.All.Single(module => module.Store == "Patients"))
            .Add(part => part.Entry, entry));
        component.Find("input").Change("<script>alert('x')</script>");
        Assert.Equal("<script>alert('x')</script>", entry["name"]);
        Assert.Empty(component.FindAll("script"));
    }

    [Fact]
    public async Task BatchExpiryAcceptsIsoDateThroughCompatibleChangeEvent()
    {
        var entry = new ClinicEntry();
        var component = RenderComponent<EntryForm>(parameters => parameters
            .Add(part => part.Spec, Modules.All.Single(module => module.Store == "ProductBatches"))
            .Add(part => part.Entry, entry));
        await component.Find("input[type=date]").TriggerEventAsync("onisischange",
            new Microsoft.AspNetCore.Components.ChangeEventArgs { Value = "2030-12-31" });
        Assert.Equal("2030-12-31", entry["expires"]);
    }

    [Fact]
    public void FinancialFormDoesNotAllowDirectlyOverwritingPaymentHistory()
    {
        var component = RenderComponent<EntryForm>(parameters => parameters
            .Add(part => part.Spec, Modules.All.Single(module => module.Store == "FinancialTransactions"))
            .Add(part => part.Entry, new ClinicEntry()));
        Assert.Equal(2, component.FindAll("input[readonly]").Count);
    }

    [Fact]
    public void CalendarShowsPersistedAppointmentAndInvokesSelection()
    {
        var state = Services.GetRequiredService<ClinicState>();
        var patient = new ClinicEntry(); patient["name"] = "Paciente fictícia";
        state.Data["Patients"] = [patient];
        var appointment = new ClinicEntry(); appointment["patient"] = patient.Id;
        appointment["date"] = ClinicClock.Today.ToString("yyyy-MM-dd") + "T10:00"; appointment["status"] = "Agendado";
        state.Data["Appointments"] = [appointment];
        ClinicEntry? selected = null;
        var component = RenderComponent<AgendaCalendar>(parameters => parameters.Add(part => part.Selected, row => selected = row));
        component.Find(".calendar-appointment").Click();
        Assert.Same(appointment, selected);
        Assert.Contains("Paciente fictícia", component.Markup);
    }

    [Theory]
    [InlineData("Confirmado")]
    [InlineData("Bloqueado")]
    public async Task CancellingKeepsTheAppointmentInHistoryAndReleasesItsSlot(string status)
    {
        var vault = JSInterop.SetupModule("./_content/IsisFlow.Infrastructure/account-bridge.js");
        var commit = vault.SetupVoid("commit", _ => true);
        commit.SetVoidResult();
        var state = Services.GetRequiredService<ClinicState>();
        var appointment = new ClinicEntry();
        appointment["date"] = "2030-12-31T10:00";
        appointment["duration"] = "30";
        appointment["status"] = status;
        appointment["notes"] = "Observação fictícia";
        state.Data["Appointments"] = [appointment];
        var replacement = appointment.Copy();
        replacement.Id = Guid.NewGuid().ToString();
        Assert.Throws<DomainException>(() => state.Validate("Appointments", replacement));

        await state.CancelAppointmentAsync(appointment.Id);
        await state.CancelAppointmentAsync(appointment.Id);

        var cancelled = Assert.Single(state.Rows("Appointments"));
        Assert.Equal(appointment.Id, cancelled.Id);
        Assert.Equal("Cancelado", cancelled["status"]);
        Assert.Equal(appointment["notes"], cancelled["notes"]);
        Assert.Equal(status == "Bloqueado", cancelled["releasedBlock"] == "true");
        Assert.Single(commit.Invocations);
        Assert.False(state.CanCancelAppointment(appointment.Id));
        state.Validate("Appointments", replacement);
    }

    [Fact]
    public async Task CompletedAppointmentCannotBeCancelled()
    {
        var state = Services.GetRequiredService<ClinicState>();
        var appointment = new ClinicEntry();
        appointment["status"] = "Concluído";
        state.Data["Appointments"] = [appointment];

        Assert.False(state.CanCancelAppointment(appointment.Id));
        await Assert.ThrowsAsync<DomainException>(() => state.CancelAppointmentAsync(appointment.Id));
        Assert.Equal("Concluído", appointment["status"]);
    }

    [Fact]
    public void PatientValidationRejectsDuplicateCpfAndFutureBirth()
    {
        var state = Services.GetRequiredService<ClinicState>();
        var original = new ClinicEntry(); original["name"] = "Fictícia A"; original["cpf"] = "52998224725";
        state.Data["Patients"] = [original];
        var duplicate = original.Copy(); duplicate.Id = Guid.NewGuid().ToString();
        Assert.Throws<DomainException>(() => state.Validate("Patients", duplicate));
        duplicate["cpf"] = ""; duplicate["birth"] = DateTime.Today.AddDays(1).ToString("yyyy-MM-dd");
        Assert.Throws<DomainException>(() => state.Validate("Patients", duplicate));
    }

    [Fact]
    public void QuoteRoundsAndDistributesExactTotalAcrossInstallments()
    {
        var entry = new ClinicEntry();
        entry["lines"] = "[{\"Name\":\"Procedimento fictício\",\"Quantity\":1,\"UnitPrice\":100.01}]";
        entry["discount"] = "0.01"; entry["installments"] = "3";
        QuoteCalculation.ValidateAndApply(entry);
        Assert.Equal("100.00", entry["total"]);
        var schedule = System.Text.Json.JsonSerializer.Deserialize<decimal[]>(entry["paymentSchedule"])!;
        Assert.Equal(100m, schedule.Sum());
        Assert.Equal(33.34m, schedule[0]);
    }

    [Fact]
    public void PossibleDuplicatesNormalizePhoneAndCompareNames()
    {
        var state = Services.GetRequiredService<ClinicState>();
        var existing = new ClinicEntry(); existing["name"] = "Ana Fictícia"; existing["phone"] = "(11) 99999-0000";
        state.Data["Patients"] = [existing];
        var candidate = new ClinicEntry(); candidate["phone"] = "11999990000";
        Assert.Single(state.PossibleDuplicates(candidate));
        candidate["phone"] = ""; candidate["name"] = " ana fictícia ";
        Assert.Single(state.PossibleDuplicates(candidate));
        candidate.Id = existing.Id;
        Assert.Empty(state.PossibleDuplicates(candidate));
    }
}
