using Bunit;
using IsisFlow.UI.Components;
using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class HelpGuideTests : TestContext
{
    [Fact]
    public void EveryModuleAndSpecialScreenHasSpecificInstructions()
    {
        var keys = Modules.All.Select(module => module.Store).Concat(new[] { "home", "plans", "photos", "mapping", "reports", "backup", "history", "signing", "vault" });
        foreach (var key in keys)
        {
            var topic = Assert.Single(HelpContent.Topics, topic => topic.Key == key);
            Assert.True(topic.Steps.Length >= 3);
            Assert.False(string.IsNullOrWhiteSpace(topic.Tip));
        }
    }

    [Fact]
    public void TourCanBeCompletedAndRestartedWithoutClinicServices()
    {
        var guide = RenderComponent<HelpGuide>();
        guide.FindAll("button").Single(button => button.TextContent == "Tour do sistema").Click();
        for (var index = 0; index < HelpContent.Tour.Length; index++)
        {
            Assert.Contains(HelpContent.Tour[index].Title, guide.Find("h2").TextContent);
            guide.FindAll("button").Single(button => button.TextContent is "Próxima tela" or "Concluir tour").Click();
        }
        Assert.Empty(guide.FindAll(".help-panel"));
        guide.FindAll("button").Single(button => button.TextContent == "Tour do sistema").Click();
        Assert.Contains("Visão geral", guide.Find("h2").TextContent);
    }

    [Fact]
    public void ContextHelpChangesWithScreenAndCanBeReopened()
    {
        var guide = RenderComponent<HelpGuide>(parameters => parameters.Add(component => component.Context, "Patients"));
        guide.Find("button").Click();
        Assert.Contains("Pacientes", guide.Find("h2").TextContent);
        guide.FindAll("button").Single(button => button.TextContent == "Entendi").Click();
        guide.Find("button").Click();
        Assert.NotEmpty(guide.FindAll(".help-panel"));
        guide.SetParametersAndRender(parameters => parameters.Add(component => component.Context, "backup"));
        Assert.Empty(guide.FindAll(".help-panel"));
        guide.Find("button").Click();
        Assert.Contains("Backup e segurança", guide.Find("h2").TextContent);
    }
}
