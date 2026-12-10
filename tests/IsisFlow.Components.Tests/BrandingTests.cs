using Bunit;
using IsisFlow.Domain;
using IsisFlow.UI.Components;
using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class BrandingTests : TestContext
{
    public BrandingTests() => JSInterop.Mode = JSRuntimeMode.Loose;

    [Fact]
    public void LegacyProfileUsesDefaultsWithoutBeingMutated()
    {
        var entry = new ClinicEntry();
        Branding.Validate(entry);
        Assert.Equal("ISIS Flow", Branding.AppName(entry));
        Assert.Equal("rose", Branding.Preset(entry));
        Assert.Equal("#9a4960", Branding.Accent(entry));
        Assert.Equal("system", Branding.Mode(entry));
        Assert.Equal("ISIS Flow", Branding.AppName(null));
        Assert.Equal("#9a4960", Branding.Accent(null));
        Assert.Empty(entry.Fields);
    }

    [Theory]
    [InlineData("appName", "<script>")]
    [InlineData("appName", "Nome\nInvalido")]
    [InlineData("name", "<Clínica>")]
    [InlineData("name", "Clínica\nInválida")]
    [InlineData("brandPreset", "custom-css")]
    [InlineData("brandMode", "purple")]
    [InlineData("accent", "#ffffff")]
    [InlineData("logo", "https://example.invalid/logo.png")]
    [InlineData("logo", "data:image/svg+xml;base64,PHN2Zy8+")]
    [InlineData("logoDark", "data:image/png;base64,bm90LXBuZw==")]
    public void RejectsInvalidBrandConfiguration(string field, string value)
    {
        var entry = new ClinicEntry(); entry[field] = value;
        Assert.Throws<DomainException>(() => Branding.Validate(entry));
    }

    [Fact]
    public void ClinicNameAllows120CharactersAndRejectsLongerNames()
    {
        var entry = new ClinicEntry(); entry["name"] = new string('a', 120);
        Branding.Validate(entry);
        entry["name"] += "b";
        Assert.Throws<DomainException>(() => Branding.Validate(entry));
    }

    [Fact]
    public void PresetsHaveReadableWhiteButtonTextAndRejectOverlongNames()
    {
        foreach (var preset in Branding.Presets) Branding.ValidateAccent(preset.Color);
        var entry = new ClinicEntry(); entry["appName"] = new string('a', 61);
        Assert.Throws<DomainException>(() => Branding.Validate(entry));
    }

    [Fact]
    public void EditingTheBrandChangesOnlyTheDraftAndPreview()
    {
        var saved = new ClinicEntry(); saved["appName"] = "Clínica Original"; saved["brandPreset"] = "rose";
        var draft = saved.Copy();
        var component = RenderComponent<BrandingEditor>(parameters => parameters.Add(part => part.Entry, draft));
        component.Find("[data-brand-preset=blue]").Click();
        component.Find("#brand-app-name").Input("Clínica Azul");
        component.Find("#brand-mode").Change("dark");
        Assert.Equal("blue", draft["brandPreset"]);
        Assert.Equal("#245b96", draft["accent"]);
        Assert.Equal("dark", draft["brandMode"]);
        Assert.Equal("Clínica Original", saved["appName"]);
        Assert.Equal("rose", saved["brandPreset"]);
        Assert.Contains("Clínica Azul", component.Find("[data-testid=brand-preview]").TextContent);
        Assert.Contains("preview-dark", component.Find("[data-testid=brand-preview]").ClassList);
        Assert.DoesNotContain(JSInterop.Invocations, invocation => invocation.Identifier == "isisUi.applyBrand");
    }

    [Fact]
    public void LowContrastChoiceKeepsPreviousValidDraftColor()
    {
        var entry = new ClinicEntry(); entry["accent"] = "#245b96";
        var component = RenderComponent<BrandingEditor>(parameters => parameters.Add(part => part.Entry, entry));
        component.Find("#brand-accent").Change("#ffffff");
        Assert.Equal("#245b96", entry["accent"]);
        Assert.Contains("mais escura", component.Find("[role=alert]").TextContent);
    }

    [Fact]
    public void RestoreNeedsConfirmationAndPreservesNameAndLogo()
    {
        var entry = new ClinicEntry(); entry["brandPreset"] = "blue"; entry["brandMode"] = "dark";
        entry["accent"] = "#245b96"; entry["appName"] = "Nome próprio";
        entry["logo"] = "data:image/png;base64,iVBORw0KGgo=";
        var component = RenderComponent<BrandingEditor>(parameters => parameters.Add(part => part.Entry, entry));
        component.Find(".brand-reset > button").Click();
        Assert.Equal("blue", entry["brandPreset"]);
        component.FindAll(".brand-confirm button").Single(button => button.TextContent == "Confirmar restauração").Click();
        Assert.Equal("rose", entry["brandPreset"]);
        Assert.Equal("system", entry["brandMode"]);
        Assert.Equal("Nome próprio", entry["appName"]);
        Assert.Equal("data:image/png;base64,iVBORw0KGgo=", entry["logo"]);
    }

    [Fact]
    public void PreviewModeDoesNotChangeConfiguredModeAndReopeningDiscardsDraft()
    {
        var entry = new ClinicEntry(); entry["brandMode"] = "system";
        var component = RenderComponent<BrandingEditor>(parameters => parameters.Add(part => part.Entry, entry));
        component.Find(".brand-preview-switch button:nth-child(2)").Click();
        Assert.Equal("system", entry["brandMode"]);
        var different = new ClinicEntry(); different["appName"] = "Outra clínica";
        component.SetParametersAndRender(parameters => parameters.Add(part => part.Entry, different));
        Assert.DoesNotContain("preview-dark", component.Find("[data-testid=brand-preview]").ClassList);
        Assert.Contains("Outra clínica", component.Find("[data-testid=brand-preview]").TextContent);
    }
}
