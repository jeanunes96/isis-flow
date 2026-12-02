namespace IsisFlow.UI.Services;

public static partial class StandardTemplates
{
    public static IEnumerable<ClinicEntry> DocumentCatalog()
    {
        var groups = new (string Category, string[] Topics)[]
        {
            ("Harmonização", ["Consentimento · Harmonização facial", "Consentimento · Toxina botulínica", "Consentimento · Preenchimento com ácido hialurônico", "Consentimento · Harmonização corporal", "Autorização de uso de imagem", "Termo de ciência e responsabilidade", "Cuidados após preenchimento com ácido hialurônico", "Cuidados após toxina botulínica", "Cuidados após bioestimulador de colágeno"]),
            ("Estética", ["Consentimento · Procedimentos estéticos", "Consentimento · Peeling químico"]),
            ("Odontologia", ["Consentimento · Tratamento odontológico", "Consentimento · Clareamento dental"]),
            ("Tricologia", ["Consentimento · Tratamento capilar", "Consentimento · Microagulhamento e drug delivery capilar", "Consentimento · Intradermoterapia capilar", "Consentimento · PRP capilar", "Consentimento · Fotobiomodulação capilar", "Termo de ciência · Minoxidil tópico ou oral", "Alinhamento de expectativas em tricologia", "Autorização de uso de imagem · Tricologia", "Cuidados após procedimento capilar", "Cuidados capilares domiciliares"])
        };
        var existing = Consents().ToDictionary(row => row["name"]);
        foreach (var (category, topics) in groups)
        {
            foreach (var topic in topics)
            {
                var draft = existing.GetValueOrDefault(topic)?.Copy() ?? Draft(topic);
                draft["category"] = category;
                if (draft["body"] == "") draft["body"] = CatalogBody(topic);
                draft["description"] = DescribeTopic(topic);
                draft["usage"] = topic.StartsWith("Cuidados", StringComparison.Ordinal) ? "Após o atendimento, com orientações preenchidas pela profissional." : "Antes do atendimento, após avaliação e esclarecimento das dúvidas.";
                draft["body"] = RichDocument.Template(draft["body"]);
                yield return draft;
            }
        }
        foreach (var draft in existing.Values.Where(row => !groups.Any(group => group.Topics.Contains(row["name"]))))
        {
            draft["category"] = "Outros modelos";
            draft["description"] = DescribeTopic(draft["name"]);
            draft["body"] = RichDocument.Template(draft["body"]);
            yield return draft;
        }
    }

    private static string DescribeTopic(string topic) => topic switch
    {
        "Autorização de uso de imagem" => "Autorização para fotografias e vídeos, com finalidade, canais de divulgação e condições de uso.",
        "Autorização de uso de imagem · Tricologia" => "Registro da autorização para imagens de avaliação e evolução do tratamento capilar.",
        "Termo de ciência e responsabilidade" => "Registre os esclarecimentos, as responsabilidades e o acompanhamento combinado com a paciente.",
        "Informações de privacidade" => "Explique como os dados e registros do atendimento são utilizados e protegidos pela clínica.",
        "Alinhamento de expectativas em tricologia" => "Organize os objetivos do cuidado capilar, as limitações discutidas e a reavaliação.",
        "Termo de ciência · Minoxidil tópico ou oral" => "Registro dos esclarecimentos e do acompanhamento profissional relacionado ao uso de minoxidil.",
        _ when topic.StartsWith("Cuidados", StringComparison.Ordinal) => "Orientações para a paciente: " + topic.ToLowerInvariant() + ", acompanhamento e data de retorno.",
        _ => "Modelo de consentimento para " + topic.Replace("Consentimento · ", "").ToLowerInvariant() + ". Inclui identificação, esclarecimentos e decisão da paciente."
    };

    private static string CatalogBody(string topic)
    {
        var sections = topic switch
        {
            _ when topic.StartsWith("Cuidados", StringComparison.Ordinal) =>
                "Cuidados individualizados e respectivos prazos: [preencher]\nAtividades a evitar e até quando: [preencher]\nQuando e como contatar a clínica: [preencher]\nRetorno combinado: [preencher]",
            _ when topic.StartsWith("Autorização", StringComparison.Ordinal) =>
                "Imagens abrangidas e finalidade autorizada: [preencher]\nIdentificação, canais e período de uso: [preencher]\nForma de recusar ou revogar a divulgação futura: [preencher]",
            _ when topic.StartsWith("Alinhamento", StringComparison.Ordinal) =>
                "Objetivos relatados pelo paciente: [preencher]\nPossibilidades e limitações discutidas: [preencher]\nCritérios e prazo de reavaliação: [preencher]",
            _ when topic.StartsWith("Termo de ciência", StringComparison.Ordinal) =>
                "Informações discutidas e dúvidas esclarecidas: [preencher]\nResponsabilidades e acompanhamento acordados: [preencher]\nCanal de contato da clínica: [preencher]",
            _ => "Recebi explicações sobre o atendimento proposto. Pude perguntar, discutir alternativas e decidir se desejo prosseguir. A decisão registrada abaixo se refere ao plano individual descrito neste documento.\n\nProcedimento e objetivo individualizado: [preencher]\nBenefícios esperados, limites e alternativas: [preencher]\nRiscos relevantes e cuidados aplicáveis: [preencher]\nDúvidas esclarecidas e decisão do paciente: [preencher]"
        };
        return $"{topic}\n\nPaciente: {{paciente}} · CPF: {{cpf}}\nProfissional: {{profissional}} · Data: {{data}}\n\n{sections}";
    }

