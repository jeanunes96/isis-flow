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

```text
node scripts/account-admin.mjs reset --email EMAIL --user UID --execute
```

Exige email correspondente ao UID já existente. Redefine somente a credencial Auth e mantém o UID. A profissional entra com acesso redefinido e informa o código de recuperação para reabrir a chave clínica. Sem esse código e sem senha antiga válida não há promessa de recuperação dos dados. Nenhum suporte recebe a chave clínica automaticamente.

## Offline

`session.openOffline(password, snapshot)` aceita snapshot previamente salvo no aparelho com owner, clinic, vault, key e revision. A chave permanece somente em memória; não persiste token Auth. Alteração de senha exige conexão. Suspensão de acesso no servidor impede novas operações online; não revoga instantaneamente cópias offline já existentes. Não apresentar cache local como confirmação de autorização atual do servidor.
