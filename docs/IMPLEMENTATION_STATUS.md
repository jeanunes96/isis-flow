# Estado da implementação

Atualizado em 10/12/2026. Desenvolvimento em andamento. Nenhum módulo está declarado pronto para uso clínico.

## Integração local — 10/12/2026

Plano ampliado em ACTION_PLAN_2026_12.md. Implementados localmente exclusão protegida de fotos e evolução por atendimento, ajustes responsivos, acompanhamento de retornos/orçamentos inspirado nos chats VoltaCliente e FechaOrçamento do usuário, marca pública e identidade instalável, login/recuperação/importação e cópia offline por conta. Acompanhamento prepara mensagens e registra ações explícitas, sem envio automático. Não atribui receita automaticamente aos contatos nem declara recorrência por procedimento concluída.

143 testes .NET e formatação passaram. E2E de conta nos dois motores validou login, recuperação, importação preservando o cofre, acesso offline e nova entrada; repositório validou backup v2 e recusa de corrupção/adulteração. SQL 001/002 passou em PGlite. Acompanhamento, marca pública e as 18 áreas em quatro larguras passaram em Chromium/WebKit. Gates locais de segurança, microbenchmarks e performance aprovados; escopo e valores em QUALITY_GATES.md. Os testes usam dados fictícios e não equivalem a homologação de contas reais.

**Ainda não publicado:** produção permanece 0.6.0. SQL 001/002 aplicado no Supabase em 10/12; consulta remota confirmou sete tabelas com RLS habilitado. RPCs `clinic_context` e `clinic_snapshot` recusaram acesso anônimo com HTTP 401. O usuário informou o e-mail da profissional; criação segura da senha e vínculo continuam pendentes. Cadastro público ainda aparece habilitado e está sendo corrigido. Candidata enviada ao PR #1, com gates em execução; a primeira auditoria identificou uma dependência vulnerável e o gate de revisão encontrou linhas vazias extras, ambos em correção antes de publicação. GitHub rulesets no repositório privado retornaram HTTP 403 por limitação do plano; gates de Actions não equivalem a proteção contra push direto nem revisão humana obrigatória. Não houve mudança de plano nem exposição pública do repositório. Validação física no iPad e migração dos dados reais permanecem pendentes. Os registros de 09/12 abaixo documentam o estágio anterior, superado parcialmente por esta integração local.

## White label — primeira implementação local em 09/12/2026

Execução iniciada conforme WHITE_LABEL_TASKS.md, com três subagentes e propriedade de arquivos coordenada. Contratos de clínica/vínculo/marca pública versionada implementados. Editor local permite nome do aplicativo, quatro paletas, cor personalizada, modo claro/escuro/automático e logos normal/escuro com prévia. Imagens PNG/JPEG são validadas e redimensionadas no aparelho, preservando transparência; cancelar não aplica o rascunho. A marca é persistida no cofre criptografado e removida da interface ao bloquear. Novos PDFs recebem a marca; documentos assinados existentes são preservados.

Build/publish local, formatação, 124 testes .NET, 19 verificações de backup, testes de PDF e personalização em Chromium/WebKit passaram. Ajuda de Configurações e CI atualizadas. Detalhes e limites em WHITE_LABEL_TASKS.md e TESTING.md.

Ainda não há isolamento completo por clínica no Supabase, provisionamento integrado, marca pública antes do login, importação por clínica ou ícone PWA personalizado. Nenhuma migração, alteração de conta remota ou publicação realizada nesta entrega. Produção continua na 0.6.0; validação física no iPad permanece pendente.

## Migração por conta — trabalho local em 08/12/2026

Atualização em 09/12/2026: usuário definiu uma única usuária, sem provedor de e-mail. SMTP não é mais requisito; o fluxo previsto usa conta criada administrativamente, sem cadastro público, e recuperação assistida com o código criptográfico. Guardas locais contra cadastro/envio de e-mail adicionadas, testes de autenticação e sessão passaram. Falta aplicar o bloqueio de cadastro no servidor e integrar/testar provisionamento e recuperação reais. A referência a SMTP no levantamento de 08/12 abaixo é histórica.

