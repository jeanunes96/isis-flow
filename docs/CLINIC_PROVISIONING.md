# Provisionamento por clínica

Implementação local em 10/12/2026. Aplicar SQL001 e depois SQL002. Nenhuma migração de paciente ocorre ao aplicar SQL: apenas estrutura e permissões. SQL002 mantém tabelas e ciphertext anteriores. Cofres de protocolo1 exigem migração explícita; não são relidos como protocolo2.

O piloto tem um proprietário por clínica. `clinic_context()` resolve o vínculo ativo pelo UID autenticado; nenhuma RPC aceita um clinic_id arbitrário. Identidade do vínculo não pode ser alterada/excluída; suspenda com active=false. Dados continuam fisicamente indexados pelo proprietário, cuja associação imutável identifica a clínica. Equipes/múltiplos proprietários não estão habilitados.

## Criar acesso sem SMTP

Desabilitar cadastro público no painel Auth antes de publicar. O script local `scripts/account-admin.mjs` usa a chave administrativa somente no processo, pelo ambiente `SUPABASE_SERVICE_ROLE_KEY`; nunca salvar no código, logs, histórico de comandos ou artefato de produção. Senhas são solicitadas sem eco e transformadas na credencial de autenticação separada da chave clínica.

```text
node scripts/account-admin.mjs create --email EMAIL --clinic UUID
node scripts/account-admin.mjs create --email EMAIL --clinic UUID --execute
```

A primeira linha valida o plano sem rede. A segunda requer terminal interativo. O administrador deve entregar o acesso por canal privado. O código de recuperação é criado pela profissional no aplicativo, não pelo administrador. A identidade pública inicial da ISIS é `8e668fc1-0679-4a3a-b516-73faf61e9d16`.

Falhas entre criação Auth e vínculo não apagam a conta automaticamente. Conferir Users e clinic_memberships no painel antes de repetir; finalizar vínculo ao mesmo UID, sem recriar usuário. O script verifica vínculo antes da criação e leitura de retorno depois.

## Recuperação

### Alternativa sem chave administrativa no computador

O ajudante local `scripts/serve-account-setup.mjs --email EMAIL` abre somente um servidor em `127.0.0.1`, com porta temporária e duração de 30 minutos. Não faz chamadas ao Supabase, não recebe senhas por HTTP e não cria usuários. Não pertence ao aplicativo publicado.

1. A profissional abre o endereço local e informa a senha desejada duas vezes. A derivação ocorre no navegador com o mesmo `authenticationCredential` usado pelo aplicativo.
2. Toca em **Preparar credencial** e depois **Copiar credencial para o Supabase**. O valor derivado não aparece na página; os campos de senha são limpos. A credencial copiada também é secreta.
3. A própria profissional cola o valor em **Password** de **Create User** no painel Supabase, mantendo o e-mail escolhido e confirmação administrativa. Não enviar senha ou credencial pelo chat. O assistente não deve ler a área de transferência.
4. Depois da criação, limpar a área de transferência pelo botão, fechar a página e encerrar o servidor com Ctrl+C. O administrador vincula o UID criado à clínica; somente então a conta poderá abrir o aplicativo.
5. No aplicativo, usar a senha original escolhida, não a credencial derivada. Guardar e confirmar o código de recuperação exibido no primeiro acesso.

O servidor recusa POST, Host diferente, requisições cross-site e rotas desconhecidas. CSP bloqueia rede de aplicação, formulários externos, frames, workers e recursos externos; respostas usam no-store. O único módulo servido é o código criptográfico existente. Não usa cookies, localStorage, IndexedDB, arquivos de senha nem logs de entradas. A área de transferência pertence ao sistema: limpar depois do uso e evitar colar o segredo em outro destino.

`account-setup-tests.mjs` verifica política HTTP, derivação, confirmação e ausência de persistência/transmissão de senha em Chromium/WebKit com valores fictícios. As chamadas Clipboard API são simuladas nos testes para não alterar a área de transferência real do computador.

### Redefinição com ferramenta administrativa

```text
node scripts/account-admin.mjs reset --email EMAIL --user UID --execute
```

Exige email correspondente ao UID já existente. Redefine somente a credencial Auth e mantém o UID. A profissional entra com acesso redefinido e informa o código de recuperação para reabrir a chave clínica. Sem esse código e sem senha antiga válida não há promessa de recuperação dos dados. Nenhum suporte recebe a chave clínica automaticamente.

## Offline

A sessão da conta bloqueia após 60 minutos sem interação. Em um recarregamento normal da mesma aba, o service worker pode entregar a sessão anterior uma única vez e mantém o prazo de inatividade original. Ele conserva a chave não exportável e os tokens somente em memória por até 20 segundos durante a transição. O identificador aleatório da transição fica no armazenamento da aba. Se o navegador encerrar o processo ou não conseguir transferir a sessão, o aplicativo apresenta o formulário de acesso.

`session.openOffline(password, snapshot)` aceita snapshot previamente salvo no aparelho com owner, clinic, vault, key e revision. A chave permanece somente em memória; não persiste token Auth. Alteração de senha exige conexão. Suspensão de acesso no servidor impede novas operações online; não revoga instantaneamente cópias offline já existentes. Não apresentar cache local como confirmação de autorização atual do servidor.
