using Bunit;
using IsisFlow.UI.Components;
using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class RichDocumentTests
{
    [Fact]
    public void ResolvesVariablesAcrossStyleBoundariesWithoutInterpretingMarkup()
    {
        var source = RichDocument.Write(new([new("paragraph", "center", [new("Olá {paci", Bold: true), new("ente}, confira {cpf}.", Underline: true)])]));
        var resolved = DocumentContent.Resolve(source, new Dictionary<string, string> { ["paciente"] = "Nome \"fictício\" <img src=x onerror=alert(1)>", ["cpf"] = "000" });
        var body = RichDocument.Read(resolved)!;
        Assert.Equal("center", body.Blocks[0].Align);
        Assert.Contains(body.Blocks[0].Runs, run => run.Bold && run.Text.Contains("<img", StringComparison.Ordinal));
        Assert.Equal("Olá Nome \"fictício\" <img src=x onerror=alert(1)>, confira 000.", RichDocument.Text(resolved));
        using var context = new TestContext();
        var component = context.RenderComponent<FormattedDocument>(parameters => parameters.Add(item => item.Text, resolved));
        Assert.Empty(component.FindAll("img"));
        Assert.Contains("&lt;img", component.Markup);
    }

    [Fact]
    public void RejectsUnsafeOrInvalidStyleValues()
    {
        var valid = new RichBody([new("heading", "center", [new("Título", Bold: true, Font: "serif", Size: 24, Color: "#9a4960")])]);
        Assert.NotNull(RichDocument.Read(RichDocument.Write(valid)));
        Assert.Null(RichDocument.Read(RichDocument.Write(valid with { Blocks = [new("paragraph", "left;position:fixed", valid.Blocks[0].Runs)] })));
        Assert.Null(RichDocument.Read(RichDocument.Write(new([new("paragraph", "left", [new("Texto", Color: "url(x)")])]))));
        Assert.Null(RichDocument.Read(RichDocument.Write(new([new("paragraph", "left", [new("Texto", Size: 900)])]))));
        Assert.Equal("Texto antigo", RichDocument.Text("Texto antigo"));
    }

    [Fact]
    public void CatalogStartsFormattedWithoutChangingTheTextOfSavedTemplates()
    {
        var catalog = StandardTemplates.DocumentCatalog().ToArray();
        Assert.All(catalog, item => Assert.NotNull(RichDocument.Read(item["body"])));
        Assert.All(catalog, item => Assert.Equal("center", RichDocument.Read(item["body"])!.Blocks[0].Align));
        Assert.All(catalog, item => Assert.Equal("Aguardando revisão", item["status"]));
    }
}
