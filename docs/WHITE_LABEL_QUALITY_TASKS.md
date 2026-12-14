# White label — tarefas de qualidade e operação

Planejamento de 09/12/2026. Responsável delegado: subagente `white_label_quality`. Após autorização, implementou testes locais de personalização e PDF; resultados em TESTING.md. Este documento mantém os critérios para a entrega completa, incluindo isolamento remoto ainda não implementado. Nenhuma publicação realizada.

O planejamento consolidado e a distribuição principal estão em `WHITE_LABEL_TASKS.md` (WL01–WL22); os códigos Q01–Q12 abaixo detalham critérios de qualidade para essas entregas.

## Base inspecionada

Lidos `AGENTS.md`, `docs/REQUIREMENTS.md`, `docs/IMPLEMENTATION_STATUS.md`, `.github/workflows/ci.yml`, `scripts/deploy-pages.mjs`, `scripts/smoke.mjs`, `scripts/update-smoke.mjs`, `scripts/account-browser-tests.mjs`, `src/IsisFlow.Web/wwwroot/service-worker.published.js`, `manifest.webmanifest` e `Branding.cs`.

A CI existente já executa build/formatação/testes .NET, auditorias de dependências, validação de backup e regressões em Chromium/WebKit. Os novos testes `account-*` ainda não constam dessa matriz. O deploy contém nome fixo de projeto e manifesto PWA fixo; o service worker usa um cache de arquivos estáticos por versão na origem. A validação atual de cor cobre somente contraste do destaque contra branco. O estado documentado continua sendo produção 0.6.0 com migração de contas ainda não integrada/publicada.

## Matriz mínima de cenários

| Dimensão | Cobertura exigida |
| --- | --- |
| Clínicas fictícias | Clínica A com identidade ISIS atual e Clínica B com nome, logo e paleta diferentes; nenhuma paciente real |
| Contas | Proprietária A, proprietária B e sessão anônima; conta vinculada às duas clínicas apenas se tal recurso entrar no escopo |
| Navegadores | Chromium e WebKit em contextos limpos; iPad físico para instalação, suspensão, câmera e retorno ao aplicativo |
| Aparelhos/origens | Duas sessões simultâneas; mesmo navegador alternando contas; endereços distintos caso escolhida uma origem por clínica |
| Aparência | Temas claro/escuro; cores muito claras/escuras; logo ausente, transparente, retangular e quadrado; nome longo |
| Layout | Larguras 390, 768, 1024 e 1366; retrato/paisagem; foco por teclado e operação por toque |
| Conexão | Online, offline após preparação, resposta perdida, reconexão, atualização com edição aberta e fila pendente |

## Tasks distribuíveis

| ID | Tarefa e responsável de execução | Depende de | Critério de aceite verificável |
| --- | --- | --- | --- |
| Q01 | QA: criar fixtures e matriz de evidências por clínica | Contrato de identificação da clínica e campos de marca | Dois conjuntos fictícios distinguíveis, sem mocks em produção; cada resultado registra versão, navegador, clínica fictícia e cenário; nenhum segredo/registro real nos relatórios |
| Q02 | Segurança/QA: comprovar isolamento de leitura e escrita | RLS/RPC por clínica e associação de usuários implementadas | Conta A não consegue ler, inserir, atualizar, excluir, preparar importação nem alterar marca privada de B; tentativa de trocar identificador no payload/URL falha no servidor; anônimo recebe apenas os campos públicos de marca autorizados; testar API real em ambiente de homologação além do SQL local |
| Q03 | QA: comprovar isolamento de cache e sessão | Cache/fila/chaves particionados pela clínica | A → logout/bloqueio → B não mostra pacientes, rascunhos, fotos, chave, logo privada ou notificações de A; resposta tardia não restaura sessão antiga; troca entre abas não mistura filas; dados clínicos, senhas e chaves não aparecem em localStorage, Cache Storage ou logs |
| Q04 | UI/QA: validar logo e editor de tema | Editor de marca e tokens visuais implementados | Prévia não altera a configuração salva; cancelar restaura a aparência anterior; salvar persiste após recarregar e reabrir; configurações inválidas são recusadas sem destruir a marca anterior; falha de upload mostra erro; somente tipos/tamanhos de arquivo permitidos são aceitos; nome e logo de B não exibem marcas fixas de A |
| Q05 | UI/QA: validar legibilidade e responsividade | Q04 e temas claro/escuro | Texto normal com contraste mínimo de 4,5:1 e controles essenciais/foco distinguíveis em cada tema; paleta escolhida não altera significado de erro/sucesso; sem botões cortados, sobreposição ou rolagem horizontal geral nas larguras da matriz; editor e modelos de documentos continuam utilizáveis no tablet |
| Q06 | Documentos/QA: preservar documentos e aplicar a marca correta | Marca em PDFs/modelos e versionamento de configuração | Novos PDFs usam nome/logo/rodapé da clínica ativa; documentos assinados anteriormente mantêm bytes, hash e payload canônico após troca de marca; cópia de modelo de catálogo não modifica outras clínicas; não há substituição global de textos clínicos/identidades já assinadas |
| Q07 | Migração/QA: migrar a ISIS para a primeira clínica sem perda | Coordenador de importação e chaves por clínica | Cofre legado permanece byte a byte; IDs, vínculos, versões e contagens conferidos na leitura de retorno; interrupção/repetição não duplica nada; conta/clínica já preenchida não é mesclada silenciosamente; falha mantém caminho de retomada; fotos locais continuam no aparelho original |
| Q08 | Segurança/QA: recuperação e troca de senha/chave | Provisionamento administrativo e recuperação definidos | Código de recuperação incorreto falha; redefinir Auth sozinho não abre conteúdo; recuperação preserva identidade Auth e todos os registros; falha antes/depois da atualização Auth mantém retomada; teste sem SMTP cobre o fluxo real da única profissional; expansão para equipes exige teste adicional de concessão/revogação de chave |
| Q09 | PWA/QA: marca, domínios e modo offline | Decisão de roteamento/origem e manifesto/ícones | URL de A nunca carrega marca/dados de B; manifesto, nome de instalação e ícones corretos em instalação nova; escopo do service worker não intercepta outra clínica; cache anterior não sobrescreve marca nova; API clínica não entra no cache estático; teste físico documenta comportamento de ícone já instalado, sem prometer atualização imediata |
| Q10 | DevOps: parametrizar publicação e integrar regressões | Contrato de configuração pública e scripts de marca/tenant | Artefato/configuração possui identificação de versão; execução valida domínio e clínica de destino, sem segredos administrativos no bundle; CI inclui testes account/tenant/branding e dependências fixadas reproduzíveis; o mesmo código atende às marcas sem forks de código por cliente |
| Q11 | DevOps/QA: ensaiar reversão e recuperação operacional | Schema aditivo e contratos de versão | Reverter frontend/marca não apaga banco nem restaura snapshot antigo sobre escrita recente; compatibilidade da versão anterior demonstrada ou acesso de escrita bloqueado com instrução segura; backup restaurado em ambiente isolado e contagens/hashes conferidos; plano de retorno identifica versão de frontend, schema e configuração |
| Q12 | Coordenador/QA: piloto e liberação | Q01–Q11 concluídos para o escopo liberado | Duas clínicas fictícias passam na matriz; depois validação no iPad da ISIS com backup confirmado e decisão explícita de importar; profissional aprova modelos e usabilidade; HTTPS e integridade do artefato passam após propagação; publicação registrada com commit, pipeline, URL e limitações |

