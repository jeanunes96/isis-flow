# Evidências de testes — 29/11/2026

## Candidata 0.7.0 — 10/12/2026

Build sem avisos, formatação, publish local e 143 testes .NET passaram (44 Domain, 3 Application, 96 componentes). Chromium/WebKit passaram login, confirmação de recuperação, importação preservando o fingerprint do cofre, offline, recuperação, sincronização automática, falha de rede com fila preservada e retomada. Marca pública, fotografias/evolução, acompanhamento e tour de 20 telas também passaram nos dois motores. Repositório rejeita backup adulterado e snapshot corrompido antes de substituir dados; impede substituição de referências a anexos ausentes no aparelho.

Gates locais: 90 arquivos verificados, microbenchmark 1,22 ms, abertura mediana 526 ms, transferência 10,31 MB, maior tarefa 183 ms e CLS zero. SQL001/002 passaram em PostgreSQL local. No Supabase real, sete tabelas foram verificadas com RLS habilitado e chamadas anônimas a clinic_context/clinic_snapshot foram recusadas (401). Isso ainda não comprova isolamento pela API entre duas contas reais.

PR #1 e CI remota em andamento. A primeira execução identificou Microsoft.Extensions.Validation 10.0.0 vulnerável e linhas vazias extras no diff; correções são exigidas antes da publicação. Nenhuma migração de dados reais ou validação física no iPad foi feita.

## White label local — 09/12/2026

Build e publish Release locais, formatação e 124 testes .NET passaram: 44 Domain, 3 Application e 77 componentes/regras. Os contratos de clínica/vínculo não substituem autorização no servidor; estes testes não comprovam isolamento Supabase.

`branding-smoke.mjs` passou em Chromium e WebKit: salva nome/paleta/logo pela entrada normal de Configurações, reabre e recarrega, descarta rascunho, alterna modos, verifica quatro paletas e contraste em fundos semânticos, preserva PNG transparente e rejeita SVG/origem externa. Editor cabe em 768 px; bloqueio remove a marca privada da interface e o teste verifica ausência dos nomes no localStorage. Capturas em `TestResults/browser/branding-*.png`.

`branding-pdf-tests.mjs` passou com jsPDF real: marca, cor, transparência, proporção, cabeçalho longo, paginação, restauração da marca padrão, hash dos bytes efetivamente salvos e download histórico byte a byte. Quatro PDFs renderizados e inspecionados em `TestResults/pdf`. 19 verificações estruturais de backup passaram.

Regressões de documentos, usabilidade das 18 áreas em quatro larguras, infraestrutura, tour, atualização, interface e atendimento passaram nos dois motores. Interface/atendimento executados na orientação padrão; a matriz adicional paisagem da CI não foi repetida nesta rodada. Nomes esperados dos PDFs atualizados para refletir o nome configurável do aplicativo. A CI incorpora as suítes de marca e PDF; não foi executada remotamente nesta entrega. Validação física no iPad, contas de clínicas distintas, marca pública e piloto remoto permanecem pendentes.

## Incremento 0.6.0 — 01/12/2026

83 testes .NET aprovados (14 Domain, 3 Application, 66 componentes/regras) e 19 verificações estruturais de backup. Novos testes cobrem busca por nome sem acentos, pontuação de telefone/CPF e exclusão de notas privadas da busca superior.

`workspace-smoke.mjs` passou localmente em Chromium/WebKit: cria dados fictícios pela interface, verifica pesquisa/ordenação/situação, agenda diária, filtros combinados, lista de 30 dias, qualidade inicial das fotos, título dos planos e contraste do tema escuro. Percorre as 18 áreas em 1366, 1024, 768 e 390 pixels, sem transbordamento horizontal da página. Capturas em TestResults/browser/workspace-*.png foram inspecionadas. Sem erros JavaScript ou chamadas externas nos fluxos medidos.

Documentos e atendimento passaram nos dois motores. Backup/restauração/offline e tutorial passaram também na execução local Chromium. A pipeline executa a matriz completa em ambos os motores e orientações. Homologação física de iPad e revisão profissional continuam pendentes.

