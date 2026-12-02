# Análise do ClínicaFlow

## Refinamento visual de 01/12/2026

O usuário forneceu duas capturas como alvo explícito: catálogo em cartões com ícones/descrições e editor com metadados e variáveis à esquerda, importação opcional e texto à direita. Esse fluxo direto foi priorizado, sem acrescentar uma etapa obrigatória de prévia antes da edição. A revisão da interface também identificou uma aba antiga local do ISIS Flow em 127.0.0.1:5181; a versão publicada deve ser conferida na origem oficial.

Na 0.5.0, catálogo, ações e editor seguem essa organização com componentes próprios. A barra agora inclui fonte, tamanho, cor, sublinhado, tachado e alinhamento persistentes no PDF. Os limites de 0.4.0 descritos abaixo são históricos: diagramação sobre PDF, links, inserção de imagens em templates e assinatura remota continuam ausentes; a formatação básica de fonte/cor/alinhamento foi implementada nesta entrega.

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

## Inspeção ampliada — 30/11/2026

Todas as áreas listadas abaixo foram abertas na sessão autenticada do Chrome. Foram usados menus, abas, categorias, busca, criação de template e formulários sem salvar registros na referência. A conta estava sem pacientes e procedimentos. Portanto, esta inspeção não comprova os fluxos que dependem de atendimento existente, contratação ou integração externa. A tela de assinatura/plano de assinatura não teve carregamento conclusivo e continua não verificada.

| Página visitada | Observação pela interface | Adaptação e diferenças no ISIS Flow |
| --- | --- | --- |
| Início | Indicadores, atalhos e orientações iniciais | Dashboard local existente; organização visual simplificada |
| Agenda | Mês, lista/timeline, densidade, horários, aniversários e espera | Dia/semana/mês/lista, bloqueios e iniciar atendimento; lista de espera e compromissos pessoais separados ainda ausentes |
| Pacientes | Formulário com dados pessoais, contatos, responsável e endereço | Cadastro completo, CEP offline e histórico existentes; avatar cadastral ausente |
| Importação de pacientes | Área dedicada de importação | Apenas restauração do backup do próprio app; importação de planilha ainda ausente |
| Profissionais/salas | Organização por profissionais e salas | Configuração única de Carla Isis, conforme escopo autorizado |
| Procedimentos | Catálogo, pacotes/planos, sessões, retorno, produto e custo | Catálogo, orçamento, plano e consumo por lote existentes; pacotes comerciais e sessões automáticas ainda ausentes |
| Portfólio | Apresentação de trabalhos e compartilhamento público | Fotografias e comparativos locais; página pública não implementada |
| Mensagens | Modelos e integração para comunicação | WhatsApp manual com autorização; sem envio automático |
| Lembretes | Categorias e recorrência | Tarefas e retornos locais; recorrência de tarefas ainda ausente |
| Analytics | Abas de indicadores e análise | Dashboard e dez relatórios locais; sem afirmar equivalência de todos os indicadores |
| Calculadora de procedimentos | Custos e margem | Custo/preço no catálogo e margem em relatórios; simulador dedicado ainda ausente |
| Financeiro | Recebimentos, previsões, transações, lucro, orçamentos e gastos | Receitas/despesas, parcelas, pagamentos, estornos e orçamento PDF; composição das telas diferente |
| Estoque | Produtos, fornecedores, movimentos, compras e notas | Produtos/fornecedores/lotes/movimentos existentes; compras e importação de notas ausentes |
| Gastos | Gestão dedicada de despesas | Integrada ao Financeiro |
| CRM | Etapas de leads em quadro | Retornos/inativos/aniversários/planos e tarefas; funil de leads ainda ausente |
| Loja | Vendas de produtos | Controle de estoque clínico; venda de varejo ainda ausente |
| Documentos | Abas Documentos/Templates Anamnese, biblioteca e editores | Entrega prioritária 0.4.0 descrita abaixo |
| Receituário | Modelos, geração, assinaturas e PDF | Documentos locais genéricos; fluxo dedicado de receitas ainda ausente |
| Guia Inteligente | Conteúdo/protocolos de apoio | Não reproduzido; decisão e redação clínicas pertencem à profissional |
| Clube Flow | Produtos/benefícios comerciais | Não aplicável ao app de uma clínica sem serviços pagos obrigatórios |
| FlowEdit | Edição de divulgação, elementos e adesivos | Galeria/comparativos clínicos; editor de marketing não implementado |
| Suporte | Área de suporte | Tour e ajuda locais existentes |
| Privacidade/termos | Páginas institucionais | Documentação e configuração locais próprias; textos da referência não copiados |
| Configurações | Perfil, preferências, integrações e equipe | Marca, profissional, horários, segurança e backup; sem equipe/serviços externos |

