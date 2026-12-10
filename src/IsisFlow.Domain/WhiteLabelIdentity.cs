using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace IsisFlow.Domain;

/// <summary>A clinic identity is independent from any authentication account.</summary>
[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record ClinicTenant(
    [property: JsonPropertyName("id")] Guid Id,
    [property: JsonPropertyName("slug")] string Slug,
    [property: JsonPropertyName("displayName")] string DisplayName,
    [property: JsonPropertyName("isActive")] bool IsActive = true)
{
    public void Validate()
    {
        if (Id == Guid.Empty) throw new DomainException("A clínica precisa de um identificador válido.");
        if (Slug is null || !Regex.IsMatch(Slug, "^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$", RegexOptions.CultureInvariant)
            || Slug.Contains("--", StringComparison.Ordinal))
            throw new DomainException("Use um identificador de clínica com até 63 letras minúsculas, números e hífens.");
        WhiteLabelText.Validate(DisplayName, 120, "nome da clínica");
    }
}

[JsonConverter(typeof(JsonStringEnumConverter<ClinicRole>))]
public enum ClinicRole { Owner, Professional, Reception }

/// <summary>Describes membership; it does not replace server authorization or key access.</summary>
[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record ClinicMembership(
    [property: JsonPropertyName("clinicId")] Guid ClinicId,
    [property: JsonPropertyName("userId")] Guid UserId,
    [property: JsonPropertyName("role")] ClinicRole Role,
    [property: JsonPropertyName("isActive")] bool IsActive = true)
{
    public void Validate()
    {
        if (ClinicId == Guid.Empty || UserId == Guid.Empty || !Enum.IsDefined(Role))
            throw new DomainException("O vínculo entre usuário e clínica é inválido.");
    }

    public bool CanManageBrand(Guid clinicId, Guid userId) =>
        clinicId != Guid.Empty && userId != Guid.Empty && IsActive && Role == ClinicRole.Owner
        && ClinicId == clinicId && UserId == userId;
}

internal static class WhiteLabelText
{
    internal static void Validate(string? text, int maximum, string label)
    {
        if (string.IsNullOrWhiteSpace(text) || text.Length > maximum || text != text.Trim()
            || text.Any(character => char.IsControl(character) || character is '<' or '>'))
            throw new DomainException($"Informe um {label} válido, com até {maximum} caracteres e sem marcação.");
    }
}
