# Evidências de testes — 29/11/2026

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

Seis testes do serviço passaram: autenticação, indisponibilidade segura, integridade, limite de tamanho, retenção e metadados restauráveis. O fluxo de navegador passou em Chromium e WebKit com armazenamento remoto simulado: ativação, deduplicação no mesmo dia, envio no dia seguinte, falha/repetição, espera offline, restauração em aparelho vazio, senha/código incorretos e preservação obrigatória do cofre atual antes da substituição. Os testes não equivalem à comprovação de upload no R2 real. Execute node --test scripts/cloud-backup-tests.mjs e node scripts/cloud-backup-smoke.mjs.
