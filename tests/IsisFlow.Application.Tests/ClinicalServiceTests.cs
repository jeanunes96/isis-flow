using IsisFlow.Application;
using IsisFlow.Domain;
using Xunit;

namespace IsisFlow.Application.Tests;

public sealed class ClinicalServiceTests
{
    [Fact]
    public async Task RejectsDuplicateCpfIncludingArchivedPatients()
    {
        var store = new MemoryStore();
        store.Records.Add(new Patient(Guid.NewGuid(), "Paciente fictício", "12345678909", "", null, Archived: true));
        var service = new ClinicalService(store, new ExclusiveOperation());
        var duplicate = new Patient(Guid.NewGuid(), "Outro fictício", "123.456.789-09", "", null);
        await Assert.ThrowsAsync<DomainException>(() => service.SavePatientAsync(duplicate, new DateOnly(2026, 1, 1)));
        Assert.Single(store.Records);
    }

    [Fact]
    public async Task RectificationCommitsRecordAndHistoryTogether()
    {
        var store = new MemoryStore();
        var record = new ClinicalRecord(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), "Original", true, 1, "Teste", DateTimeOffset.UtcNow);
        store.Records.Add(record);
        await new ClinicalService(store, new ExclusiveOperation()).RectifyAsync(record.Id, "Atualizado", "Correção", DateTimeOffset.UtcNow);
        Assert.Equal(2, store.LastCommit.Count);
        Assert.Equal("Original", Assert.IsType<ClinicalRevision>(store.LastCommit[1]).Content);
    }

    private sealed class MemoryStore : IClinicalStore
    {
        public List<object> Records { get; } = [];
        public IReadOnlyList<object> LastCommit { get; private set; } = [];
        public Task<IReadOnlyList<T>> ListAsync<T>(CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyList<T>>(Records.OfType<T>().ToArray());
        public Task CommitAsync(IReadOnlyList<object> records, CancellationToken cancellationToken = default)
        {
            LastCommit = records;
            Records.AddRange(records);
            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task SavesValidPatientAndAppointmentButRejectsMissingPatientAndConflicts()
    {
        var store = new MemoryStore();
        var service = new ClinicalService(store, new ExclusiveOperation());
        var patient = new Patient(Guid.NewGuid(), "Paciente fictício", "", "", null);
        await service.SavePatientAsync(patient, new(2026, 1, 1));
        Assert.Single(store.LastCommit);
        var appointment = new Appointment(Guid.NewGuid(), patient.Id, Guid.NewGuid(), DateTimeOffset.UtcNow, 30, 100, AppointmentStatus.Scheduled);
        await service.SaveAppointmentAsync(appointment);
        Assert.Equal(appointment, Assert.Single(store.LastCommit));
        await Assert.ThrowsAsync<DomainException>(() => service.SaveAppointmentAsync(appointment with { Id = Guid.NewGuid() }));
        await Assert.ThrowsAsync<DomainException>(() => service.SaveAppointmentAsync(appointment with { Id = Guid.NewGuid(), PatientId = Guid.NewGuid() }));
        await Assert.ThrowsAsync<DomainException>(() => service.RectifyAsync(Guid.NewGuid(), "Novo", "Correção", DateTimeOffset.UtcNow));
    }

    private sealed class ExclusiveOperation : IExclusiveOperation
    {
        public Task RunAsync(Func<CancellationToken, Task> operation, CancellationToken cancellationToken = default)
            => operation(cancellationToken);
    }
}