Publicação confirmada pela [pipeline 46790122647](https://github.com/jeanunes96/isis-flow/actions/runs/46790122647), commit 8ea4218a214cf6516d5179c88ed0d302527be9e6, sucesso na tentativa 2. Matriz completa da CI e teste de instalação/offline em produção aprovados. A primeira verificação pós-upload encontrou WASM divergente do manifesto, e a primeira tentativa de navegação não alcançou o atalho novo. Após propagação, a integridade dos 76 arquivos passou; o job de deploy repetido concluiu sem alterar o artefato. Usabilidade das 18 áreas e documentos passaram diretamente em HTTPS tanto no Chromium quanto no WebKit, em novos contextos descartáveis.

## Incremento 0.5.0 — 01/12/2026

78 testes .NET aprovados (14 Domain, 3 Application, 61 componentes/regras), incluindo variáveis divididas entre trechos de formatação, escape de texto e recusa de estilos inválidos. 19 verificações estruturais de backup, incluindo validação do novo corpo formatado.

Regressão de Documentos em Chromium/WebKit cobre fonte, tamanho, cor, sublinhado, centralização e listas após salvar/reabrir; exportação de PDF lida pelo PDF.js, sem serialização exposta no texto; importação local; modelos prontos e anamnese assinada. Fluxo clínico integrado passou nos dois navegadores. Capturas verificadas em desktop/tablet/celular. Verificação adicional local confirmou Salvar visível em 1024×768 e 1366×1024, página legível no tema escuro e cópia independente preservando o original.

Publicação validada: [pipeline 46785399963](https://github.com/jeanunes96/isis-flow/actions/runs/46785399963), commit 1c23005462f1fe4af03117e3334845875564321d, sucesso na tentativa 2. Primeira conferência pós-upload detectou divergência temporária em backup-validation.js; a verificação posterior validou os 75 arquivos, e o job repetido passou com o mesmo artefato. Documentos foram testados diretamente em HTTPS nos dois navegadores; o teste de instalação/offline de produção da pipeline também passou.

## Incremento 0.4.0 — 30/11/2026

Publicação confirmada: [pipeline 46558607078](https://github.com/jeanunes96/isis-flow/actions/runs/46558607078), commit e48626bda5982b8126e620b28fce2df617df219c. A matriz completa da CI e o teste de PWA/offline da produção passaram. A suíte adicional `documents-smoke.mjs` passou nos dois navegadores diretamente em https://isis-flow.pages.dev/, usando contextos descartáveis e dados fictícios. Verificação HTTPS aprovou a integridade de 73 arquivos offline.

- Build Release e 75 testes .NET aprovados (14 Domain, 3 Application, 58 componentes/regras).
- 18 verificações de estrutura e vínculos de backup aprovadas, incluindo as novas perguntas de anamnese.
- Chromium/WebKit: catálogo por categoria, dez anamneses e 114 perguntas da ficha capilar, importação real de texto de Word/PDF, rejeição de PDF inválido sem perder o texto, lista numerada salva/reaberta, múltipla escolha, declaração e reordenação persistidas, prévia que não grava respostas.
- Capturas e verificações de layout em 1366, 1024, 768 e 390 px. Sem exceções JavaScript ou requisições externas nesses fluxos. Isso não substitui o teste de toque no iPad físico.
- Preenchimento de anamnese com validação de resposta obrigatória, revisão, duas assinaturas e integridade do documento final verificados nos dois navegadores.
- Auditoria pnpm incluindo PDF.js e Mammoth: nenhuma vulnerabilidade conhecida reportada. Verificação de formatação .NET aprovada.
- Regressão local de infraestrutura, tour, atualização/cache, backup/restauração, interface e fluxo clínico nos dois navegadores. Fluxo clínico em retrato e paisagem.

Para reproduzir, execute também `python scripts/build-document-import.py` antes do publish e `python scripts/document-fixtures.py` antes de `node scripts/documents-smoke.mjs`. Use os mesmos APP_URL, BROWSER_ENGINE e BROWSER_CHANNEL das demais suítes. Fixtures são fictícias, geradas em TestResults, e não entram na hospedagem.

As evidências de 29/11 abaixo são históricas; os novos resultados estão em TestResults/documents-release e TestResults/browser/documents-*.json. As medições anteriores de cobertura não foram recalculadas nesta entrega.

Execução local em Windows com .NET SDK 10.0.404, Node 24.22.3 e Playwright 1.62.1. Dados exclusivamente fictícios. Pipeline GitHub Actions também executada; os resultados da publicação estão registrados ao final deste documento.

## Resultados medidos

| Verificação | Resultado |
| --- | --- |
| Build/publicação Release | Aprovado; arquivos estáticos gerados |
| xUnit Domain | 14 aprovados |
| xUnit Application | 3 aprovados |
| bUnit e regras dos componentes | 55 aprovados |
| Validação estrutural de backups | 17 aprovados |
| IndexedDB/Web Crypto reais | 14 verificações por navegador |
| Interface, backup, restauração, ajuda e offline | 9 verificações por navegador/orientação |
| Tour e tutoriais por tela | 3 cenários por navegador |
| Fluxos clínicos | 7 cenários por navegador/orientação |
| Atualização e remoção de cache | Espera formulário fechado, preserva dados e reabre após remover cache nos dois navegadores |
| Auditorias NuGet e pnpm | Nenhuma vulnerabilidade conhecida reportada |

Matriz: Chromium e WebKit, 1024×1366 e 1366×1024. Fluxos clínicos abrangem prontuário com anexo, retificação, cobrança única, pagamento/estorno, lote e rejeição de saldo negativo, orçamento/plano, duas assinaturas e integridade, mapa facial e foto fictícia. Verificadas ausência de erros JavaScript e requisições externas. A matriz final usou cabeçalhos CSP previstos para produção.

## Cobertura

Relatórios em TestResults/release-validation: Domain **96,47% das linhas e 96,66% dos ramos** na suíte Domain; Application **100% das linhas e ramos** na suíte Application. UI **24,66% das linhas** em componentes. Cobertura UI não inclui Playwright; não se declara cobertura global de 85%. JavaScript é exercitado no navegador, sem porcentagem instrumentalizada.

## Reproduzir

```sh
dotnet restore IsisFlow.sln
dotnet format IsisFlow.sln --verify-no-changes --no-restore
dotnet test IsisFlow.sln --collect:"XPlat Code Coverage" --results-directory TestResults
dotnet publish src/IsisFlow.Web -c Release
pnpm install --frozen-lockfile --ignore-scripts
pnpm exec playwright install chromium webkit
node scripts/backup-validation-tests.mjs
```

Inicie scripts/serve.mjs com PORT=5181. Execute ui-smoke.mjs, clinical-smoke.mjs, infrastructure-smoke.mjs e update-smoke.mjs com BROWSER_ENGINE=chromium ou webkit. Nos dois primeiros use ORIENTATION=portrait e landscape. BROWSER_CHANNEL=chromium seleciona o navegador do Playwright; o padrão local é Chrome. A CI contém a sequência completa. Relatórios e screenshots em TestResults/browser.

## Compatibilidade e limites

WebKit no Windows apresentou fallback de data para texto; corrigido com evento que preserva ISO pelo [mecanismo oficial Blazor](https://learn.microsoft.com/aspnet/core/blazor/components/event-handling?view=aspnetcore-10.0#custom-event-arguments). Regressão cobre validade de lote e orçamento.

A simulação offline Playwright/WebKit tem [limitação com Service Workers](https://github.com/microsoft/playwright/issues/42775). O teste WebKit desliga o próprio servidor e recarrega do cache. Chromium usa modo offline de rede.

O teste de atualização altera somente o identificador de build numa origem isolada: exercita espera, consentimento e preservação. Não comprova deployment real. Pendentes publicação HTTPS, iPad físico, performance com volumes representativos, acessibilidade completa, aprovação clínica e revisão independente de segurança.

## Execução de publicação e tutoriais

A execução GitHub Actions 46318445991, de 29/11/2026, passou integralmente e publicou o commit 589836abbd9a7f401da5b6d6c49524934baced74. O total passou a 72 testes .NET (14 Domain, 3 Application, 55 componentes/regras). A matriz inclui o tour de 19 etapas, ajuda por tela, preservação de rascunhos e tutorial offline. O tutorial foi também testado na URL de produção em Chromium e WebKit. Resultados anteriores de cobertura permanecem identificados como medições locais anteriores à adição da ajuda.

## Backup privado diário (29/11/2026)

A substituição do arquivo e a sincronização no iCloud Drive exigem validação no iPad físico.