### Documentos: fluxo observado e implementado

Na referência, **Modelos Prontos** abre um modal com categorias e cartões; **Novo Template Digital** abre uma janela ampla com metadados à esquerda e editor à direita. A coluna lateral contém nome, categoria, descrição, indicação de uso e campos automáticos. O texto já aparece formatado durante a edição. O arquivo base PDF/Word é opcional. O fluxo de upload de PDF com posicionamento de campos é separado do editor de texto.

A entrega 0.4.0 traz abas, instruções, filtros, busca, cartões, catálogo modal, seleção direta do modelo, editor com coluna lateral, importação local de texto PDF/DOCX, negrito/itálico/título/listas marcadas e numeradas, desfazer/refazer e variáveis inseridas na posição do cursor. Formatação arbitrária de fonte, cor, sublinhado e alinhamento, posicionamento sobre PDF e assinatura remota ainda não estão implementados. A importação extrai texto; não promete manter a diagramação do arquivo original e não faz OCR.

Foram conferidos 23 temas de documentos: Harmonização (9), Estética (2), Odontologia (2) e Tricologia (10). O catálogo do ISIS Flow cobre esses temas com redação original e mantém seus modelos anteriores em Outros modelos. Não se declara reprodução literal dos textos da referência nem aprovação clínica/jurídica dos rascunhos.

### Anamneses: catálogo conferido

| Modelo | Perguntas na referência e no catálogo local |
| --- | ---: |
| Ficha de Avaliação Capilar (Tricologia) | 114 |
| Ficha Cadastral + Ficha de Anamnese | 43 |
| Anamnese Facial Completa | 15 |
| Anamnese Odontológica | 15 |
| Anamnese Corporal | 14 |
| Avaliação Pré-Procedimento | 11 |
| Ficha de Primeira Consulta | 15 |
| Anamnese Dermatológica | 14 |
| Acompanhamento Pós-Operatório | 12 |
| Anamnese Estética Básica | 11 |

O editor observado permite escolher tipo, texto de apoio, obrigatoriedade e ordem. O ISIS Flow implementa 16 tipos: texto, texto longo, sim/não, sim/não com detalhes, data, número, múltipla escolha de resposta única, satisfação, qualidade, tamanho, frequência, intensidade, EVA 0–10, evolução, concordância e informação/declaração. Há edição, duplicação, ordenação, remoção confirmada e prévia interativa sem gravar respostas. Os temas e quantidades coincidem; as perguntas locais têm redação própria. Fotografias como resposta de anamnese ainda não estão implementadas; fotos continuam no histórico/mapa facial.

### Entregas e rastreabilidade

1. **Documentos e anamnese:** prioridade aplicada à versão 0.4.0, com regressão específica nos navegadores.
2. **Rotina clínica:** cadastro, agenda, prontuário, fotos/mapa, orçamento e estoque já integrados; diferenças adicionais constam na tabela e não são declaradas concluídas.
3. **Gestão e conveniência:** funcionalidades adicionais como funil de leads, compras, recorrência e simulador permanecem registradas como pendentes. Integrações remotas/comerciais não foram ativadas.

O levantamento cobre as páginas acessíveis da conta, não uma auditoria exaustiva de todas as combinações de dados e permissões do produto de referência.
