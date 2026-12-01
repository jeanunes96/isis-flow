# Publicação da PWA

Produção: https://isis-flow.pages.dev/
Repositório privado: https://github.com/jeanunes96/isis-flow
Versão publicada: 0.4.0 (30/11/2026).
Execução validada: https://github.com/jeanunes96/isis-flow/actions/runs/46558607078
Commit publicado: e48626bda5982b8126e620b28fce2df617df219c

A entrega atual passou por 75 testes .NET, 18 verificações de backup, auditorias e matriz Chromium/WebKit. Documentos, importação PDF/Word, anamnese e assinatura foram verificados também na URL pública com dados fictícios. HTTPS confirmou integridade de 73 arquivos offline. Os relatos da primeira publicação abaixo são históricos.

O GitHub Actions executa a validação completa antes de publicar. A execução de 29/11/2026 aprovou 72 testes .NET, auditorias, validação de backup e matriz Chromium/WebKit, incluindo tutoriais, offline, restauração, atualizações e fluxos clínicos. O projeto isis-flow foi criado automaticamente pelo Wrangler 4.169.1 em modo Direct Upload. A etapa HTTPS verificou página inicial, manifesto e Service Worker.

## Atualizações

Um push na branch main ou uma execução manual de Deploy static PWA chama o workflow reutilizável ci.yml. Somente após sucesso, o job deploy baixa o mesmo artefato testado e publica os arquivos estáticos.

O script scripts/deploy-pages.mjs consulta o projeto; se ausente, executa pages project create isis-flow --production-branch main. Rejeita projetos existentes com integração Git ou branch de produção diferente. Publica com pages deploy e obtém a origem de produção retornada pela Cloudflare.

A pipeline usa somente CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID fornecidos por GitHub Actions Secrets. Não exige credenciais locais nem as imprime. Não exige variáveis adicionais. O token precisa permitir Pages Edit. Nenhum secret foi incluído nos arquivos publicados.

A publicação contém arquivos estáticos. A cópia criptografada pode ser salva no iCloud Drive pelo app Arquivos. Consulte DAILY_BACKUP.md.

## Origem e custos

Use sempre https://isis-flow.pages.dev/ no iPad. Trocar a origem cria outro espaço de armazenamento e requer backup/restauração para transportar os dados. Depois de preparar o cache, o computador e a internet não são necessários para uso diário.

O uso local não exige serviços pagos. Plano gratuito e franquias do GitHub Actions/Cloudflare dependem das condições da conta. Nenhum serviço pago foi contratado. Domínio personalizado é opcional.

Referência: [Direct Upload com CI](https://developers.cloudflare.com/pages/how-to/use-direct-upload-with-continuous-integration/).
