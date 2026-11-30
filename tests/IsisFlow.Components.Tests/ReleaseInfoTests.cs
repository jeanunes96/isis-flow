using Bunit;
using IsisFlow.UI.Components;
using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class ReleaseInfoTests : TestContext
{
    [Fact]
    public void InstalledVersionAndReleaseNotesAreAvailableWithoutNetworkOrVault()
    {
        var component = RenderComponent<ReleaseInfo>();
        Assert.Matches(@"^\d+\.\d+\.\d+$", AppRelease.Version);
        Assert.Contains($"v{AppRelease.Version}", component.Find("summary").TextContent);
        Assert.Equal(AppRelease.Date.ToString("yyyy-MM-dd"), component.Find("time").GetAttribute("datetime"));
        Assert.Equal(AppRelease.Changes.Count, component.FindAll("li").Count);
        Assert.Contains("Em homologação", component.Markup);
        Assert.NotEmpty(component.Find("section[aria-label='Histórico de versões']").TextContent);
    }
}
