using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class DocumentContentTests
{
    [Fact]
    public void ReadyAnamnesesHaveCompleteDistinctQuestionSchemas()
    {
        var templates = StandardTemplates.AnamnesisCatalog().ToArray();
        Assert.Equal(10, templates.Length);
        Assert.Equal(new[] { 114, 43, 15, 15, 14, 11, 15, 14, 12, 11 }, templates.Select(template => DocumentContent.ParseQuestions(template["questions"]).Count));
        foreach (var template in templates)
        {
            var questions = DocumentContent.ParseQuestions(template["questions"]);
            Assert.Equal(questions.Count, questions.Select(question => question.Id).Distinct().Count());
            Assert.All(questions, question => Assert.Contains(question.Type, DocumentContent.QuestionTypes.Keys));
            Assert.Equal("Aguardando revisão", template["status"]);
        }
    }

    [Fact]
    public void StructuredAnswersRejectInvalidChoicesAndDatesAndSkipInformationalBlocks()
    {
        var choice = new AnamnesisQuestion("choice", "Escolha fictícia", false, Type: "choice", Options: ["A", "B"]);
        Assert.True(DocumentContent.ValidAnswer(choice, "A"));
        Assert.False(DocumentContent.ValidAnswer(choice, "C"));
        Assert.False(DocumentContent.ValidAnswer(choice, ""));
        Assert.True(DocumentContent.ValidAnswer(choice with { Required = false }, ""));
        Assert.False(DocumentContent.ValidAnswer(choice with { Type = "date" }, "2026-02-31"));
        Assert.True(DocumentContent.ValidAnswer(choice with { Type = "date" }, "2026-02-28"));
        var info = choice with { Type = "info", Help = "Informação fictícia", Required = false };
        Assert.True(DocumentContent.ValidAnswer(info, ""));
        Assert.Contains("Informação fictícia", DocumentContent.AnswerText([info], new Dictionary<string, string>(), new Dictionary<string, string>()));
    }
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
