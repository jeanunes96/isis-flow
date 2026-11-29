# Backup diário privado

Implementação solicitada pelo usuário em 29/11/2026, com autorização para cópias criptografadas na Cloudflare. Esta é uma exceção às restrições originais de hospedagem exclusivamente estática e ausência de uploads. Atendimento e dados de trabalho continuam locais; não há banco clínico remoto.

## Ativar e recuperar

1. Guarde o arquivo privado de recuperação fora do iPad, em um gerenciador de senhas ou outro local seguro. Ele não integra o repositório.
2. Abra **Backup e segurança**, informe o código de recuperação e toque em **Ativar backup diário**. Confira a confirmação e a data da cópia.
3. O aplicativo tenta uma cópia por dia civil de São Paulo, ao desbloquear e a cada minuto enquanto aberto. Sem internet, fica pendente e tenta novamente. Uma PWA fechada no iPad não garante execução em segundo plano. **Fazer backup agora** permite uma cópia após um atendimento importante.
4. Para recuperar, use **Restaurar da Cloudflare**, disponível também no primeiro acesso em um aparelho sem cofre. Informe o código, escolha a data e digite a senha do cofre daquela cópia.
5. Confira a prévia de registros. Digite **RESTAURAR** para substituir os dados locais. Havendo um cofre aberto, o aplicativo envia uma cópia dele antes da substituição; se esse envio falhar, não restaura.
6. Desbloqueie com a senha correspondente ao backup recuperado. A senha não é recuperável pela Cloudflare.

O arquivo `.isisbackup` manual continua disponível para exportação/importação independente do serviço. Não descarte sua última cópia externa antes de validar a recuperação.

## Proteções e limites

- Bucket R2 privado `isis-flow-private-backups`, sem domínio público ou r2.dev habilitado pela aplicação.
- Endpoint same-origin `/api/backup`, protegido por código aleatório de 256 bits. Somente o SHA-256 do código é publicado na configuração. Senha e chave de descriptografia nunca são enviadas.
- O código salvo no iPad fica criptografado dentro do cofre. Não há código ou senha em localStorage, logs, workflow ou artefatos públicos.
- AES-GCM no dispositivo; SHA-256 verificado pelo R2 na gravação e pelo cliente ao baixar. Restauração valida autenticação criptográfica, schema e relações clínicas antes da troca atômica.
- Últimas 30 cópias, independentemente da idade. Cópias antigas são removidas somente após uma nova gravação confirmada. Não há endpoint de exclusão.
- Limite online de 90 MB por cópia; exportação manual até 128 MB. Fotos e PDFs contam para esse limite. Falhas não são apresentadas como sucesso.
- O código autoriza leitura e envio das cópias; guarde-o como uma senha. Para trocar, gere outro código criptograficamente aleatório e publique seu hash, depois reconfigure o iPad. Trocar somente a senha do cofre não revoga o código online.
- O R2 pode exigir ativação e configuração de cobrança na conta, e o consumo pode ultrapassar franquias. Não há promessa de gratuidade ilimitada.

## Publicação

O workflow utiliza os secrets Cloudflare existentes. O token precisa de Pages Edit e Workers R2 Storage Edit na conta correta. O script consulta/cria o bucket e publica a função com binding privado. Se o token não autorizar R2, o deploy interrompe antes de alterar a aplicação em produção.

Código fonte e testes não equivalem à ativação do serviço. Consulte o resultado do deploy antes de afirmar que os backups estão disponíveis.
