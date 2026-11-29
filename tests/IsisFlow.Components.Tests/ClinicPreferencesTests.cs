using IsisFlow.Domain;
using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class ClinicPreferencesTests
{
    [Theory]
    [InlineData("Entrada", 2, 2)]
    [InlineData("Saída", 2, -2)]
    [InlineData("Perda", 2, -2)]
    [InlineData("Ajuste", -2, -2)]
    public void MovementTypeDeterminesSign(string type, decimal quantity, decimal expected) => Assert.Equal(expected, ClinicPreferences.StockChange(type, quantity));
    [Theory]
    [InlineData("Entrada")]
    [InlineData("Saída")]
    [InlineData("Perda")]
    public void NonAdjustmentNegativeQuantityIsRejected(string type) => Assert.Throws<DomainException>(() => ClinicPreferences.StockChange(type, -1));
    [Fact]
    public void SecurityPreferencesUseDefaultsAndValidateBounds()
    {
        Assert.Equal(5, ClinicPreferences.IdleMinutes(null)); Assert.Equal(7, ClinicPreferences.BackupDays(null));
        var profile = new ClinicEntry(); profile["idleMinutes"] = "61";
        Assert.Throws<DomainException>(() => ClinicPreferences.Validate(profile));
        profile["idleMinutes"] = "1"; profile["backupDays"] = "365"; ClinicPreferences.Validate(profile);
    }
    [Fact]
    public void MessageTemplateUsesStoredVariables()
    {
        var profile = new ClinicEntry(); profile["whatsappTemplate"] = "{paciente} / {clinica} / {contexto}";
        Assert.Equal("Ana / Isis / Confirmação", ClinicPreferences.Message(profile, "Ana", "Isis", "Confirmação"));
    }
    [Fact]
    public void ClinicClockConvertsUtcToSaoPaulo()
    {
        var converted = ClinicClock.InSaoPaulo(new DateTimeOffset(2026, 11, 30, 1, 0, 0, TimeSpan.Zero));
        Assert.Equal(29, converted.Day); Assert.Equal(22, converted.Hour);
    }
}
