using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public class WorkspacePresentationTests
{
    [Theory]
    [InlineData("  JOAO ")]
    [InlineData("conceicao")]
    [InlineData("11987654321")]
    [InlineData("12345678901")]
    public void FindsPatientRegardlessOfAccentsOrContactFormatting(string query)
    {
        var patient = new ClinicEntry();
        patient["name"] = "João Conceição Fictício";
        patient["phone"] = "(11) 98765-4321";
        patient["cpf"] = "123.456.789-01";
        Assert.True(WorkspacePresentation.PatientMatches(patient, query));
    }

    [Fact]
    public void DoesNotSearchPrivateNotesOrDiscardLettersFromQuery()
    {
        var patient = new ClinicEntry();
        patient["notes"] = "Termo particular";
        patient["phone"] = "(11) 98765-4321";
        Assert.False(WorkspacePresentation.PatientMatches(patient, "particular"));
        Assert.False(WorkspacePresentation.PatientMatches(patient, "inexistente 98765"));
    }
}
