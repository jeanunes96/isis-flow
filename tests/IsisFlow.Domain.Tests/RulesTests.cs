using IsisFlow.Domain;
using Xunit;

namespace IsisFlow.Domain.Tests;

public sealed class RulesTests
{
    [Theory]
    [InlineData("111.111.111-11")]
    [InlineData("123")]
    [InlineData("00000000000")]
    [InlineData("12345678900")]
    public void RejectsInvalidCpf(string value) => Assert.False(Cpf.IsValid(value));

    [Fact]
    public void AcceptsCalculatedTestCpf() => Assert.True(Cpf.IsValid("123.456.789-09"));

    [Fact]
    public void InstallmentsPreserveEveryCent()
    {
        var installments = Money.Split(100m, 3);
        Assert.Equal(new[] { 33.34m, 33.33m, 33.33m }, installments);
        Assert.Equal(100m, installments.Sum());
    }

    [Fact]
    public void RoundsHalfCentAwayFromZero() => Assert.Equal(1.01m, Money.Round(1.005m));

    [Fact]
    public void DiscountCannotExceedItemTotal() => Assert.Throws<DomainException>(() => Money.Total(2, 10, 21));

    [Fact]
    public void AdjacentAppointmentsDoNotConflict()
    {
        var first = NewAppointment(DateTimeOffset.Parse("2026-01-01T10:00:00-03:00"));
        var second = NewAppointment(first.EndsAt);
        Assert.False(first.ConflictsWith(second));
        Assert.True(first.ConflictsWith(second with { StartsAt = first.EndsAt.AddMinutes(-1) }));
        Assert.False(first.ConflictsWith(second with { StartsAt = first.StartsAt, Status = AppointmentStatus.Cancelled }));
    }

    [Fact]
    public void InventoryCannotBecomeNegative()
    {
        var batch = new ProductBatch(Guid.NewGuid(), Guid.NewGuid(), "TEST", new DateOnly(2030, 1, 1), 2, 10, "un");
        Assert.Throws<DomainException>(() => batch.Move(-3));
        Assert.Equal(0, batch.Move(-2).Quantity);
        Assert.Equal(2, batch.Quantity);
    }

    [Fact]
    public void RectificationKeepsOriginalContent()
    {
        var record = new ClinicalRecord(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "Original", true, 1, "Profissional fictícia", DateTimeOffset.UtcNow);
        var result = record.Rectify("Retificado", "Correção de digitação", DateTimeOffset.UtcNow);
        Assert.Equal("Original", result.Revision.Content);
        Assert.Equal(1, result.Revision.Version);
        Assert.Equal(2, result.Record.Version);
        Assert.Equal("Original", record.Content);
    }

    [Fact]
    public void PaymentsAndRefundsKeepAmountsConsistent()
    {
        var transaction = new FinancialTransaction(Guid.NewGuid(), null, null, "Teste", TransactionKind.Income, 100, 0, 0,
            new DateOnly(2026, 1, 1), PaymentMethod.CreditCard);
        var paid = transaction.Pay(60, 2);
        Assert.Equal(40, paid.Outstanding);
        Assert.Equal(58, paid.NetReceived);
        Assert.Throws<DomainException>(() => paid.Pay(41, 0));
        Assert.Equal(30, paid.Refund(30, 1).PaidAmount);
    }

    private static Appointment NewAppointment(DateTimeOffset start) => new(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), start, 30, 100, AppointmentStatus.Scheduled);

    [Fact]
    public void ValidationRejectsInvalidIdentitiesAndRanges()
    {
        Assert.Throws<DomainException>(() => new Patient(Guid.Empty, "", "", "", null).Validate(new(2026, 1, 1)));
        Assert.Throws<DomainException>(() => new Patient(Guid.NewGuid(), "Teste", "111", "", null).Validate(new(2026, 1, 1)));
        Assert.Throws<DomainException>(() => new Patient(Guid.NewGuid(), "Teste", "", "", new(2030, 1, 1)).Validate(new(2026, 1, 1)));
        new Patient(Guid.NewGuid(), "Teste", "", "", null).Validate(new(2026, 1, 1));
        var appointment = NewAppointment(DateTimeOffset.UtcNow);
        appointment.Validate();
        Assert.Throws<DomainException>(() => (appointment with { PatientId = Guid.Empty }).Validate());
        Assert.Throws<DomainException>(() => (appointment with { DurationMinutes = 0 }).Validate());
        Assert.Throws<DomainException>(() => (appointment with { ExpectedAmount = -1 }).Validate());
        Assert.Equal(15, Money.Total(2, 10, 5));
        Assert.Throws<DomainException>(() => Money.Total(0, 1, 0));
        Assert.Throws<DomainException>(() => Money.Split(-1, 1));
        Assert.Throws<DomainException>(() => Money.Split(1, 0));
    }

    [Fact]
    public void EmptyMovementAndInvalidRectificationsAreRejected()
    {
        var batch = new ProductBatch(Guid.NewGuid(), Guid.NewGuid(), "T", new(2030, 1, 1), 1, 10, "un");
        Assert.Throws<DomainException>(() => batch.Move(0));
        var record = new ClinicalRecord(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "Original", false, 1, "Teste", DateTimeOffset.UtcNow);
        Assert.Throws<DomainException>(() => record.Rectify("Novo", "Razão", DateTimeOffset.UtcNow));
        Assert.Throws<DomainException>(() => (record with { Finalized = true }).Rectify("Novo", "", DateTimeOffset.UtcNow));
        var financial = new FinancialTransaction(Guid.NewGuid(), null, null, "Teste", TransactionKind.Income, 10, 0, 0, new(2026, 1, 1), PaymentMethod.Pix);
        Assert.Throws<DomainException>(() => financial.Refund(1, 0));
    }
}
