using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class DocumentContentTests
{
    [Fact]
    public void ResolvesPatientAndProfessionalBeforeSigning()
    {
        var text = DocumentContent.Resolve("{paciente} · {cpf} · {profissional} · {data}", "Paciente fictícia", "000", "Profissional fictícia", new DateTime(2026, 11, 29));
        Assert.Equal("Paciente fictícia · 000 · Profissional fictícia · 29/11/2026", text);
        Assert.DoesNotContain("{", text);
    }

    [Fact]
    public void ConditionalDetailIsIncludedOnlyForPositiveResponse()
    {
        var questions = DocumentContent.ParseQuestions("Alergia|simnao\nExpectativas");
        Assert.True(questions[0].YesNo);
        Assert.Equal("Alergia", questions[0].Label);
        var answers = new Dictionary<string, string> { { "0", "Não" }, { "1", "Cuidado" } };
        var details = new Dictionary<string, string> { { "0", "Detalhe anterior" }, { "1", "" } };
        Assert.DoesNotContain("Detalhe anterior", DocumentContent.AnswerText(questions, answers, details));
        answers["0"] = "Sim";
        Assert.Contains("Detalhe anterior", DocumentContent.AnswerText(questions, answers, details));
    }
}
