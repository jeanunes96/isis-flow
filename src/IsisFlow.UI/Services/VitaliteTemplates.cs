namespace IsisFlow.UI.Services;

public static partial class StandardTemplates
{
    public static ClinicEntry FacialIntake()
    {
        var form = Vitalite(true);
        form["origin"] = "isis-facial-intake";
        return form;
    }

    public static bool IsFacialIntake(ClinicEntry form) =>
        form["origin"] == "isis-facial-intake" && form["questions"] == FacialIntake()["questions"];

    public static ClinicEntry Vitalite(bool anamnesis)
    {
        var entry = Draft(anamnesis ? "Anamnese estética facial · ISIS VITALITÉ" : "Consentimento informado · Toxina botulínica tipo A");
        entry["category"] = "ISIS VITALITÉ";
        if (!anamnesis)
        {
            entry["body"] = """
                Clínica: {clinica}
                Paciente: {paciente} | CPF: {cpf}
                Nascimento: {nascimento} | Telefone: {telefone}
                Profissional: {profissional} | Data do procedimento: {data}

                1. Natureza e finalidade do procedimento Declaro que recebi explicações claras de que a toxina botulínica tipo A é um medicamento biológico que, quando aplicado em músculos selecionados, reduz temporariamente a liberação de acetilcolina na junção neuromuscular e diminui a contração muscular. Na estética, pode suavizar linhas de expressão dinâmicas e contribuir para objetivos específicos previamente avaliados. O efeito é temporário, varia entre pessoas e não interrompe o envelhecimento. 
                Regiões planejadas: __________________
                Objetivo individualizado e plano (músculos/regiões, dose/unidades, produto): ________________

                2. Benefícios esperados e limitações Fui informada de que o resultado não é imediato, costuma começar a ser percebido nos primeiros dias e evolui ao longo de aproximadamente 1 a 2 semanas, podendo variar conforme produto, dose, região e características individuais. A duração é variável e não pode ser garantida. Pode haver resposta parcial, assimetria, necessidade de reavaliação ou ausência de resposta. A toxina não corrige excesso de pele, flacidez importante, perda de volume ou todas as rugas estáticas.

                3. Riscos, efeitos adversos e complicações
                - Dor, ardor, sensibilidade, vermelhidão, inchaço e pequenos hematomas no local da aplicação.
                - Dor de cabeça, sensação de peso, desconforto ou sintomas semelhantes a quadro gripal.
                - Assimetria, alteração temporária da expressão, resultado insuficiente ou excessivo.
                - Ptose palpebral ou de sobrancelha, visão dupla ou alterações temporárias da posição/funcionamento de estruturas próximas.
                - Fraqueza muscular indesejada em músculos vizinhos, dificuldade temporária para realizar determinadas expressões, mastigar ou sorrir, conforme a região tratada.
                - Reações alérgicas, infecção ou outras reações locais, raras.
                - Muito raramente, disseminação do efeito da toxina para além do local de aplicação, podendo causar fraqueza generalizada, dificuldade para engolir, falar ou respirar. Esses sinais exigem avaliação médica imediata/emergência. Entendo que a ocorrência e a intensidade dos efeitos variam entre pessoas e que nenhum procedimento é isento de riscos.

                4. Contraindicações, precauções e dever de informar Informei à profissional, antes da aplicação, se tenho alergia à toxina ou a componentes da formulação, infecção no local, gestação ou amamentação, doença neuromuscular (como miastenia gravis ou síndrome de Lambert-Eaton), fraqueza muscular, dificuldade para engolir/falar/respirar, doença respiratória relevante, ou reação anterior à toxina. Também informei todos os medicamentos e suplementos, especialmente antibióticos aminoglicosídeos, relaxantes musculares, medicamentos que interferem na transmissão neuromuscular, anticoagulantes/antiagregantes e tratamentos que possam alterar a resposta muscular ou aumentar hematomas. Não suspenderei medicamentos prescritos sem orientação do médico responsável. Comuniquei doenças atuais ou anteriores, imunossupressão, tratamentos oncológicos, cirurgias, procedimentos prévios e qualquer alteração de saúde. Compreendo que a profissional poderá adiar, recusar ou solicitar avaliação médica se identificar risco.

                5. Alternativas Foram discutidas, conforme meu caso, a opção de não realizar o procedimento, acompanhamento sem intervenção, tratamentos tópicos ou outros procedimentos. Tive oportunidade de perguntar sobre benefícios, riscos, limitações e alternativas.

                6. Cuidados e acompanhamento
                - Seguir as orientações individualizadas entregues pela profissional.
                - Evitar esfregar, massagear ou pressionar vigorosamente os pontos tratados nas primeiras horas.
                - Evitar exercício físico intenso no restante do dia da aplicação, conforme orientação recebida.
                - Não realizar massagens ou procedimentos faciais na região tratada sem orientação da profissional.
                - Comparecer à reavaliação no período orientado, geralmente entre 14 e 21 dias, se indicada.
                - Entrar em contato com a clínica diante de reação inesperada. Procurar atendimento de emergência imediatamente se houver dificuldade para respirar ou engolir, alteração importante da fala, fraqueza generalizada ou reação alérgica grave.

                7. Fotografias e proteção de dados Fotografias clínicas poderão ser realizadas para documentação no prontuário e comparação da evolução, com acesso restrito e tratamento conforme a legislação de proteção de dados. A autorização para uso de imagem em redes sociais, publicidade ou divulgação é separada, facultativa e não condiciona a realização do procedimento.
                - AUTORIZO fotografias para prontuário e acompanhamento clínico.
                - NÃO AUTORIZO fotografias para prontuário (a profissional explicará eventual impossibilidade técnica de documentação).

                Autorização separada para divulgação pública de imagem (marcar uma opção):
                - AUTORIZO uso de imagem identificável/não identificável para divulgação, conforme autorização específica anexa.
                - NÃO AUTORIZO uso de imagem para divulgação.

                8. Declaração de consentimento Declaro que li (ou me foi lido) este documento, compreendi as informações em linguagem acessível, pude fazer perguntas e recebi respostas satisfatórias. Informei corretamente meu histórico de saúde e medicamentos. Compreendo que posso retirar meu consentimento antes do procedimento. Autorizo, de forma livre e esclarecida, a realização do procedimento descrito, ciente de que não há garantia de resultado específico e de que a profissional manterá seus deveres técnicos, éticos e legais.

                Dúvidas/perguntas e respostas relevantes: ________________

                Registro do procedimento (preenchimento pela profissional)
                Produto / fabricante: _______________
                Lote / validade: _______________
                Diluição / concentração (conforme fabricante): _______________
                Dose total e distribuição por região: _______________
                Regiões e pontos tratados: _______________
                Intercorrências imediatas / conduta: _______________
                Orientações entregues / retorno: _______________

                Este modelo deve ser revisado conforme a bula vigente do produto efetivamente utilizado, normas sanitárias e profissionais aplicáveis e orientação jurídica. Não substitui avaliação individual nem autoriza uso fora das indicações e competências legalmente permitidas.
                """;
            return entry;
        }

        AnamnesisQuestion[] questions =
        [
            new("iv1", "01 | IDENTIFICAÇÃO DA PACIENTE", false, "Seja bem-vinda à Isis Vitalité! Este documento nos ajuda a conhecer seu histórico de saúde, seus procedimentos anteriores e suas expectativas. Suas respostas são importantes para uma avaliação individualizada e mais segura. Preencha com atenção e sinceridade; as informações serão tratadas de forma confidencial para finalidades relacionadas ao atendimento. Informe também condições controladas ou passadas.", false, "info"),
            new("iv2", "Nome completo", false, "", true, "text"),
            new("iv3", "Data de nascimento", false, "", true, "date"),
            new("iv4", "Idade", false, "", false, "number"),
            new("iv5", "Data do procedimento", false, "", true, "date"),
            new("iv6", "WhatsApp", false, "", true, "text"),
            new("iv7", "E-mail", false, "", false, "text"),
            new("iv8", "Profissão", false, "", false, "text"),
            new("iv9", "02 | OBJETIVO DO ATENDIMENTO E EXPECTATIVAS", false, "", false, "info"),
            new("iv10", "Quais procedimentos têm seu interesse? (marque quantos desejar)", false, "", true, "multi", ["Toxina botulínica", "Preenchimento labial", "Olheiras", "Malar / maçãs do rosto", "Mandíbula", "Mento / queixo", "Nariz", "Têmporas", "Sulcos nasogenianos", "Linhas de marionete", "Região perioral", "Outros preenchimentos faciais", "Skinbooster", "PDRN", "Bioestimulador de colágeno", "Outro / ainda não sei"]),
            new("iv11", "Qual é sua principal queixa? Quais mudanças gostaria de perceber?", false, "", false, "longtext"),
            new("iv12", "Que resultados deseja evitar? Há medos, dúvidas ou expectativas específicas?", false, "", false, "longtext"),
            new("iv13", "Já tratou anteriormente essa mesma queixa?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv14", "Se sim, especifique", false, "", false, "longtext"),
            new("iv15", "03 | HISTÓRICO GERAL DE SAÚDE", false, "Assinale condições atuais ou passadas, mesmo que estejam em tratamento ou controladas.", false, "info"),
            new("iv16", "Você possui ou já teve alguma das condições abaixo?", false, "", true, "multi", ["Nenhuma conhecida", "Lúpus", "Artrite reumatoide", "Esclerodermia", "Outra doença autoimune / reumatológica", "Miastenia gravis", "Outra doença neurológica / neuromuscular", "Doença cardíaca / arritmia", "Hipertensão", "Hipotensão", "Diabetes / alteração de glicemia", "Doença renal", "Doença hepática", "Doença hematológica", "Distúrbio de coagulação", "Trombose / embolia", "Imunidade baixa / imunossupressão", "Câncer atual ou anterior", "Tratamento oncológico", "Rosácea", "Dermatite / eczema", "Acne inflamatória", "Infecção de pele", "Cicatriz hipertrófica / queloide", "Cicatrização difícil", "Fibrose", "Outra doença / condição", "Não sei"]),
            new("iv17", "Para cada condição assinalada: informe qual, quando foi diagnosticada, tratamento e situação atual", false, "", false, "longtext"),
            new("iv18", "Já passou por cirurgia ou internação? Inclua cirurgias faciais.", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv19", "Se sim, especifique", false, "", false, "longtext"),
            new("iv20", "Você apresenta alguma doença não controlada, sintoma novo ou está sob investigação médica?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv21", "Se sim, especifique", false, "", false, "longtext"),
            new("iv22", "Tem histórico de desmaios, crises convulsivas ou mal-estar durante agulhas, coleta de sangue ou procedimentos?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv23", "Se sim, especifique", false, "", false, "longtext"),
            new("iv24", "04 | HERPES E LESÕES NA REGIÃO FACIAL", false, "Responda mesmo que nunca tenha apresentado feridas visíveis ou não esteja com sintomas hoje.", false, "info"),
            new("iv25", "Já teve diagnóstico ou suspeita de herpes (labial, facial, genital ou outra localização)?", false, "", true, "choice", ["Sim", "Não", "Não sei"]),
            new("iv26", "Onde já ocorreu?", false, "", false, "multi", ["Lábios", "Face", "Região genital", "Outra região", "Nunca tive", "Não sei"]),
            new("iv27", "Apresenta herpes labial ou facial de repetição?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv28", "Com que frequência?", false, "", false, "choice", ["Nunca", "Menos de uma vez por ano", "1 vez ao ano", "2–3 vezes ao ano", "4 ou mais vezes ao ano", "Não sei"]),
            new("iv29", "Quando foi o último episódio?", false, "", false, "longtext"),
            new("iv30", "Já teve herpes após preenchimento, laser, microagulhamento ou procedimento odontológico?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv31", "Se sim, especifique", false, "", false, "longtext"),
            new("iv32", "Já teve bolhas, feridas, coceira, queimação, ardência ou formigamento nos lábios ou no rosto?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv33", "Se sim, especifique", false, "", false, "longtext"),
            new("iv34", "Neste momento apresenta ferida, bolha, crosta, ardência ou formigamento na região a tratar?", false, "", true, "choice", ["Sim", "Não", "Não sei"]),
            new("iv35", "Se sim, especifique", false, "", false, "longtext"),
            new("iv36", "Já utilizou aciclovir, valaciclovir ou outro antiviral? Qual e quando?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv37", "Se sim, especifique", false, "", false, "longtext"),
            new("iv38", "Usa antiviral atualmente ou recebeu orientação médica por herpes recorrente?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv39", "Se sim, especifique", false, "", false, "longtext"),
            new("iv40", "Outras observações sobre os episódios, gatilhos ou tratamentos", false, "", false, "longtext"),
            new("iv41", "05 | ALERGIAS E REAÇÕES IMPORTANTES", false, "", false, "info"),
            new("iv42", "Possui alergia conhecida a algum dos seguintes itens?", false, "", true, "multi", ["Nenhuma conhecida", "Medicamentos", "Anestésicos locais", "Lidocaína", "Látex", "Cosméticos", "Antissépticos (ex.: clorexidina)", "Ácido hialurônico / componentes de produtos", "Adesivos / curativos", "Outra substância", "Não sei"]),
            new("iv43", "Já teve anafilaxia, inchaço de língua ou garganta, dificuldade para respirar ou outra reação grave?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv44", "Se sim, especifique", false, "", false, "longtext"),
            new("iv45", "Já teve reação importante após anestesia, aplicação injetável ou procedimento estético/odontológico?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv46", "Se sim, especifique", false, "", false, "longtext"),
            new("iv47", "Se tiver alergia: diga a substância, como foi a reação, quando aconteceu e se precisou de atendimento", false, "", false, "longtext"),
            new("iv48", "06 | MEDICAMENTOS, SUPLEMENTOS E TRATAMENTOS", false, "", false, "info"),
            new("iv49", "Utiliza medicamentos prescritos ou de uso eventual?", false, "", true, "choice", ["Sim", "Não", "Não sei"]),
            new("iv50", "Indique o que usa ou usou recentemente", false, "", false, "multi", ["Anticoagulantes", "Antiagregantes (ex.: AAS, clopidogrel)", "Anti-inflamatórios", "Corticoides", "Imunossupressores", "Antibióticos recentes", "Medicamentos para doença autoimune", "Medicamentos neurológicos / musculares", "Relaxantes musculares", "Isotretinoína", "Medicamentos dermatológicos", "Vitaminas / suplementos", "Fitoterápicos", "Outros", "Nenhum"]),
            new("iv51", "Liste nome, dose e frequência dos medicamentos / suplementos, se souber", false, "", false, "longtext"),
            new("iv52", "Recebeu vacina recentemente? Qual e data?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv53", "Se sim, especifique", false, "", false, "longtext"),
            new("iv54", "Realiza tratamento dermatológico atualmente (ácidos, peelings, medicações ou outros)?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv55", "Se sim, especifique", false, "", false, "longtext"),
            new("iv56", "07 | CONDIÇÕES ATUAIS, GESTAÇÃO E SAÚDE BUCAL", false, "", false, "info"),
            new("iv57", "Está grávida?", false, "", true, "choice", ["Sim", "Não", "Não sei"]),
            new("iv58", "Existe possibilidade de gravidez?", false, "", true, "choice", ["Sim", "Não", "Não sei"]),
            new("iv59", "Está amamentando?", false, "", true, "choice", ["Sim", "Não", "Não sei"]),
            new("iv60", "Tem alguma condição hormonal ou endócrina importante?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv61", "Se sim, especifique", false, "", false, "longtext"),
            new("iv62", "Está com febre, gripe, inflamação, infecção, ferida ou tratamento de infecção atualmente?", false, "", true, "choice", ["Sim", "Não", "Não sei"]),
            new("iv63", "Se sim, especifique", false, "", false, "longtext"),
            new("iv64", "Realizou tratamento odontológico, cirurgia, canal, extração ou implante recentemente?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv65", "Se sim, especifique", false, "", false, "longtext"),
            new("iv66", "Tem procedimento odontológico, cirurgia ou tratamento de saúde agendado nas próximas semanas?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv67", "Se sim, especifique", false, "", false, "longtext"),
            new("iv68", "Tem infecção dentária, gengival, dor de dente ou problema bucal em tratamento?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv69", "Se sim, especifique", false, "", false, "longtext"),
            new("iv70", "08 | PROCEDIMENTOS ESTÉTICOS ANTERIORES E MATERIAIS NA FACE", false, "", false, "info"),
            new("iv71", "O que já realizou? (marque todas as opções)", false, "", false, "multi", ["Nunca realizei", "Toxina botulínica", "Preenchimento com ácido hialurônico", "Preenchimento com outro material", "Bioestimulador", "Fios de sustentação", "Skinbooster", "PDRN", "Exossomos", "Microagulhamento", "Peeling químico", "Laser", "Ultrassom microfocado", "Radiofrequência", "Rinoplastia", "Cirurgia plástica facial", "Procedimento odontológico / implante", "Outro"]),
            new("iv72", "Descreva procedimento, região, data aproximada, produto/marca, quantidade e profissional (se souber)", false, "", false, "longtext"),
            new("iv73", "Você sabe se há preenchimento ou outro produto ainda presente na face?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv74", "Se sim, especifique", false, "", false, "longtext"),
            new("iv75", "Já recebeu aplicação de PMMA, silicone líquido, produto permanente ou de composição desconhecida?", false, "", true, "choice", ["Sim", "Não", "Não sei"]),
            new("iv76", "Se sim, especifique", false, "", false, "longtext"),
            new("iv77", "Já utilizou hialuronidase ou precisou corrigir/remover um preenchimento?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv78", "Se sim, especifique", false, "", false, "longtext"),
            new("iv79", "Já apresentou caroço, nódulo, granuloma, endurecimento, fibrose ou inchaço persistente?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv80", "Se sim, especifique", false, "", false, "longtext"),
            new("iv81", "Já teve resultado indesejado ou insatisfatório em procedimento facial?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv82", "Se sim, especifique", false, "", false, "longtext"),
            new("iv83", "09 | INTERCORRÊNCIAS E REAÇÕES APÓS PROCEDIMENTOS", false, "", false, "info"),
            new("iv84", "Já apresentou alguma das situações abaixo após procedimento estético / injetável?", false, "", true, "multi", ["Nunca", "Dor intensa ou persistente", "Edema prolongado", "Hematoma importante", "Nódulos / granulomas", "Fibrose / endurecimento", "Infecção", "Necrose / ferida", "Isquemia / alteração vascular", "Alteração de cor da pele", "Reação alérgica", "Assimetria importante", "Alteração visual", "Necessidade de reversão / hialuronidase", "Atendimento médico / hospitalar", "Outro evento"]),
            new("iv85", "Em caso positivo: informe procedimento, local, data, sintomas, tratamento e evolução", false, "", false, "longtext"),
            new("iv86", "Caso já tenha feito toxina botulínica, teve algum destes efeitos?", false, "", false, "multi", ["Não", "Pálpebra ou sobrancelha caída", "Visão dupla / embaçada", "Dificuldade para engolir / falar / respirar", "Fraqueza muscular incomum", "Assimetria persistente", "Outro", "Nunca fiz toxina"]),
            new("iv87", "Se marcou alguma reação à toxina, descreva quando ocorreu e como evoluiu", false, "", false, "longtext"),
            new("iv88", "10 | REGIÕES FACIAIS E CARACTERÍSTICAS DA PELE", false, "", false, "info"),
            new("iv89", "Quais regiões deseja avaliar? (selecione todas as desejadas)", false, "", true, "multi", ["Testa", "Glabela (entre sobrancelhas)", "Sobrancelhas", "Ao redor dos olhos / pés de galinha", "Olheiras", "Malar / maçãs do rosto", "Têmporas", "Nariz", "Lábios", "Região perioral", "Sulco nasogeniano", "Linhas de marionete", "Mento / queixo", "Mandíbula", "Contorno facial", "Outra"]),
            new("iv90", "Quais características mais incomodam?", false, "", false, "multi", ["Linhas de expressão", "Rugas em repouso", "Perda de volume", "Flacidez", "Assimetria", "Ressecamento", "Textura / poros", "Manchas", "Olheiras", "Cicatrizes", "Outro"]),
            new("iv91", "Para cada região importante, descreva sua queixa, objetivo e se já existe produto aplicado", false, "", false, "longtext"),
            new("iv92", "Observa assimetria natural ou após procedimento?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv93", "Se sim, especifique", false, "", false, "longtext"),
            new("iv94", "Possui lesão, inflamação, acne ativa ou sensibilidade relevante em alguma região a tratar?", false, "", false, "choice", ["Sim", "Não", "Não sei"]),
            new("iv95", "Se sim, especifique", false, "", false, "longtext"),
            new("iv96", "11 | INFORMAÇÕES QUE DESEJA ACRESCENTAR", false, "", false, "info"),
            new("iv97", "Há alguma doença, tratamento, alergia, procedimento ou informação importante não mencionada?", false, "", false, "longtext"),
            new("iv98", "Tem alguma experiência negativa, preocupação ou dúvida que gostaria de compartilhar?", false, "", false, "longtext"),
            new("iv99", "12 | DECLARAÇÃO DA PACIENTE E PRIVACIDADE", false, "Declaro que as informações informadas são verdadeiras e completas segundo meu conhecimento e que comunicarei mudanças em minha saúde, medicamentos, gravidez ou sintomas antes de qualquer atendimento. Estou ciente de que esta ficha não garante a realização do procedimento: a indicação e a segurança dependerão de avaliação individual e poderão exigir esclarecimentos ou avaliação complementar.", false, "info"),
            new("iv100", "Li e estou ciente das declarações acima.", false, "", true, "choice", ["Sim", "Não"]),
            new("iv101", "Aviso de privacidade", false, "A ISIS VITALITÉ | ESTÉTICA AVANÇADA utilizará os dados de identificação e as informações sensíveis sobre saúde desta ficha para organizar o atendimento, avaliar condições relevantes, planejar procedimentos e manter registros clínicos, observadas as bases legais aplicáveis e as obrigações profissionais. O acesso será restrito a pessoas autorizadas e os dados serão protegidos por medidas adequadas. O prazo de guarda observará as exigências legais e profissionais pertinentes. A paciente poderá solicitar informações e exercer os direitos previstos na LGPD pelo canal informado pela clínica.", false, "info"),
            new("iv102", "Li o aviso de privacidade e estou ciente.", false, "", true, "choice", ["Sim", "Não"]),
            new("iv103", "Local e data", false, "", false, "text"),
        ];
        entry["questions"] = "schema:" + System.Text.Json.JsonSerializer.Serialize(questions);
        return entry;
    }
}
