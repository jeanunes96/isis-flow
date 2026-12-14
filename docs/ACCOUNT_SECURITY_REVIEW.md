# Revisão de isolamento e recuperação — 10/12/2026

Escopo: SQL 002, sessão/autenticação, repositório, bridge, cache e restauração. Revisão de código com testes locais; não substitui validação da API Supabase real, que ainda não foi executada nesta rodada.

## Achados corrigidos

- **P1 — Exclusão injetada em backup:** a versão inicial autenticava cada envelope, mas não os metadados das operações de exclusão. Era possível modificar fila, revisão e lista de registros para construir uma exclusão coerente sem criar ciphertext novo. O formato de conta agora é versão 2: manifesto AES-GCM vincula o digest de todo o cabeçalho e conteúdo, incluindo fila, exclusões, metadados e arquivos. Pacotes versão 1 são recusados (não publicados). Testes adulteram exclusão, revisão, data e arquivos e confirmam recusa antes de alterar o armazenamento.
- **P1 — Snapshot remoto corrompido substituía a cópia boa:** a sincronização agora autentica/descriptografa os registros, verifica identidade e relações antes de substituir o cache. Teste confirma que ciphertext remoto inválido mantém o registro local legível.
- **P2 — Pré-login perdia a tela do código:** limpeza interna de login usa bloqueio silencioso; bloqueio explícito/inatividade emite o evento de limpeza. Verificação de geração impede reativação após resposta tardia. O timeout inclui configuração pendente.
- **P1 — Edição em outro aparelho podia substituir vínculos de anexos ausentes:** a interface agora informa arquivos locais indisponíveis e bloqueia alteração de anexos até restauração. O repositório também rejeita troca do conteúdo ou referências nessa situação, permitindo alterações de outros campos sem perder os vínculos. Mapas cuja geometria depende de uma fotografia ausente não podem ser copiados sobre uma ilustração diferente.

## Controles conferidos

- SQL resolve clínica por associação autenticada, com uma clínica/proprietário no piloto. Identidades da associação são imutáveis; suspensão impede RPCs e leitura RLS. Chaves e conteúdo não são disponibilizados para usuários de outra clínica.
- Cache separado por projeto, usuário e clínica. O índice de acesso offline guarda hash do e-mail e identificadores opacos; não guarda senha, token ou chave aberta.
- Fila local persistente, transações atômicas, revisão do servidor e identificador idempotente. Resposta perdida não duplica a operação.
- Importação compara leitura de retorno, preserva versões, arquivos e fonte. Preparação e envio são divididos por quantidade e tamanho. O cofre legado não é modificado.
- Restauração de fotos não substitui registros remotos. Pendências de um backup só são recuperadas quando não há fila local e a revisão remota corresponde à base do backup; replay e resultado são conferidos. Se o servidor avançou, o arquivo é preservado e a restauração é recusada em vez de mesclar silenciosamente.
- Backups incluem arquivos locais criptografados. A confirmação manual registra apenas que a usuária informou ter salvo; não afirma gravação automática no iCloud.

## Evidências e limites

`account-repository-browser-tests.mjs` passou em Chromium e WebKit com IndexedDB e criptografia reais, RPC simulado. Inclui rede ausente, reabertura offline, resposta perdida, retomada idempotente, isolamento do cache, imagens locais, importação, adulteração de backup, recuperação de fotos/fila após perda do banco local e recusa quando a revisão remota avança.

Acesso offline previamente preparado não pode ser revogado instantaneamente por suspensão remota enquanto o aparelho está sem rede. A sincronização exige autenticação válida novamente. Conflitos entre alterações válidas de aparelhos diferentes são preservados e recusados, sem resolução automática por relógio. Testes remotos, publicação e homologação física do iPad continuam sendo etapas distintas.