Usuário escolheu Supabase com criptografia no aparelho e código separado de recuperação. Plano e evidências em `SUPABASE_MIGRATION_TASKS.md`. Implementados módulos locais de criptografia/autenticação/sessão/cache/arquivos, RPCs SQL e leitura não destrutiva do cofre. Testes locais de criptografia, sessão, SQL, separação de arquivos e Chromium/WebKit passaram, incluindo preservação byte a byte do cofre e retomada de troca de senha interrompida. Ainda não integrados ao fluxo normal da clínica; SQL não aplicado no Supabase; nenhuma migração ou publicação realizada. Configuração de SMTP para confirmação/recuperação de e-mail pendente. Produção permanece na versão 0.6.0 descrita abaixo.

## Usabilidade e aparência 0.6.0

Revisadas as 18 áreas. Implementados atalhos, busca normalizada, listas com situação/ordenação/contagem, estados vazios claros, cadastro em seções, ações de formulário fixas, agenda com filtros e correção das visões diária/lista, detalhes úteis por tipo de registro e contraste do tema escuro. Corrigidos o título de planos, o seletor de qualidade das fotos e a importação do CSS isolado da barra de versão. Levantamento completo e próximas oportunidades em USABILITY_REVIEW.md.

83 testes .NET e 19 verificações de backup passaram. A matriz completa da CI passou em Chromium/WebKit, incluindo infraestrutura, atualização offline, tour, documentos, atendimento e a nova revisão de 18 telas em quatro larguras. A 0.6.0 foi publicada em https://isis-flow.pages.dev/ pelo commit 8ea4218a214cf6516d5179c88ed0d302527be9e6, pipeline 46790122647, concluída com sucesso na tentativa 2. HTTPS e integridade dos 76 arquivos offline verificados. As suítes de usabilidade e documentos também passaram nos dois motores diretamente em produção. A conferência imediatamente após o primeiro upload encontrou arquivos WASM divergentes do manifesto; após a propagação, a integridade passou, e a repetição somente do job de publicação concluiu com o mesmo artefato. Nenhum dado clínico real foi usado nos testes.

## Refinamento de modelos 0.5.0

Aplicada a organização das imagens de referência fornecidas em 01/12: catálogo com cartões, ícones e descrições; início com escolha de modelo ou criação em branco; metadados/campos automáticos e ações à esquerda; editor amplo à direita. Salvar/Cancelar permanecem visíveis na lateral no tablet. Cópia de modelo cria novo rascunho sem substituir o original. Seleção por categoria e estados de busca vazia mantidos.

Fonte, tamanho, cor, sublinhado, tachado e alinhamento agora são preservados em um formato estruturado validado, além de títulos, negrito, itálico e listas. PDF e prévia leem o mesmo conteúdo. Campos automáticos são resolvidos mesmo quando seu texto atravessa trechos de estilos diferentes, com escape de conteúdo. Templates do catálogo abrem formatados; documentos e modelos antigos continuam legíveis. Os textos clínicos continuam próprios e sujeitos à revisão profissional.

78 testes .NET e 19 verificações de backup passaram. Chromium/WebKit validaram estilos salvos/reabertos/exportados e o fluxo clínico assinado. A 0.5.0 foi publicada em https://isis-flow.pages.dev/ pelo commit 1c23005462f1fe4af03117e3334845875564321d, pipeline 46785399963, concluída com sucesso na tentativa 2. A conferência HTTPS validou 75 arquivos offline e a suíte de documentos passou nos dois navegadores diretamente na produção. A primeira conferência imediatamente após o upload encontrou um arquivo ainda divergente; a verificação seguinte e a repetição do job de publicação passaram sem alteração do artefato. A entrega 0.4.0 abaixo é histórica.

## Entrega atual: documentos 0.4.0

Biblioteca com abas e catálogo modal por categoria; editor amplo com metadados e campos automáticos laterais; lista numerada persistida; importação de texto de PDF/Word totalmente local; dez fichas originais de anamnese com 16 tipos de resposta, duplicação, ordenação, remoção confirmada e prévia. Menu lateral agrupado e ajuda atualizada. Os 23 temas de documentos da referência estão contemplados, com redação própria e revisão profissional obrigatória.

