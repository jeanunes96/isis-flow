namespace IsisFlow.Domain;

public sealed class DomainException(string message) : Exception(message);

public static class Cpf
{
    public static string Normalize(string value) => new(value.Where(char.IsAsciiDigit).ToArray());

    public static bool IsValid(string value)
    {
        var digits = Normalize(value);
        if (digits.Length != 11 || digits.All(character => character == digits[0])) return false;
        for (var length = 9; length <= 10; length++)
        {
            var sum = 0;
            for (var index = 0; index < length; index++) sum += (digits[index] - '0') * (length + 1 - index);
            var remainder = sum * 10 % 11;
            var expected = remainder == 10 ? 0 : remainder;
            if (digits[length] - '0' != expected) return false;
        }
        return true;
    }
}

public static class Money
{
    public static decimal Round(decimal amount) => decimal.Round(amount, 2, MidpointRounding.AwayFromZero);

    public static IReadOnlyList<decimal> Split(decimal amount, int count)
    {
        if (amount < 0 || count < 1 || count > 120) throw new DomainException("Valor ou quantidade de parcelas inválidos.");
        var cents = checked((long)(Round(amount) * 100));
        var baseCents = cents / count;
        var remainder = cents % count;
        return Enumerable.Range(0, count).Select(index => (baseCents + (index < remainder ? 1 : 0)) / 100m).ToArray();
    }

    public static decimal Total(decimal quantity, decimal unitPrice, decimal discount)
    {
        if (quantity <= 0 || unitPrice < 0 || discount < 0) throw new DomainException("Valores do orçamento inválidos.");
        var gross = Round(quantity * unitPrice);
        if (discount > gross) throw new DomainException("O desconto supera o valor do item.");
        return Round(gross - discount);
    }
}

public enum AppointmentStatus { Scheduled, Confirmed, InProgress, Completed, Cancelled, NoShow }

public sealed record Appointment(Guid Id, Guid PatientId, Guid ProcedureId, DateTimeOffset StartsAt,
    int DurationMinutes, decimal ExpectedAmount, AppointmentStatus Status, string Notes = "")
{
    public DateTimeOffset EndsAt => StartsAt.AddMinutes(DurationMinutes);
    public bool OccupiesSchedule => Status is not AppointmentStatus.Cancelled and not AppointmentStatus.NoShow;

    public void Validate()
    {
        if (Id == Guid.Empty || PatientId == Guid.Empty || ProcedureId == Guid.Empty)
            throw new DomainException("Paciente e procedimento são obrigatórios.");
        if (DurationMinutes < 5 || DurationMinutes > 1440 || ExpectedAmount < 0)
            throw new DomainException("Duração ou valor inválido.");
    }

    public bool ConflictsWith(Appointment other) => Id != other.Id && OccupiesSchedule && other.OccupiesSchedule
        && StartsAt < other.EndsAt && EndsAt > other.StartsAt;
}

public sealed record Patient(Guid Id, string Name, string Cpf, string Phone, DateOnly? BirthDate,
    string Email = "", string Address = "", string Notes = "", bool Archived = false)
{
    public void Validate(DateOnly today)
    {
        if (Id == Guid.Empty || string.IsNullOrWhiteSpace(Name) || Name.Trim().Length < 2)
            throw new DomainException("Informe o nome completo do paciente.");
        if (!string.IsNullOrWhiteSpace(Cpf) && !global::IsisFlow.Domain.Cpf.IsValid(Cpf)) throw new DomainException("CPF inválido.");
        if (BirthDate > today) throw new DomainException("A data de nascimento não pode ser futura.");
    }
}

public sealed record Procedure(Guid Id, string Name, string Category, int DurationMinutes, decimal Price,
    decimal EstimatedCost, string Instructions = "", bool Active = true);

public sealed record Product(Guid Id, string Name, string Unit, decimal MinimumStock, string Supplier = "");

public enum TransactionKind { Income, Expense }
public enum PaymentMethod { Pix, Cash, CreditCard, DebitCard, Transfer, Other }

public sealed record FinancialTransaction(Guid Id, Guid? PatientId, Guid? AppointmentId, string Description,
    TransactionKind Kind, decimal Amount, decimal PaidAmount, decimal Fees, DateOnly DueDate,
    PaymentMethod Method, string Category = "")
{
    public decimal Outstanding => Money.Round(Amount - PaidAmount);
    public decimal NetReceived => Money.Round(PaidAmount - Fees);

    public FinancialTransaction Pay(decimal amount, decimal fee)
    {
        if (amount <= 0 || fee < 0 || fee > amount || PaidAmount + amount > Amount)
            throw new DomainException("Pagamento inválido ou superior ao saldo pendente.");
        return this with { PaidAmount = Money.Round(PaidAmount + amount), Fees = Money.Round(Fees + fee) };
    }

    public FinancialTransaction Refund(decimal amount, decimal returnedFee)
    {
        if (amount <= 0 || amount > PaidAmount || returnedFee < 0 || returnedFee > Fees)
            throw new DomainException("Estorno inválido.");
        return this with { PaidAmount = Money.Round(PaidAmount - amount), Fees = Money.Round(Fees - returnedFee) };
    }
}

public sealed record ProductBatch(Guid Id, Guid ProductId, string Lot, DateOnly ExpiresOn, decimal Quantity,
    decimal UnitCost, string Unit)
{
    public ProductBatch Move(decimal change)
    {
        if (change == 0) throw new DomainException("Informe uma quantidade diferente de zero.");
        if (Quantity + change < 0) throw new DomainException("Saldo insuficiente no lote.");
        return this with { Quantity = Quantity + change };
    }
}

public sealed record ClinicalRevision(Guid Id, Guid RecordId, int Version, string Content, string Reason,
    string Professional, DateTimeOffset CreatedAt);

public sealed record ClinicalRecord(Guid Id, Guid PatientId, Guid AppointmentId, string Content,
    bool Finalized, int Version, string Professional, DateTimeOffset UpdatedAt)
{
    public (ClinicalRecord Record, ClinicalRevision Revision) Rectify(string content, string reason, DateTimeOffset now)
    {
        if (!Finalized) throw new DomainException("Somente registros finalizados precisam de retificação.");
        if (string.IsNullOrWhiteSpace(reason) || string.IsNullOrWhiteSpace(content))
            throw new DomainException("Informe a retificação e sua justificativa.");
        var revision = new ClinicalRevision(Guid.NewGuid(), Id, Version, Content, reason, Professional, now);
        return (this with { Content = content, Version = Version + 1, UpdatedAt = now }, revision);
    }
}
