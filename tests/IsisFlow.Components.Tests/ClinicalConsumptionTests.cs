using Bunit;
using IsisFlow.Domain;
using IsisFlow.UI.Services;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class ClinicalConsumptionTests : TestContext
{
    [Fact]
    public void ConsumptionAggregatesSameLotAndRejectsInsufficientBalance()
    {
        Services.AddScoped<ClinicState>(); var state = Services.GetRequiredService<ClinicState>();
        var batch = new ClinicEntry(); batch["expires"] = "2030-01-01"; batch["cost"] = "2.50";
        var movement = new ClinicEntry(); movement["batch"] = batch.Id; movement["quantity"] = "5";
        state.Data["ProductBatches"] = [batch]; state.Data["InventoryMovements"] = [movement];
        var lines = new[] { new ConsumableLine { BatchId = batch.Id, Quantity = 3 }, new ConsumableLine { BatchId = batch.Id, Quantity = 2 } };
        Assert.Equal(12.50m, ClinicalConsumption.Validate(state, lines, new DateOnly(2026, 11, 29)));
        lines[1].Quantity = 3;
        Assert.Throws<DomainException>(() => ClinicalConsumption.Validate(state, lines, new DateOnly(2026, 11, 29)));
    }

    [Fact]
    public void ConsumptionRejectsExpiredLotAndNegativeAmount()
    {
        Services.AddScoped<ClinicState>(); var state = Services.GetRequiredService<ClinicState>();
        var batch = new ClinicEntry(); batch["expires"] = "2020-01-01";
        state.Data["ProductBatches"] = [batch];
        var lines = new[] { new ConsumableLine { BatchId = batch.Id, Quantity = 1 } };
        Assert.Throws<DomainException>(() => ClinicalConsumption.Validate(state, lines, new DateOnly(2026, 11, 29)));
        lines[0].Quantity = -1;
        Assert.Throws<DomainException>(() => ClinicalConsumption.Validate(state, lines, new DateOnly(2026, 11, 29)));
    }
}
