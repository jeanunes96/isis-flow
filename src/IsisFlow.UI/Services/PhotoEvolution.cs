using IsisFlow.Domain;

namespace IsisFlow.UI.Services;

/// <summary>Patient/appointment boundaries for evolution photographs.</summary>
public static class PhotoEvolution
{
    public static IEnumerable<ClinicEntry> ForAppointment(IEnumerable<ClinicEntry> photos, string patient, string appointment) =>
        photos.Where(photo => photo["patient"] == patient && photo["appointment"] == appointment)
            .OrderByDescending(photo => photo["date"]).ThenByDescending(photo => photo.CreatedAt);

    public static (ClinicEntry? Before, ClinicEntry? After) Pair(IEnumerable<ClinicEntry> photos)
    {
        var ordered = photos.OrderByDescending(photo => photo["date"]).ThenByDescending(photo => photo.CreatedAt).ToArray();
        foreach (var after in ordered.Where(photo => photo["kind"] is "Depois" or "Retorno"))
        {
            var before = ordered.FirstOrDefault(photo => photo["kind"] == "Antes"
                && photo["patient"] == after["patient"] && photo["appointment"] == after["appointment"]
                && string.CompareOrdinal(photo["date"], after["date"]) <= 0);
            if (before is not null) return (before, after);
        }
        return (null, null);
    }

    public static void EnsureCanDelete(ClinicEntry photo, IReadOnlyDictionary<string, List<ClinicEntry>> data)
    {
        foreach (var store in new[] { "FacialMappings", "ClinicalRecords", "ClinicalRecordRevisions", "SignedDocuments", "AnamnesisResponses" })
        {
            if (!data.TryGetValue(store, out var records)) continue;
            if (records.Any(row => row.Fields.Any(field =>
                field.Value == photo.Id || field.Key is "canonicalPayload" or "attachments" && field.Value.Contains(photo.Id, StringComparison.Ordinal))))
                throw new DomainException("Esta fotografia está vinculada a um mapa ou registro clínico. Preserve o histórico; ela não pode ser excluída.");
        }
    }
}
