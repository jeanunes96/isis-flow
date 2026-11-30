# Análise do ClínicaFlow

Inspeção autenticada em 29/11/2026 em https://app.clinicaflow.site/. O endereço do anexo contém uma grafia diferente. Foi utilizada a URL correta já acessada nesta conversa.

## Observações verificadas

Menu lateral agrupado em Principal, Gestão, Premium e Suporte. Há acesso a agenda, pacientes, importação, profissionais/salas, procedimentos, portfólio, mensagens, lembretes, analytics, calculadora, financeiro, estoque, gastos, CRM, loja, documentos/anamneses, receituário e configurações.

A agenda mostra calendário mensal e seleção de dia, pesquisa de paciente, timeline/lista, densidade foco/ampla, horários disponíveis, bloqueios, compromissos pessoais, cadastro rápido, comanda, novo agendamento, aniversariantes e lista de espera.

Pacientes apresenta busca por nome, e-mail ou telefone e filtros de status. O formulário inclui nome, apelido, contatos, CPF com validação, RG, profissão, estado civil, nascimento, gênero, responsável legal, origem, endereço e observações. A conta estava sem pacientes. Não foram criados registros na referência.

Documentos separa modelos de documentos e templates de anamnese. Oferece filtros por tipo, template digital e upload PDF. A orientação visível vincula assinatura e preenchimento à ficha do paciente, com variáveis do paciente e campos de assinatura.

Em 30/11/2026, a página e os editores foram revisitados na sessão autenticada do Chrome. O editor digital apresenta categoria, descrição, indicação de uso e botões de campos automáticos. O editor de anamnese apresenta edição por pergunta. A biblioteca de modelos prontos abre a seleção no editor e reúne 23 temas em Harmonização, Estética, Odontologia e Tricologia. O ISIS Flow usa esses temas com redação própria e aprovação profissional. O posicionamento sobre PDFs e o envio para assinatura são fluxos distintos do editor digital.

## Matriz de adaptação

| Referência observada | ISIS Flow planejado | Simplificação |
| --- | --- | --- |
| Agenda e horários disponíveis | Dia, semana, mês, lista, conflitos e bloqueios | Uma profissional |
| Cadastro e filtros de pacientes | Cadastro, CPF, busca, arquivamento e histórico | Status ativo/arquivado |
| Templates e assinatura na ficha | Modelos versionados e documentos assinados locais | Sem envio remoto |
| Financeiro e gastos no menu | Receitas, despesas, parcelas, recebimentos e estornos | Fluxo único |
| Estoque no menu | Produtos, lotes, movimentos e consumo | Vinculado ao atendimento |
| CRM e lembretes no menu | Retornos, tarefas e contatos manuais | WhatsApp somente por ação explícita |
| Profissionais/salas | Configuração da profissional | Sem gestão de equipe |
| Recursos Premium e IA | Regras determinísticas e preenchimento profissional | Sem serviços externos |
| Hospedagem do sistema de referência | PWA estática com dados no iPad | Criptografia e backup local |

## Financeiro e composição visual

O financeiro foi inspecionado diretamente. Apresenta recebimentos, gastos pagos, lucro líquido, margem, contas a receber e vencidos. Há filtros de período, comparação com período anterior, gráficos por método de pagamento, receitas/despesas e distribuição de gastos. As abas incluem transações, lucro real, previsão, orçamentos e gastos. Existem ações de declarar recebimento e exportar relatório. Na conta vazia a comparação anterior exibe +100%, comportamento que o ISIS Flow deve evitar quando a base for zero.

A composição visual observada usa menu lateral branco, área de conteúdo cinza claro, cards arredondados e cores saturadas distintas por indicador. O ISIS Flow terá composição original e paleta rosa/nude solicitada, com contraste legível e menor densidade de opções para uma profissional.

## Limites da análise

Fluxos internos de prontuários dependem de paciente existente e não foram exercitados nesta primeira inspeção. A presença de um item no menu não comprova seu comportamento interno. A matriz descreve objetivos de implementação, não funcionalidades já concluídas. Código, textos clínicos, marcas e ativos proprietários não foram copiados.
