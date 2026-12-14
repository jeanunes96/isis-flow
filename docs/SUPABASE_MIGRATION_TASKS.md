# Migração para contas — atualizado em 10/12/2026

## Estado atual: candidata local 0.7.0

Produção permanece na **0.6.0**. A versão **0.7.0 é candidata**, ainda não publicada. Nenhum dado clínico real foi importado. SQL 001/002 aplicado no Supabase em 10/12, com sete tabelas verificadas na interface com RLS ativo. POSTs anônimos às RPCs `clinic_context` e `clinic_snapshot` retornaram HTTP 401; falta validar acesso autorizado e isolamento entre duas contas reais. E-mail da clínica fornecido; senha e vínculo administrativo da profissional permanecem pendentes.

Cadastro público continua habilitado (`disable_signup=false`), aguardando aprovação específica da ação de bloqueio na interface. O [PR #1](https://github.com/jeanunes96/isis-flow/pull/1) está em rascunho: primeira CI falhou em dependência vulnerável e whitespace; versão 10.0.16 de `Microsoft.Extensions.Validation` e oito finais de arquivo corrigidos. Auditoria NuGet real e 143 testes .NET passaram localmente; nova CI pendente. Não confundir essas evidências com provisionamento/login real da profissional, migração dos pacientes ou homologação física no iPad.

### Implementado e testado localmente em 10/12

- Entrada por conta integrada ao aplicativo, com criação administrativa prevista, confirmação do código criptográfico, bloqueio, troca de senha e recuperação assistida. O acesso ao cofre legado permanece disponível durante a transição e não é apagado.
- Protocolo v2 liga a chave clínica à clínica e o envelope de senha ao proprietário. SQL 002 exige vínculo ativo e imutável; piloto com um proprietário por clínica. SQL 001/002 validado em PGlite e posteriormente aplicado no Supabase, conforme estado remoto acima.
- `account-repository.js` integrado por `account-bridge.js` às operações clínicas. Cache por projeto/usuário/clínica, transações locais atômicas, fila criptografada e identificadores idempotentes. Resposta perdida não duplica a operação. Snapshot remoto é autenticado e validado antes de substituir a cópia local.
- Acesso offline após uma entrada online neste aparelho: chave aberta somente em memória, envelopes e dados criptografados no IndexedDB. Índice local usa hash do e-mail e identificadores opacos; não persiste e-mail, senha nem token. Para sincronizar após entrada offline, é preciso autenticar novamente com conexão.
- Importação com prévia, confirmação de backup externo, staging, conferência de retorno e promoção. IDs, versões e fonte são preservados. Preparação e envio divididos por quantidade/tamanho; retomar a mesma importação não duplica registros. Conta já preenchida não é mesclada silenciosamente.
- Fotos, imagens de mapas e anexos clínicos ficam em arquivos locais criptografados com referências de integridade. Arquivos ausentes em outro aparelho mostram orientação na galeria/evolução, nos mapas e nos anexos. Cópias de mapas que dependem de fotografia ausente são bloqueadas; anexos ausentes não podem ser substituídos silenciosamente por arquivos novos, também com guarda no repositório. PDFs/payloads assinados são preservados byte a byte.
- Backup de conta **v2** inclui registros, arquivos locais e fila, com manifesto AES-GCM autenticando todo o pacote. Pacotes alterados e formato preliminar v1 são recusados. Restaurar fotos não substitui registros remotos; recuperar pendências exige ausência de fila local, revisão remota correspondente e replay validado. Se o servidor avançou, o arquivo é preservado e a restauração é recusada.
- Ferramenta administrativa local `scripts/account-admin.mjs` preparada para provisionamento/reset respeitando a credencial derivada. Nenhuma credencial administrativa está incluída no aplicativo; execução real pendente.

### Evidências locais atuais

- `account-repository-browser-tests.mjs`: passou em Chromium/WebKit com IndexedDB e criptografia reais, RPC simulado. Cobre fila offline, retomada, resposta perdida, separação de clínicas/arquivos, importação, backup/restauração após perda do banco local, adulteração de exclusões/metadados e preservação do cache frente a ciphertext remoto inválido.
- `account-ui-smoke.mjs`: passou em Chromium/WebKit com Auth/RPC simulados, exercitando a entrada normal, código de recuperação, importação com fonte preservada, recuperação e nova entrada offline.
- `account-crypto-tests.mjs`, `account-auth-tests.mjs`, `account-session-tests.mjs` e SQL PGlite cobrem protocolos, limites, isolamento, interrupção de troca de senha e recuperação. As respostas simuladas não comprovam configuração real do serviço.
- Regressões de infraestrutura, atualização, atendimento e interface passaram em Chromium/WebKit, incluindo cofre legado, restauração, dados persistidos e reabertura offline. A revisão de proteção está em `ACCOUNT_SECURITY_REVIEW.md`; resultados consolidados em `TESTING.md`.

### Pendências de ativação remota

1. Completar a verificação autenticada das políticas/RPCs no Supabase: SQL já aplicado, RLS ativo e recusa anônima confirmados.
2. Após a aprovação específica pendente, desabilitar cadastro público no servidor e provisionar senha/vínculo da profissional, usando o e-mail já fornecido e credencial derivada. Nenhum SMTP é requisito deste piloto.
3. Testar API real com duas contas fictícias, acesso anônimo, troca de identificadores, concorrência, recuperação e tentativas de acesso cruzado; não usar prontuários reais para testes.
4. Publicar somente após gates e HTTPS aprovados; conferir login/importação fictícia no endereço final.
5. Validar fisicamente o iPad e iniciar a importação real no aparelho que contém o cofre, depois de conferir o backup externo. Só declarar migração real após leitura de retorno e conferência dos dados/fotos pela profissional.

As tarefas globais T02–T10 abaixo permanecem abertas enquanto os critérios remotos e de piloto não forem cumpridos. Isso não significa ausência da implementação local descrita acima.

## Histórico de levantamento — 08/12/2026

## Decisão do usuário

Login e senha substituem o cofre como entrada do sistema. A senha antiga serve somente para importar os dados existentes. Cada conta possui seus próprios registros e acessa os mesmos dados em outros aparelhos. Fotografias permanecem no iPad. O cofre legado não será apagado pela migração.

Projeto: hvfvetprmcteajibwgxq, São Paulo, Free. Produção atual: versão 0.6.0. Nenhuma migração clínica foi executada.

Decisão confirmada pelo usuário em 08/12/2026: opção 1, criptografia de ponta a ponta com código de recuperação separado. Naquela etapa, o SQL foi validado em PostgreSQL local (PGlite 0.6.3), sem aplicação ao Supabase, e a entrada ainda usava somente o cofre. A integração local posterior está registrada acima. Não declarar login, isolamento remoto ou migração publicados com base somente nos módulos locais.

Implementação parcial de T02–T08: módulos independentes de criptografia, autenticação, sessão, separação de arquivos e cache por conta. Chave aleatória AES-GCM, PBKDF2, credencial de autenticação derivada separadamente e recuperação por código aleatório. A troca de senha mantém os dois envelopes durante a atualização do Auth, permitindo retomada após interrupção. O cache possui transação local para registros/fila/arquivos e rejeita revisões desatualizadas. Ainda falta integrá-los ao repositório e à interface clínica, implementar o coordenador de importação/sincronização e validar o fluxo completo. Não houve importação real.

O projeto remoto foi consultado somente para obter sua chave publicável existente e conferir autenticação. Cadastro por e-mail está habilitado e confirmação de e-mail permanece exigida. SMTP personalizado está desabilitado. O serviço padrão do Supabase é restrito a destinatários da equipe e não é destinado à produção. Pergunta enviada ao usuário sobre domínio/provedor; nenhuma senha ou chave secreta solicitada. Fonte: https://supabase.com/docs/guides/auth/auth-smtp.

## Evidências históricas — 08 e 09/12

### Ajuste de escopo em 09/12/2026

Usuário confirmou uma única profissional e dispensou provedor de e-mail. SMTP deixa de ser requisito desta entrega. Conta provisionada pelo administrador, usando o e-mail existente como identificador; sem cadastro público nem recuperação automática por e-mail. A configuração local bloqueia chamadas de cadastro e envio de códigos. O cadastro público também deve ser desabilitado no Supabase antes de publicar: o bloqueio apenas no cliente não basta. Configurações remotas ainda não foram alteradas.

Recuperação: administrador restabelece o acesso à mesma identidade Auth (não excluir/recriar usuário); em seguida, a profissional informa seu código de recuperação para abrir a chave clínica e definir a nova senha. O código sozinho não autentica no Supabase. O provisionamento/reset precisa respeitar a credencial derivada por `authenticationCredential`, sem enviar a senha bruta de criptografia ao servidor. Implementar ferramenta local apropriada e validar esse fluxo antes da publicação; não inserir senha bruta diretamente como senha definitiva no painel. Nenhuma chave administrativa deve entrar no aplicativo.

- `node scripts/account-crypto-tests.mjs`: passou; contexto por conta/registro/versão, IVs novos, adulteração recusada, troca e recuperação de senha.
- `node scripts/account-auth-tests.mjs`: passou; nenhuma senha bruta enviada, destino restrito, sessão em memória, resposta tardia após bloqueio recusada, renovação compartilhada e troca indevida de usuário rejeitada. Transporte simulado, sem cadastro remoto.
- `node scripts/account-session-tests.mjs`: passou; confirmação do código antes de criar a chave remota, falha antes/depois da atualização do Auth, recuperação preservando registros. Auth/RPC simulados.
- `node scripts/account-database-tests.mjs`: passou em PGlite; duas contas, acesso anônimo, RLS, rollback de lote, idempotência, conflitos, imutabilidade, CAS de chave, preparação de importação invisível até promoção, repetição sem duplicação e versões preservadas. Não substitui teste da API Supabase real.
- `node scripts/account-files-tests.mjs`: passou; fotos/mapas e anexos separados, original não modificado, referências e integridade verificadas, payload assinado preservado.
- `node scripts/account-browser-tests.mjs`: passou em Chromium e WebKit; cofre legado idêntico byte a byte após leitura correta/incorreta/repetida, permanecendo bloqueado; criptografia/recuperação; cache segregado, concorrência entre conexões, fila persistente e substituição recusada com pendências.

PGlite de teste: pacote oficial `@electric-sql/pglite` 0.6.3, instalado somente em `.tools/pglite/package`, integridade SHA-512 verificada (`iTCYXXUbH81ZxLZ2A79/pOSpVfPlP2lzxmWSCKTfvI6C6MoXuouHPl/PJwSPbvdq9YzJX+Vqp0SmsmykrUAYOQ==`). Não é dependência do aplicativo. A instalação reproduzível/CI desses testes ainda precisa ser integrada.

Documentação oficial consultada: https://supabase.com/docs/guides/auth/passwords e https://supabase.com/docs/guides/database/postgres/row-level-security.

## Tarefas e critérios de conclusão global

- [x] T01 — Identificar armazenamento legado, vínculos e arquivos embutidos. IndexedDB contém 24 coleções criptografadas. Fotos e imagens de mapas estão nos próprios registros; anexos e PDFs precisam de tratamento explícito. Documento assinado contém payload canônico e hash que não podem ser recalculados ou alterados na importação.
- [ ] T02 — Autenticação: provisionamento administrativo de uma conta, cadastro público desabilitado no servidor, login, logout, recuperação assistida sem SMTP e troca de senha. Sessões e chaves segregadas por conta; nenhuma senha em armazenamento persistente. Recuperação exige restabelecer Auth e apresentar o código criptográfico, preservando o mesmo UID.
- [ ] T03 — Banco: tabelas com proprietário definido por auth.uid(), RLS e RPC transacional. Testar duas contas e acesso anônimo por API, incluindo tentativas de trocar owner_id. Sem service_role no aplicativo.
- [ ] T04 — Criptografia por conta: chave aleatória independente da senha antiga, envolvida por chave derivada da senha da conta. Senha antiga nunca enviada ao Supabase. Troca de senha deve preservar a chave; recuperação exige mecanismo de recuperação testado, sem promessa de recuperar dados apenas por redefinir login.
- [ ] T05 — Repositório: substituir LocalVault nas operações da clínica por repositório por conta, com cache local criptografado separado do cofre legado. Preservar transações clínicas/estoque/financeiro e controle de concorrência.
- [ ] T06 — Imagens locais: separar bytes de fotos, mapas e anexos com imagens dos metadados sincronizados. Vínculos incluem conta, registro e integridade. Outro aparelho mostra arquivo disponível apenas no aparelho de origem. Nunca remover campos de um documento assinado de forma a invalidar sua assinatura.
- [ ] T07 — Importação: login, senha antiga, leitura consistente, validação de vínculos, prévia de contagem/tamanho e backup externo. Copiar para área de preparação na conta, preservar IDs e versões, conferir leitura de retorno, promover atomicamente. Mesmo identificador de importação não pode duplicar registros. Não misturar silenciosamente uma conta já preenchida.
- [ ] T08 — Sincronização: revisões do servidor, fila local persistente e idempotente, operações atômicas, conflitos apresentados sem sobrescrita silenciosa. Não depender do relógio do aparelho para resolver conflitos. Confirmar logout com pendências e impedir que a conta seguinte visualize o cache anterior.
- [ ] T09 — Testes: cofre antigo preservado byte a byte; importação interrompida/repetida; rede ausente; limites de tamanho; duas contas; dois aparelhos; concorrência; documento assinado; fotos ausentes em outro dispositivo; restauração e recuperação de chave.
- [ ] T10 — Publicação: testes completos, HTTPS, login e importação fictícia em produção, atualização que preserva o cofre, e importação real iniciada no iPad que contém os registros. Só declarar dados migrados após a conferência da leitura de retorno.

## Proteção de dados

O conteúdo clínico permanece criptografado antes do envio; RLS é uma segunda camada. A chave clínica da conta não é a senha do cofre antigo. A recuperação da senha de login e a recuperação da chave clínica são operações distintas e precisam estar concluídas antes da adoção.

Os dados locais atuais não estão no repositório nem no servidor Pages. Uma alteração de código não migra o cofre de um iPad à distância. O assistente de importação precisa executar naquele aparelho, após autenticação e desbloqueio voluntário do cofre.

## Ordem de implantação

Preparar e testar T02–T04 sem trocar a entrada atual. Integrar T05–T08 em ambiente de teste. Executar T09. Publicar T10 somente quando todos os fluxos estiverem utilizáveis. Manter backup independente e cofre legado preservado; nenhuma limpeza automática faz parte desta entrega.
