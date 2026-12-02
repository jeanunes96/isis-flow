using System.Globalization;

namespace IsisFlow.UI.Services;

public static class WorkspacePresentation
{
    public static bool Matches(string value, string query) => CultureInfo.GetCultureInfo("pt-BR").CompareInfo.IndexOf(value, query.Trim(), CompareOptions.IgnoreCase | CompareOptions.IgnoreNonSpace) >= 0;

    public static bool PatientMatches(ClinicEntry patient, string query)
    {
        if (new[] { "name", "preferredName", "cpf", "phone", "whatsapp" }.Any(key => Matches(patient[key], query))) return true;
        var digits = new string(query.Where(char.IsDigit).ToArray());
        return digits.Length >= 3 && query.All(character => char.IsDigit(character) || char.IsWhiteSpace(character) || ".-()+".Contains(character))
            && new[] { "cpf", "phone", "whatsapp" }.Any(key => new string(patient[key].Where(char.IsDigit).ToArray()).Contains(digits, StringComparison.Ordinal));
    }

    public static string Tone(string status) => status switch
    {
        "Ativo" or "Confirmado" or "Concluído" or "Concluída" or "Finalizado" or "Aprovado" => "positive",
        "Pendente" or "Agendado" or "Aguardando revisão" or "Rascunho" => "pending",
        "Cancelado" or "Recusado" or "Não compareceu" => "negative",
        "Em atendimento" or "Enviado" => "progress",
        _ => "neutral"
    };

    public static string Section(string store, string key) => store switch
    {
        "Patients" => key switch
        {
            "name" => "Identificação da paciente",
            "phone" => "Contato",
            "cep" => "Endereço",
            "profession" => "Informações complementares",
            "contact" => "Permissões e situação",
            _ => ""
        },
        "ClinicalRecords" => key switch
        {
            "patient" => "Identificação do atendimento",
            "performedProcedure" => "Procedimento e rastreabilidade",
            "professional" => "Avaliação e evolução",
            "guidance" => "Orientações e encerramento",
            _ => ""
        },
        "FinancialTransactions" => key switch
        {
            "name" => "Identificação do lançamento",
            "date" => "Valores e vencimento",
            "method" => "Pagamento e observações",
            _ => ""
        },
        _ => ""
    };
}
