using IsisFlow.Domain;

namespace IsisFlow.Application;

/// <summary>The implementation must commit all writes in each callback atomically.</summary>
public interface IClinicalStore
{
    Task<IReadOnlyList<T>> ListAsync<T>(CancellationToken cancellationToken = default);
    Task CommitAsync(IReadOnlyList<object> records, CancellationToken cancellationToken = default);
}

/// <summary>Serializes operations across tabs using a storage-level lock or transaction.</summary>
public interface IExclusiveOperation
{
    Task RunAsync(Func<CancellationToken, Task> operation, CancellationToken cancellationToken = default);
}

public sealed class ClinicalService(IClinicalStore store, IExclusiveOperation exclusive)
{
    public Task SavePatientAsync(Patient patient, DateOnly today, CancellationToken cancellationToken = default)
        => exclusive.RunAsync(async token =>
        {
            patient.Validate(today);
            var patients = await store.ListAsync<Patient>(token);
            var normalizedCpf = Cpf.Normalize(patient.Cpf);
            if (normalizedCpf.Length > 0 && patients.Any(existing => existing.Id != patient.Id && Cpf.Normalize(existing.Cpf) == normalizedCpf))
                throw new DomainException("Já existe um paciente com este CPF, inclusive entre os arquivados.");
            await store.CommitAsync([patient], token);
        }, cancellationToken);

    public Task SaveAppointmentAsync(Appointment appointment, CancellationToken cancellationToken = default)
        => exclusive.RunAsync(async token =>
        {
            appointment.Validate();
            var patients = await store.ListAsync<Patient>(token);
            if (!patients.Any(patient => patient.Id == appointment.PatientId && !patient.Archived))
                throw new DomainException("Selecione um paciente ativo.");
            var appointments = await store.ListAsync<Appointment>(token);
            if (appointments.Any(appointment.ConflictsWith)) throw new DomainException("Este horário já está ocupado.");
            await store.CommitAsync([appointment], token);
        }, cancellationToken);

    public Task RectifyAsync(Guid recordId, string content, string reason, DateTimeOffset now, CancellationToken cancellationToken = default)
        => exclusive.RunAsync(async token =>
        {
            var record = (await store.ListAsync<ClinicalRecord>(token)).SingleOrDefault(item => item.Id == recordId)
                ?? throw new DomainException("Prontuário não encontrado.");
            var result = record.Rectify(content, reason, now);
            await store.CommitAsync([result.Record, result.Revision], token);
        }, cancellationToken);
}
