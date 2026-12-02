# Publicação da PWA

Produção: https://isis-flow.pages.dev/
Repositório privado: https://github.com/jeanunes96/isis-flow
Versão publicada: 0.5.0 (01/12/2026).
Execução validada: https://github.com/jeanunes96/isis-flow/actions/runs/46785399963 (tentativa 2).
Commit publicado: 1c23005462f1fe4af03117e3334845875564321d

A entrega atual passou por 78 testes .NET, 19 verificações de backup, auditorias e matriz Chromium/WebKit. Documentos, formatação, importação PDF/Word, anamnese e assinatura foram verificados também na URL pública com dados fictícios. HTTPS confirmou integridade de 75 arquivos offline. Os relatos da primeira publicação abaixo são históricos.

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
