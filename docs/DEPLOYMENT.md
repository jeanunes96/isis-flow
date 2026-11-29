# Publicação estática

Produção pretendida no Cloudflare Pages gratuito, com repositório GitHub privado. Apenas arquivos de `src/IsisFlow.Web/bin/Release/net10.0/publish/wwwroot` são publicados. Sem Workers, API, banco remoto ou processamento de pacientes no servidor.

## Estado

Publicação ainda não executada. O conector GitHub identifica o usuário `jeanunes96`, mas não retornou repositórios acessíveis na consulta inicial. A configuração externa será feita depois da validação local e mediante acesso autenticado às contas necessárias.

## Preparação

1. Criar repositório privado e enviar código revisado.
2. Configurar ambiente GitHub `production`.
3. Criar projeto Pages Direct Upload `isis-flow` ou nome disponível.
4. Configurar secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` e variável `CLOUDFLARE_PROJECT_NAME`.
5. O token deve permitir editar Pages somente na conta selecionada.
6. Configurar variável `PRODUCTION_URL` com endereço HTTPS estável.
7. Executar CI e workflow de deployment, validar manifesto, service worker e versão na URL real.

O diretório publicado deve excluir dados, backups e credenciais. Não mudar origem sem exportar e restaurar backup, pois IndexedDB pertence à origem.

## Custo

A arquitetura não exige serviços pagos. Permanência no plano gratuito depende dos limites vigentes da conta e de uso. Domínio personalizado é opcional. Não foi contratado serviço.

Documentação consultada em 29/11/2026 para [Direct Upload com CI](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/) e [limites do Pages](https://developers.cloudflare.com/pages/platform/limits/).

## Criação da conta

Em 29/11/2026, o usuário informou que ainda precisa criar a conta Cloudflare. Cadastro, verificação de e-mail e escolha de senha são etapas pessoais. Nenhuma publicação foi realizada. Depois do cadastro, criar Pages para arquivos estáticos e verificar a URL HTTPS antes da instalação no iPad.
