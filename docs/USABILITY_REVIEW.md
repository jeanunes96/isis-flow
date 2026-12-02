# Revisão de usabilidade — 0.6.0

Data: 01/12/2026. Revisão do ISIS Flow com dados fictícios, código dos componentes e navegação nas 18 áreas. A referência Clinica Flow e suas diferenças estão documentadas em REFERENCE_ANALYSIS.md; esta entrega aprimora a rotina local do ISIS Flow.

## Melhorias aplicadas

| Área | Dificuldade observada | Resultado |
| --- | --- | --- |
| Navegação e aparência | Hierarquia inconsistente, pouca orientação e contraste insuficiente no tema escuro | Descrição do propósito de cada tela, cartões e espaçamento consistentes, estados com texto e cor, foco de navegação, link para pular ao conteúdo e contraste corrigido |
| Visão geral | Ações frequentes exigiam procurar o módulo; agenda vazia podia parecer quebrada | Atalhos para cadastro, documentos e orçamento; próximos atendimentos abrem o registro; mensagem quando não há próximos horários; botão Este mês e validação do período |
| Busca de pacientes | Acentos e pontuação dificultavam localizar pacientes; nenhum retorno quando vazia | Busca por nome/nome social, CPF ou telefone sem acentos e com normalização numérica; contagem, indicação de arquivo e retorno à tela. Busca superior não consulta notas clínicas |
| Pacientes | Formulário longo sem agrupamento; detalhes mostravam uma data genérica | Seções de identificação, contato, endereço, complementos e permissões; dados de contato na lista; filtro de situação e ordenação |
| Agenda | Dia ocupava uma coluna estreita; lista apresentava dias vazios e avançava só sete dias | Dia usa toda a largura; filtros combinados de situação/procedimento; lista apresenta 30 dias desde a data escolhida, omite dias vazios e avança 30 dias; destaque de hoje |
| Prontuários | Campos clínicos e rastreabilidade misturados | Seções de identificação, procedimento/produto, avaliação e encerramento; filtros e data sem horário fictício. Finalização e retificações preservadas |
| Procedimentos | Lista não destacava o preço e a duração | Preço e duração visíveis; pesquisa, situação e ordenação |
| Documentos e anamneses | Entrada frequente pelo menu; tour com nomes antigos; tema escuro pouco legível | Atalho direto, ajuda corrigida, contraste de controles preservado. Catálogo, cópias, editor rico, PDF e assinaturas da 0.5 continuam disponíveis |
| Orçamentos | Listagem não destacava total e validade | Total com desconto e validade na lista; atalho de criação na página inicial |
| Financeiro | Informações úteis exigiam abrir cada lançamento | Valor, vencimento e valor pago na lista; filtros com limpeza explícita e seção de valores no cadastro |
| Estoque e lotes | Detalhes genéricos | Unidade/mínimo no produto; produto, saldo e validade no lote |
| Fornecedores | Lista genérica, sem ordenação | Contato/e-mail nos detalhes, situação e ordenação por nome |
| Acompanhamento | Grupos vazios pareciam blocos incompletos | Explicações específicas para ausência de aniversários, retornos e planos |
| Planos de tratamento | Título da página aparecia como Visão geral | Título correto e explicação do fluxo de orçamento aprovado |
| Fotografias | Qualidade inicial aparecia vazia devido ao decimal pt-BR | Seleção Equilibrada exibida corretamente; conversão numérica explícita |
| Mapa facial | Organização visual divergente das demais telas | Aparência e descrição compartilhadas; fluxo de fotografia e marcação mantido e coberto pela regressão clínica |
| Relatórios | Hierarquia visual pouco clara | Mesmo padrão de cartões, textos e controles; exportações e cálculo preservados |
| Backup e segurança | Aviso com baixo contraste no tema escuro | Contraste corrigido; exportação e confirmação manual no iCloud preservadas |
| Configurações e versão | Barra de novidades sem seu CSS isolado | Folha de estilos do Blazor carregada; versão e novidades apresentadas corretamente |

Listas de cadastro agora contam resultados, permitem ordenação por nome/atualização e, quando há situação, filtram esse campo. Busca sem resultado apresenta ação para limpar filtros. Botões Salvar/Cancelar ficam visíveis ao rolar formulários longos.

## Verificação

- Nova regressão workspace-smoke: cadastro pelo atalho, busca normalizada, arquivados, ordenação, filtros combinados, calendário diário, lista de 30 dias, título de planos, seleção de qualidade e tema escuro.
- 18 áreas em larguras 1366, 1024, 768 e 390 nos motores Chromium/WebKit; conferência de transbordamento e capturas de tela. Dados fictícios isolados por contexto de navegador.
- Regressões existentes de documentos e atendimento para preservar importação, edição, PDF, assinatura, rastreabilidade, estoque, financeiro, fotos e mapa.
- Testes completos e evidência de publicação são registrados em IMPLEMENTATION_STATUS.md e TESTING.md.

## Próximas oportunidades identificadas

Sem promessa de inclusão nesta versão: busca dentro dos seletores de pacientes/procedimentos para bases grandes; paginação/virtualização de históricos extensos; ligação de tarefas do acompanhamento aos cadastros; comparação campo a campo de retificações; automação do acompanhamento de planos a partir de sessões clínicas. As limitações do comparativo funcional com Clinica Flow permanecem no levantamento de referência.

A inspeção automatizada não substitui a validação em iPad físico, uso de câmera/Apple Pencil e revisão clínica dos modelos. O backup continua exigindo salvar e conferir o arquivo no app Arquivos; não foi implantada sincronização automática.
