using System.Text.Json;
using IsisFlow.Domain;
using Xunit;

namespace IsisFlow.Domain.Tests;

public sealed class WhiteLabelTests
{
    private static readonly Guid Clinic = Guid.Parse("11111111-1111-4111-8111-111111111111");
    private static readonly Guid OtherClinic = Guid.Parse("22222222-2222-4222-8222-222222222222");
    private static readonly Guid User = Guid.Parse("33333333-3333-4333-8333-333333333333");
    private const string Png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=";

    [Fact]
    public void TenantIdentityIsIndependentFromMembershipAndBrand()
    {
        var tenant = new ClinicTenant(Clinic, "clinica-teste", "Clínica Fictícia");
        tenant.Validate();
        var owner = new ClinicMembership(tenant.Id, User, ClinicRole.Owner);
        owner.Validate();
        Assert.NotEqual(tenant.Id, owner.UserId);
        Assert.True(owner.CanManageBrand(Clinic, User));
        Assert.False(owner.CanManageBrand(OtherClinic, User));
        Assert.False(owner.CanManageBrand(Clinic, Guid.NewGuid()));
    }

    [Theory]
    [InlineData("Clínica")]
    [InlineData("clinica/teste")]
    [InlineData("-clinica")]
    [InlineData("clinica-")]
    [InlineData("clinica--teste")]
    [InlineData("")]
    public void RejectsAmbiguousTenantSlugs(string slug) =>
        Assert.Throws<DomainException>(() => new ClinicTenant(Clinic, slug, "Clínica").Validate());

    [Fact]
    public void InactiveAndNonOwnerMembershipsCannotManageBrand()
    {
        var owner = new ClinicMembership(Clinic, User, ClinicRole.Owner);
        Assert.False((owner with { IsActive = false }).CanManageBrand(Clinic, User));
        Assert.False((owner with { Role = ClinicRole.Professional }).CanManageBrand(Clinic, User));
        Assert.False((owner with { Role = ClinicRole.Reception }).CanManageBrand(Clinic, User));
        Assert.Throws<DomainException>(() => (owner with { Role = (ClinicRole)999 }).Validate());
        Assert.Throws<DomainException>(() => (owner with { UserId = Guid.Empty }).Validate());
        Assert.Throws<DomainException>(() => new ClinicTenant(Guid.Empty, "clinica", "Clínica").Validate());
    }

    [Fact]
    public void DefaultKeepsIsisIdentityAndOnlyPublicFieldsAreSerialized()
    {
        var brand = ClinicBrand.CreateIsisDefault(Clinic);
        Assert.Equal("ISIS Flow", brand.AppName);
        Assert.Equal("ISIS VITALITÉ", brand.ClinicName);
        Assert.Equal("#9a4960", brand.Accent);
        using var json = JsonDocument.Parse(JsonSerializer.Serialize(brand));
        Assert.Equal(new[] { "schemaVersion", "clinicId", "appName", "clinicName", "preset", "accent", "mode", "logoDataUrl", "logoDarkDataUrl" },
            json.RootElement.EnumerateObject().Select(property => property.Name));
        Assert.Equal(brand, ClinicBrand.ParsePublished(JsonSerializer.Serialize(brand)));
    }

    [Theory]
    [InlineData("rose", "#9a4960")]
    [InlineData("blue", "#245b96")]
    [InlineData("green", "#28674d")]
    [InlineData("neutral", "#53515b")]
    public void PresetsAllowAccessibleButtonAccents(string preset, string accent) =>
        (ClinicBrand.CreateIsisDefault(Clinic) with { Preset = preset, Accent = accent }).Validate();

    [Theory]
    [InlineData("#ffffff")]
    [InlineData("red")]
    [InlineData("#123456; background:url(x)")]
    [InlineData("#12345")]
    public void RejectsUnreadableOrUnsafeColors(string color) =>
        Assert.Throws<DomainException>(() => (ClinicBrand.CreateIsisDefault(Clinic) with { Accent = color }).Validate());

    [Fact]
    public void RejectsUnknownVersionAndControlFields()
    {
        var brand = ClinicBrand.CreateIsisDefault(Clinic);
        Assert.Throws<DomainException>(() => (brand with { SchemaVersion = 2 }).Validate());
        Assert.Throws<DomainException>(() => (brand with { Mode = "custom-script" }).Validate());
        Assert.Throws<DomainException>(() => (brand with { Preset = "url(x)" }).Validate());
        Assert.Throws<DomainException>(() => (brand with { AppName = "<script>" }).Validate());
        Assert.Throws<DomainException>(() => (brand with { ClinicName = "Clínica\nOutra" }).Validate());
        Assert.Throws<DomainException>(() => (brand with { AppName = new string('x', 61) }).Validate());
    }

    [Theory]
    [InlineData("patient", "\"Paciente Fictícia\"")]
    [InlineData("password", "\"não publicar\"")]
    [InlineData("key", "{}")]
    [InlineData("css", "\"body{display:none}\"")]
    [InlineData("AppName", "\"campo com capitalização diferente\"")]
    public void PublicManifestRejectsFieldsOutsideAllowlist(string field, string value)
    {
        var json = JsonSerializer.Serialize(ClinicBrand.CreateIsisDefault(Clinic));
        json = json[..^1] + $",\"{field}\":{value}}}";
        Assert.Throws<DomainException>(() => ClinicBrand.ParsePublished(json));
    }

    [Fact]
    public void PublicManifestRejectsDuplicateIdentityAndMissingVersion()
    {
        var json = JsonSerializer.Serialize(ClinicBrand.CreateIsisDefault(Clinic));
        Assert.Throws<DomainException>(() => ClinicBrand.ParsePublished(json[..^1] + $",\"clinicId\":\"{OtherClinic}\"}}"));
        Assert.Throws<DomainException>(() => ClinicBrand.ParsePublished($"{{\"clinicId\":\"{Clinic}\"}}"));
    }

    [Fact]
    public void EmbeddedPngCanBeUsedForBothModesWithoutLosingBytes()
    {
        var brand = ClinicBrand.CreateIsisDefault(Clinic) with { LogoDataUrl = Png, LogoDarkDataUrl = Png };
        var parsed = ClinicBrand.ParsePublished(JsonSerializer.Serialize(brand));
        Assert.Equal(Png, parsed.LogoDataUrl);
        Assert.Equal(Png, parsed.LogoDarkDataUrl);
    }

    [Theory]
    [InlineData("https://example.invalid/logo.png")]
    [InlineData("data:image/svg+xml;base64,PHN2Zy8+")]
    [InlineData("data:image/png;base64,SGVsbG8=")]
    [InlineData("data:image/jpeg;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aD1sAAAAASUVORK5CYII=")]
    public void RejectsExternalActiveAndMismatchedLogoContent(string logo) =>
        Assert.Throws<DomainException>(() => (ClinicBrand.CreateIsisDefault(Clinic) with { LogoDataUrl = logo }).Validate());

    [Fact]
    public void RejectsOversizedImageDimensionsBeforeRendering()
    {
        var bytes = Convert.FromBase64String(Png[(Png.IndexOf(',') + 1)..]);
        bytes[16] = 0x7F;
        var oversized = "data:image/png;base64," + Convert.ToBase64String(bytes);
        Assert.Throws<DomainException>(() => (ClinicBrand.CreateIsisDefault(Clinic) with { LogoDarkDataUrl = oversized }).Validate());
    }
}
