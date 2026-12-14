# Gates de qualidade

Implementação local em 10/12/2026. Os gates usam GitHub Actions sem exigir CodeQL pago para repositório privado. Não representam auditoria completa de segurança nem revisão humana automática.

## Fluxo obrigatório

O workflow reutilizável `ci.yml` executa `Security`, `Microbenchmarks`, `Code review preparation`, a regressão existente e `Performance`. `Quality gates` exige sucesso de todos, inclusive em caso de job ignorado/cancelado. `deploy.yml` já depende do workflow reutilizável inteiro por `needs: validate`; falha em qualquer gate impede publicação. Nenhum segredo de produção é enviado aos jobs de pull request.

| Gate | Critério e evidência |
| --- | --- |
| Security | Dependências npm sem vulnerabilidade alta/crítica; auditoria NuGet; testes de criptografia/autenticação/sessão/arquivos; detecção de formatos de segredos, execução dinâmica e persistência/log de campos sensíveis no código próprio; políticas CSP mínimas |
| Microbenchmarks | Validação real de documentos formatados com 100 e 1.000 blocos; 30 aquecimentos, 9 amostras de 30 execuções; mediana de 1.000 blocos até 25 ms e razão de crescimento abaixo de 25 |
| Performance | Três contextos Chromium novos, viewport 390×844, sem service worker; abertura mediana até 6 s, tarefa principal até 1 s, transferência inicial até 16 MiB e deslocamento de layout até 0,15 |
| Code review preparation | PR com título descritivo, seção de validação preenchida e diff sem erros de whitespace; build, formatação e testes são verificados pela regressão |
| Quality gates | Agrega todos os resultados, sem aceitar skip/cancel como aprovação |

Relatórios JSON ficam nos artefatos `security-results`, `microbenchmark-results` e `performance-results`. Dados dos benchmarks são fictícios. O scanner não inclui bibliotecas vendorizadas, que dependem de auditoria de dependências e revisão de atualização. Não há garantia de detectar todos os segredos ou vulnerabilidades. As medições locais não simulam rede móvel, iPad físico nem atendimentos completos.

## Revisão humana e proteção de main

Após a primeira execução remota, configurar o ruleset de `main`: exigir pull request, checks `Quality gates` e revisão de outro colaborador quando houver revisor disponível; dispensar bypass não é equivalente a aprovação. Uma conta não pode aprovar o próprio PR. Para proprietário único, revisão mecânica continua ativa, mas não se declara revisão humana independente. Disponibilidade de regras em repositório privado depende do plano GitHub e deve ser conferida na conta; não contratar plano pago automaticamente.

Mudanças nos limites, workflows, criptografia, migração e tratamento de fotos merecem revisão explícita. O template de PR pede problema, validação e impacto nos dados. Não é usado um robô que aprova o próprio código.

## Execução local

```text
node scripts/gates-security.mjs
node scripts/benchmark-gates.mjs
node scripts/gates-review.mjs
node scripts/serve.mjs
node scripts/performance-gates.mjs
```

Para performance, `APP_URL` deve apontar para o servidor local, `PLAYWRIGHT_MODULE` pode apontar para a instalação de Playwright e `BROWSER_CHANNEL` seleciona o Chromium disponível. O artefato deve ser compilado antes. `gates-review` valida a descrição somente com o evento real de pull request, sem interpolar conteúdo do PR no shell.

## Evidência desta entrega

Segurança de código próprio passou em 82 arquivos. Os quatro testes account incluídos no gate passaram. Microbenchmark: mediana de aproximadamente 1,23 ms para 1.000 blocos, crescimento 9,69× para entrada 10× maior. Performance no artefato local: mediana de 433 ms, tarefa máxima 127 ms, transferência de 10,15 MB e CLS zero. Estes valores servem como referência inicial; os limites têm margem para runners compartilhados. Nenhuma execução remota ou alteração de proteção de branch foi realizada por este subagente.

Verificação remota em 10/12/2026: GET /repos/jeanunes96/isis-flow/rulesets retornou HTTP 403, exigindo GitHub Pro ou repositório público. Repositório permanece privado, sem mudança de plano. Os gates de Actions bloqueiam o deploy; não equivalem a proteção contra push direto nem aprovação humana obrigatória.