Build Release e 75 testes .NET passaram, assim como 18 verificações de backup e a matriz Chromium/WebKit. A versão 0.4.0 foi publicada em https://isis-flow.pages.dev/ pela pipeline 46558607078, concluída com sucesso em 30/11/2026, commit e48626bda5982b8126e620b28fce2df617df219c. A suíte específica de documentos também passou em Chromium/WebKit na produção, incluindo importação e assinatura com dados fictícios. HTTPS e integridade dos 73 arquivos offline verificados. Os registros abaixo descrevem entregas históricas.

Análise ampliada de todas as áreas acessíveis e matriz de diferenças em REFERENCE_ANALYSIS.md. Não há paridade integral: PDF com campos posicionados, fotos como resposta de anamnese, importação de planilha, compras, funil de leads e outros fluxos adicionais permanecem ausentes. A conta de referência vazia não permitiu exercitar atendimento com paciente existente.

## Evidências

- Requisitos originais preservados em REQUIREMENTS.md.
- Acesso autenticado à referência realizado. Agenda, pacientes e documentos inspecionados pela interface.
- Workspace inicialmente vazio.
- SDK .NET 10.0.404 instalado localmente em .tools/dotnet.
- Solution criada com Domain, Application, Infrastructure, UI, Web e projetos de testes.
- Implementação integrada com persistência criptografada e regressões locais executadas.

## Verificações pendentes

Build Release, 72 testes .NET, 17 verificações estruturais de backup e matriz Chromium/WebKit passaram. Consulte TESTING.md. Publicação HTTPS concluída. Revisão independente, homologação física e aprovação profissional continuam pendentes. Conta Cloudflare e secrets configurados pelo usuário. Repositório privado jeanunes96/isis-flow acessível pelo MCP; publicação concluída.

## Publicação

Publicada em https://isis-flow.pages.dev/ pelo Cloudflare Pages Direct Upload. Repositório privado: https://github.com/jeanunes96/isis-flow. Pipeline 46318445991 aprovada em 29/11/2026, commit 589836abbd9a7f401da5b6d6c49524934baced74. Verificação HTTPS aprovada.

## Cobertura funcional da interface

Levantamento do código em 29/11/2026. Esta tabela descreve implementação integrada. A aprovação de cada módulo depende também das evidências de teste registradas pela execução principal.