    public static ClinicEntry Anamnesis()
    {
        var template = Draft("Anamnese facial");
        template["questions"] = """
            Histórico clínico e acompanhamentos atuais
            Alergias conhecidas|simnao
            Uso contínuo ou recente de medicamentos|simnao
            Doenças preexistentes|simnao
            Doença autoimune|simnao
            Diabetes|simnao
            Hipertensão|simnao
            Gestação ou possibilidade de gestação|simnao
            Amamentação|simnao
            Cirurgias anteriores|simnao
            Procedimentos estéticos anteriores|simnao
            Uso de anticoagulantes|simnao
            Histórico de herpes|simnao
            Tendência a queloides|simnao
            Reações adversas anteriores|simnao
            Hábitos pessoais, tabagismo e consumo de álcool
            Cuidados com a pele e exposição solar
            Expectativas e objetivos do tratamento
            Observações adicionais
            """;
        return template;
    }

    public static IEnumerable<ClinicEntry> Consents()
    {
        foreach (var procedure in new[] { "Toxina botulínica", "Preenchimento facial", "Preenchimento labial", "Bioestimuladores", "Skinbooster", "Microagulhamento", "Peelings", "Procedimento personalizado" })
        {
            var template = Draft($"Consentimento · {procedure}");
            template["body"] = $$"""
                CONSENTIMENTO INFORMADO — {{procedure.ToUpperInvariant()}}

                Paciente: {paciente} · CPF: {cpf}
                Profissional responsável: {profissional}
                Data: {data}

                Declaro que recebi explicações individualizadas sobre o procedimento {{procedure}}, seus objetivos e o plano de tratamento registrado no prontuário. Tive oportunidade de esclarecer dúvidas sobre alternativas, limitações, cuidados e riscos relevantes para o meu caso.

                Compreendo que a resposta ao tratamento varia entre pessoas, que resultados específicos não são garantidos e que pode haver necessidade de acompanhamento e reavaliação.

                Informei à profissional minhas condições de saúde, alergias, medicamentos, procedimentos anteriores e outras informações solicitadas na anamnese. Comprometo-me a comunicar alterações dessas informações antes do atendimento.

                Receberei as orientações de cuidados e a forma de contato para comunicar intercorrências. Minha decisão é voluntária e posso solicitar novos esclarecimentos antes da realização do procedimento.

                As características do procedimento, produtos, regiões, quantidades, riscos individualizados e orientações devem constar no plano e no prontuário apresentados pela profissional antes da assinatura.
                """;
            yield return template;
        }
        var image = Draft("Autorização de uso de imagem");
        image["body"] = """
            AUTORIZAÇÃO DE USO DE IMAGEM
            Paciente: {paciente} · CPF: {cpf} · Data: {data}
            Profissional: {profissional}

            As fotografias clínicas integram o acompanhamento do tratamento. Qualquer divulgação externa deve ter finalidade, canais, prazo e forma de identificação descritos pela profissional neste documento antes da assinatura.

            A autorização de divulgação é opcional e independente da contratação do tratamento. Posso solicitar esclarecimentos e apresentar pedido de revogação para os usos futuros pelos canais informados pela clínica.
            """;
        yield return image;
        var privacy = Draft("Informações de privacidade");
        privacy["body"] = """
            INFORMAÇÕES SOBRE DADOS PESSOAIS
            Paciente: {paciente} · CPF: {cpf} · Data: {data}
            Responsável pelo atendimento: {profissional}

            As informações cadastrais, registros clínicos, fotografias e documentos são utilizados para organizar o atendimento e o acompanhamento pela clínica. O ISIS Flow mantém esses dados criptografados no dispositivo da profissional e nos backups que ela exportar.

            A clínica deve informar seus dados de contato, finalidades, bases aplicáveis, prazos de guarda, eventuais compartilhamentos e o canal para solicitações relativas a dados pessoais em sua política de privacidade. Recebi a oportunidade de ler essa política e esclarecer dúvidas.
            """;
        yield return privacy;
    }

    private static ClinicEntry Draft(string name)
    {
        var entry = new ClinicEntry(); entry["name"] = name; entry["status"] = "Aguardando revisão"; entry["version"] = "1";
        return entry;
    }
}

