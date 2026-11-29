# Publicação da PWA e backup privado

Produção: https://isis-flow.pages.dev/
Repositório privado: https://github.com/jeanunes96/isis-flow
Execução validada: https://github.com/jeanunes96/isis-flow/actions/runs/46318445991
Commit publicado: 589836abbd9a7f401da5b6d6c49524934baced74

O GitHub Actions executa a validação completa antes de publicar. A execução de 29/11/2026 aprovou 72 testes .NET, auditorias, validação de backup e matriz Chromium/WebKit, incluindo tutoriais, offline, restauração, atualizações e fluxos clínicos. O projeto isis-flow foi criado automaticamente pelo Wrangler 4.169.1 em modo Direct Upload. A etapa HTTPS verificou página inicial, manifesto e Service Worker.

## Atualizações

Um push na branch main ou uma execução manual de Deploy static PWA chama o workflow reutilizável ci.yml. Somente após sucesso, o job deploy baixa o mesmo artefato testado e publica os arquivos estáticos.

O script scripts/deploy-pages.mjs consulta o projeto; se ausente, executa pages project create isis-flow --production-branch main. Rejeita projetos existentes com integração Git ou branch de produção diferente. Publica com pages deploy e obtém a origem de produção retornada pela Cloudflare.

A pipeline usa somente CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID fornecidos por GitHub Actions Secrets. Não exige credenciais locais nem as imprime. Não exige variáveis adicionais. O token precisa permitir Pages Edit e Workers R2 Storage Edit na conta correta, com R2 ativado. Nenhum secret foi incluído nos arquivos publicados.

A PWA permanece local/offline. A exceção autorizada para backup adiciona uma Pages Function autenticada e um bucket R2 privado para arquivos criptografados. Não há banco clínico remoto nem sincronização entre aparelhos. Consulte DAILY_BACKUP.md.

## Origem e custos

Use sempre https://isis-flow.pages.dev/ no iPad. Trocar a origem cria outro espaço de armazenamento e requer backup/restauração para transportar os dados. Depois de preparar o cache, o computador e a internet não são necessários para uso diário.

O uso local não exige serviços pagos. O backup R2 depende da ativação na conta e das franquias; consumo excedente pode gerar cobrança. Plano gratuito e franquias do GitHub Actions/Cloudflare dependem das condições da conta. Nenhum serviço pago foi contratado. Domínio personalizado é opcional.

Referência: [Direct Upload com CI](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/).

## Situação da ativação do backup

A tentativa 46320764663 aprovou toda a validação e falhou no acesso R2 com HTTP 403 antes de publicar. A versão anterior permanece em produção. Não considerar o backup online ativado até uma publicação e verificação bem-sucedidas.
