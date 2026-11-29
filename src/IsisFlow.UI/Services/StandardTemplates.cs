namespace IsisFlow.UI.Services;

public static class StandardTemplates
{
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

