# Backup e restauração

Dados ficam no iPad e podem ser perdidos se o armazenamento do navegador for apagado, o aparelho for perdido ou ocorrer falha. Solicitação de armazenamento persistente reduz alguns riscos e não substitui backup externo.

Exporte um arquivo .isisbackup ao terminar o expediente. Guarde no app Arquivos, unidade externa ou iCloud Drive por escolha explícita. O navegador inicia o download ou compartilhamento, e a profissional deve confirmar que o arquivo foi salvo fora do armazenamento interno do aplicativo.

O backup contém os dados criptografados e os parâmetros necessários à derivação da chave, com versão e manifesto de conteúdo. A senha correspondente é necessária para validar e restaurar. Ela não é recuperável por servidor. Guarde-a em local seguro separado do arquivo.

Antes da restauração, preserve um backup do estado atual. Confira a prévia, versão e contagens. A substituição exige confirmação e transação atômica. Arquivo inválido, incompatível ou senha incorreta devem ser recusados antes de alterar os dados existentes.

A restauração em outro iPad permite recuperação com o arquivo e a senha. Testar esse procedimento com dados fictícios faz parte da homologação. Nunca considere uma cópia interna no mesmo IndexedDB como proteção contra perda do aparelho.

## Recuperação dos arquivos offline

Se os registros continuam presentes, mas o acesso offline ficou pendente, conecte o iPad à internet, abra Backup e segurança e toque em Preparar acesso offline. Aguarde a confirmação. Esse comando reconstrói o cache dos arquivos do aplicativo com verificação de integridade e não substitui o cofre.

Se o armazenamento de dados também foi removido, prepare um cofre vazio e restaure o backup externo com a senha correspondente. Nunca limpe os dados do site como tentativa de corrigir o cache sem antes confirmar um backup externo recuperável.
