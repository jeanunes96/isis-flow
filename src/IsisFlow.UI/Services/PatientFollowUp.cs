namespace IsisFlow.UI.Services;

public sealed record FollowUpOpportunity(string Kind, string SourceId, ClinicEntry Patient, DateOnly Date, string Reason, decimal Amount = 0)
{
    public string TaskId => $"followup-{Kind}-{SourceId}";
}

public static class PatientFollowUp
{
    public static bool ContactDue(ClinicEntry task, DateOnly today) => Date(task["date"]) <= today
        && (Date(task["lastContact"]) is not { } last || last < today.AddDays(-7));

    public static IReadOnlyList<FollowUpOpportunity> Opportunities(IEnumerable<ClinicEntry> patients, IEnumerable<ClinicEntry> appointments,
        IEnumerable<ClinicEntry> quotes, IEnumerable<ClinicEntry> tasks, DateOnly today, int inactivityDays = 90, IEnumerable<ClinicEntry>? procedures = null)
    {
        var visits = appointments.ToArray();
        var reminders = tasks.ToArray();
        var result = new List<FollowUpOpportunity>();
        if (inactivityDays is not 30 and not 45 and not 60 and not 90) throw new ArgumentOutOfRangeException(nameof(inactivityDays));
        foreach (var patient in patients.Where(p => p["status"] != "Arquivado" && p["contact"] == "Sim"))
        {
            var patientVisits = visits.Where(a => a["patient"] == patient.Id).ToArray();
            var recentContact = reminders.Any(t => t["patient"] == patient.Id && t["status"] == "Concluída" && t["name"] == "Contato manual pelo WhatsApp"
                && Date(t["date"]) is { } contact && contact >= today.AddDays(-7) && contact <= today);
            if (recentContact) continue;
            var upcoming = patientVisits.Any(a => a["status"] is "Agendado" or "Confirmado" or "Em atendimento" && Date(a["date"]) >= today);
            if (!upcoming)
            {
                var visitsByProcedure = patientVisits.Where(a => a["status"] == "Concluído" && Date(a["date"]) <= today)
                    .OrderByDescending(a => Date(a["date"])).DistinctBy(a => a["procedure"]).ToArray();
                foreach (var last in visitsByProcedure)
                {
                    var procedure = procedures?.FirstOrDefault(x => x.Id == last["procedure"]);
                    if (procedure?["status"] == "Inativo") continue;
                    var completed = Date(last["date"])!.Value;
                    var due = Date(last["return"]);
                    if (due is null && int.TryParse(procedure?["returnDays"], out var days) && days is > 0 and <= 3650 && completed.Year < 9990)
                        due = completed.AddDays(days);
                    if (due is null && last != visitsByProcedure[0]) continue;
                    if (due is null && completed > today.AddDays(-inactivityDays)) continue;
                    due ??= completed.AddDays(inactivityDays);
                    if (due <= today.AddDays(7))
                        result.Add(new("return", last.Id, patient, due.Value, $"Retorno {procedure?["name"]} · {due:dd/MM/yyyy} · Último atendimento em {completed:dd/MM/yyyy}"));
                }
            }
            foreach (var quote in quotes.Where(q => q["patient"] == patient.Id && q["status"] is "Pendente" or "Enviado" or "Em negociação"))
            {
                if (Date(quote["followDate"]) > today) continue;
                if (Date(quote["validUntil"]) is not { } date || date < today) continue;
                result.Add(new("quote", quote.Id, patient, date, $"Proposta aguardando resposta · válida até {date:dd/MM/yyyy}", quote.Number("total")));
            }
        }
        return result.Where(item => !reminders.Any(t => t.Id == item.TaskId))
            .OrderBy(item => item.Date).ThenBy(item => item.Patient["name"]).ToArray();
    }

    public static ClinicEntry CreateTask(FollowUpOpportunity item, DateOnly date)
    {
        var task = new ClinicEntry { Id = item.TaskId };
        task["name"] = item.Kind == "quote" ? "Acompanhar orçamento" : "Convidar para retorno";
        task["patient"] = item.Patient.Id;
        task["date"] = date.ToString("yyyy-MM-dd");
        task["status"] = "Pendente";
        task["followUpKind"] = item.Kind;
        task["sourceId"] = item.SourceId;
        task["notes"] = item.Reason;
        return task;
    }

    private static DateOnly? Date(string value) => DateOnly.TryParse(value.Split('T')[0], out var date) ? date : null;
}