| Área | Implementado na interface | Lacunas perante os requisitos completos |
| --- | --- | --- |
| Fundação | Blazor WebAssembly standalone, interface pt-BR tablet-first, navegação recolhível, tema claro/escuro, pesquisa global, estados vazios, mensagens e formulários | Componentes próprios usados em lugar do MudBlazor, que era preferência. Revisão completa de acessibilidade e testes de toque em iPad físico pendentes |
| Cofre | Criação/desbloqueio, bloqueio manual e evento de bloqueio automático que limpa modelos em memória, snapshot atômico de stores | Validação física do comportamento após suspensão e encerramento do Safari pendente |
| Pacientes | Dados cadastrais, CPF, pesquisa, arquivamento, histórico por categoria, exportação local explícita | Alerta de possível duplicidade por nome/telefone implementado. Foto do perfil fica no módulo de fotografias, sem avatar cadastral próprio |
| Agenda | Visões diária/semanal/mensal/lista, bloqueios, conflito de horários, edição/reagendamento, paciente rápido, iniciar/retomar atendimento, mensagem manual WhatsApp | Filtros avançados por procedimento/status e ajustes visuais finos da grade ainda incompletos |
| Prontuário | Avaliação, evolução, orientações, retornos, finalização, retificação com preservação da identidade e versão anterior, consumo por lote e custo real, finalização atômica com agenda e receita prevista | Anexos PDF/JPEG/PNG com hash e limites implementados, preservados nas retificações. Histórico de retificações exibe evolução anterior e motivo, sem comparação completa campo a campo |
| Anamnese | Modelo inicial abrangente, editor por linhas, perguntas sim/não com detalhes condicionais, respostas estruturadas, versão do modelo, duas assinaturas e documento final | Editor visual de tipos complexos de perguntas e modo dedicado de entrega do iPad ao paciente ainda incompletos. Modelos exigem revisão profissional |
| Documentos | Dez modelos originais de rascunho, variáveis resolvidas antes da assinatura, paciente/profissional, versão histórica do modelo, payload canônico imutável e SHA-256, PDF criptografado no cofre | Validação clínica/jurídica dos modelos pendente. Interface de compartilhamento nativo do iPad exige teste físico. Não usa certificação digital |
| Planejamento facial | Componente dedicado para pontos/desenho, vistas originais, cores, notas, unidades, histórico, desfazer/refazer, associação e exportação | Teste Apple Pencil e validação física de coordenadas e pressão pendentes |
| Fotografias | Componente dedicado com importação/câmera, paciente/atendimento, classificação, data, observação, compressão, comparação e zoom, armazenamento criptografado | Câmera, compartilhamento e limites de memória no iPad físico pendentes |
| Procedimentos | Catálogo com preço, duração, custo, descrição, produtos, orientações e situação | Modelo de consentimento aprovado associado ao procedimento e acessível pela agenda; validação física do fluxo pendente |
| Orçamentos/planos | Itens múltiplos com quantidades/preço, desconto e parcelas calculadas, validação, PDF, conversão atômica em plano, quantidade realizada por item | Realizações de plano ainda são registradas manualmente, sem vínculo automático com sessões clínicas |
| Financeiro | Receitas/despesas previstas, pagamentos parciais, estornos justificados, taxas e devoluções de taxas, histórico imutável de movimentos, totais decimais, receita gerada uma vez pela finalização | Parcelamentos mensais criam contas individuais atomicamente com divisão exata de centavos e vencimentos próprios. PaymentInstallments armazena eventos de pagamento. Filtros combinados por vencimento/categoria/paciente/procedimento implementados. Relatórios de margem por procedimento precisam conferência final |
| Estoque | Produtos/lotes, entradas e saídas assinadas, justificativa, saldo protegido por concorrência, validade, mínimo e consumo clínico com custo | Fornecedores possuem cadastro separado e relação opcional nos produtos, preservando referências textuais antigas. Tipos explícitos Entrada/Saída/Ajuste/Perda implementados; relatório analítico de movimentações requer ampliação |
| CRM | Inativos há 90 dias, aniversariantes, retornos, planos pendentes, tarefas, WhatsApp manual com autorização e registro explícito do contato | Template de WhatsApp persistente implementado; automação de tarefas de retorno ainda não implementada |
| Dashboard | Indicadores e alertas calculados por componentes dedicados com dados locais e filtros de período | Conferência completa de todos os indicadores com cenários de regressão e refinamento de gráficos pendentes |
| Relatórios | Exportação CSV protegida contra fórmulas e PDF local com período | Dez relatórios implementados: faturamento, despesas, lucro estimado, atendimentos, procedimentos, pacientes, contas a receber, estoque, produtos utilizados e margem. Cálculos e CSV cobertos por testes; conferência profissional pendente |
| Configurações | Clínica, profissional, registro, contato, endereço, horários textuais, privacidade e tema | Logotipo e cor principal personalizados implementados, com verificação de contraste. Horários estruturados por dia, bloqueio de 1 a 60 minutos e alerta de backup de 1 a 365 dias implementados |
| Backup/offline | Exportação criptografada, confirmação de arquivo externo, preview e restauração, indicação offline, atualização mediante ação explícita | Backup, restauração e atualização testados nos dois navegadores; atualização espera formulário fechado. Reparo explícito do cache implementado. Homologação física pendente |

### Regras de consistência implementadas na UI