Todas as tarefas começam pendentes. Tasks de equipe multiusuário, billing e envio de e-mails são futuras se não fizerem parte da primeira entrega. A ausência de SMTP não impede um piloto com contas provisionadas administrativamente, mas não dispensa testar recuperação real.

## Pontos que impedem uma liberação segura

- Alterar somente nome/logo na interface não comprova isolamento por clínica. Q02 e Q03 são obrigatórias para habilitar uma segunda clínica no mesmo serviço.
- Acesso público à marca deve limitar-se à identidade visual deliberadamente publicada. Não publicar dados profissionais privados, contatos pessoais, prontuários, permissões ou chaves para pintar a tela de login.
- Mudar de domínio cria uma origem de navegador diferente. Não presumir que o IndexedDB, o cofre antigo ou as fotos locais estarão disponíveis na nova origem. A migração deve partir da origem antiga ou usar transferência explicitamente verificada; manter o endereço atual da ISIS durante o piloto evita tratar uma troca de endereço como simples alteração visual.
- Fotos locais não aparecem automaticamente em outro aparelho. A interface precisa explicar disponibilidade local sem imagem quebrada e sem induzir exclusão dos registros.
- O levantamento de branding identificou uso de `compressPhoto` que converte PNG em JPEG. Q04 precisa testar canal alfa de logos transparentes: manter transparência e contornos nos temas claro/escuro, sem retângulo opaco adicionado pela conversão. Não reutilizar automaticamente o processamento de fotografias clínicas para logotipos.
- Não recomendar reinstalar a PWA nem trocar sua origem para atualizar ícone/marca antes de comprovar preservação dos arquivos locais, incluindo fotos que não estão no Supabase. A primeira opção do piloto é preservar a origem atual da ISIS; qualquer transferência exige conferir arquivos, integridade e recuperação antes da mudança.
- A reversão de arquivos estáticos não desfaz uma migração de banco. Nenhum rollback pode excluir o novo banco/cache ou sobrescrever registros recentes automaticamente.
- Marcas antigas em documentos assinados representam o documento emitido à época. Não reescrever arquivos históricos para padronizar o novo tema.
- O iPad físico continua sendo uma etapa própria; sucesso em WebKit automatizado não comprova todos os comportamentos de instalação/suspensão/ícone no aparelho.

## Gate de publicação

1. Contrato de clínica/marca aprovado internamente e propriedade de arquivos coordenada entre agentes.
2. Build, formatação, testes existentes relevantes e novas suítes passam sem regressões materiais; resultados anexados à versão candidata.
3. Testes remotos de isolamento e importação fictícia passam no ambiente de homologação, sem acessar pacientes reais.
4. Marca anterior, cofre antigo, recuperação e backup externo possuem caminho de preservação/retorno verificado. Download iniciado não conta como backup confirmado.
5. Artefato aprovado publicado com acesso autenticado ao provedor, sem exposição de credenciais; conferir HTTPS, marca, API e hashes após propagação.
6. Registrar resultados e limitações em `IMPLEMENTATION_STATUS.md` e `TESTING.md` pela coordenação. Só declarar white label ativo para o escopo efetivamente validado.

## Sequência e propriedade sugeridas

Q01 pode começar junto com arquitetura e tema. Q02/Q03/Q07/Q08 seguem os contratos de tenant e criptografia. Q04–Q06 seguem os componentes visuais. Q09 depende da decisão de domínio/origem. Q10 pode preparar CI em paralelo, mas publicação aguarda Q11/Q12. O coordenador integra mudanças em CI/deploy/status para evitar disputa com outros agentes; o subagente de QA deve manter testes white label em arquivos novos até combinar alterações em suítes compartilhadas.