- Snapshot atômico das stores e versões antes de carregar os modelos.
- Guardas compartilhadas para duplicidade de CPF e conflitos de agenda entre abas.
- Cadastro rápido da agenda utiliza as mesmas validações e persistência de pacientes.
- Registro iniciado pela agenda utiliza identificador estável para impedir duplicação do atendimento.
- Finalização grava prontuário, consumo por lote, agenda e receita prevista na mesma transação.
- Retificação preserva paciente, data, agendamento e consumo original, mantendo uma cópia da versão anterior.
- Pagamento e estorno atualizam o agregado e o evento financeiro na mesma transação.
- Documento assinado armazena conteúdo canônico, duas assinaturas, versão do modelo, PDF e hashes. Anamnese também grava respostas estruturadas na mesma transação.
- Conversão de orçamento aprovado e criação/atualização do plano ocorrem na mesma transação.

### Testes adicionados pela implementação da UI

Testes de componentes e regras abrangem vinculação dos formulários, escape de conteúdo, proteção dos agregados financeiros, seleção na agenda, CPF/data de nascimento, cálculo de orçamento, preenchimento de variáveis, perguntas condicionais e consumo agregado de lotes. Os resultados reais da execução central devem ser consultados em TESTING.md e nos relatórios em TestResults.

### Incrementos finais de interface

- Financeiro gera de 1 a 120 parcelas mensais com vencimentos individuais, divisão exata de centavos e transação atômica.
- Fornecedores têm cadastro próprio e relação opcional nos produtos.
- Procedimento referencia modelo de consentimento aprovado e a agenda abre o documento com paciente selecionado.
- Configurações aceitam logotipo local e cor principal com contraste mínimo de 4,5 para texto branco.
- Testes adicionais cobrem parcelamento, fim de mês e contraste de cores.




## Ajuda permanente

Tour interativo de 19 etapas, instruções específicas para todas as áreas e ajuda em formulários, histórico e assinaturas. Três testes de componentes e três cenários de navegador por engine passaram, incluindo reinício e preservação de rascunhos. Conteúdo local disponível offline após preparação do cache.

## Ajustes solicitados pela clínica

1. **Documentos e anamnese.** Editor visual com títulos, negrito, itálico e listas durante a edição. Os campos automáticos entram na posição do cursor, e o documento assinado mantém a formatação no PDF. O tour orienta a criação e o preenchimento. O editor de anamnese permite definir a ordem, o tipo, o texto de apoio e a obrigatoriedade da pergunta. Modelos antigos continuam legíveis.
2. **Pacientes.** Dados pessoais, contatos e endereço estruturados. O formulário preenche os campos em branco a partir de um endereço consistente do cofre ou da base pública CEP Aberto. Para preparar a base, use **Preparar busca de CEP offline** no cadastro. O download único usa arquivos estáticos do próprio app, tem cerca de 12 MB e cobre 1.137.150 CEPs. A consulta ocorre no aparelho. CEPs ausentes e endereços incompletos permitem preenchimento manual.
3. **Mapa e fotografias.** Importação na tela do mapa, opção de usar a foto como fundo das marcações e comparativo automático do antes e depois dentro do mesmo vínculo de atendimento. O histórico da paciente inclui a galeria.
4. **Procedimentos realizados.** O prontuário registra nome, marca, lote, validade, quantidade, data e região. O controle de estoque por lote continua vinculado à finalização do atendimento.
5. **Orçamentos.** Situação Pendente e PDF com procedimentos, quantidades, valores unitários, subtotais, desconto, total e parcelas.

## Biblioteca de templates

Documentos e anamneses têm uma biblioteca com pesquisa, filtros e acesso ao editor. O catálogo reúne os 23 temas observados na referência e os modelos locais anteriores. Cada seleção abre um rascunho editável. Modelos aprovados podem ser preenchidos diretamente no histórico do paciente. O editor digital insere campos automáticos, e o editor de anamnese permite montar perguntas de texto ou sim/não. Posicionamento de campos sobre PDF e assinatura remota permanecem fora desta implementação.

## Backup diário no iCloud Drive

A cópia criptografada usa nome fixo e traz a data de criação. A restauração está disponível no primeiro acesso. A gravação e a substituição são feitas no app Arquivos. A sincronização ainda requer validação no iPad físico. Consulte DAILY_BACKUP.md.
