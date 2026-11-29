# Segurança e validação

## Modelo de ameaças

Ativos protegidos incluem prontuários, contatos, fotos, documentos assinados e informações financeiras. Riscos incluem acesso ao aparelho desbloqueado, perda de backup, senha esquecida, scripts maliciosos da mesma origem, atualização comprometida, dependências vulneráveis e arquivos importados adulterados.

## Criptografia implementada

O módulo `src/IsisFlow.Infrastructure/wwwroot/vault.js` usa Web Crypto para AES-GCM com chave de 256 bits e autenticação padrão de 128 bits. A chave é derivada da senha mestra com PBKDF2-HMAC-SHA-256, 600.000 iterações e salt aleatório de 32 bytes por cofre. A criação exige pelo menos 12 caracteres. Esse mínimo não garante que uma senha escolhida seja resistente a ataques.

Cada operação gera um IV aleatório independente de 12 bytes usando `crypto.getRandomValues`. O contexto autenticado de cada registro inclui identificador do cofre, coleção, identificador do registro e versão. Isso detecta adulteração do conteúdo e troca de envelopes entre registros. Fotografias e documentos armazenados dentro dos registros recebem a mesma proteção do restante do conteúdo.

A chave derivada é um `CryptoKey` não exportável mantido no módulo JavaScript. A senha, a chave em texto aberto e os dados clínicos não são gravados em LocalStorage. O IndexedDB contém os envelopes criptografados e metadados operacionais legíveis, como nomes das coleções, identificadores, versões, salt e verificador criptografado. A quantidade e o tamanho dos registros podem ser observados por alguém com acesso ao armazenamento.

Dexie 4.4.7 está incluído localmente em `wwwroot/vendor`, com licença preservada. O módulo configura a versão Dexie 0.1, correspondente à versão nativa 1 do IndexedDB, para preservar o schema inicial. As transações que aplicam comparações de versão e múltiplas gravações usam o banco nativo retornado por `backendDB()`.

## Bloqueio e concorrência

O bloqueio remove referências à chave ativa, limpa o cache de versões e invalida operações assíncronas da sessão anterior. O módulo emite `isis-vault-locked` para a interface remover seus dados. Também bloqueia em `pagehide` e após o prazo de inatividade configurado entre 1 e 60 minutos, com padrão de cinco minutos, verificado a cada dez segundos e ao mudar a visibilidade da página. O navegador pode suspender temporizadores em segundo plano.

Objetos descriptografados já entregues à interface exigem limpeza pela aplicação. JavaScript e .NET gerenciado não oferecem garantia de sobrescrita física imediata da memória. O bloqueio reduz a exposição visual e impede novas operações pelo cofre, mas não equivale a apagar instantaneamente toda cópia da memória do processo.

Tentativas de senha incorreta recebem atraso progressivo em memória, limitado a 30 segundos. Recarregar a página reinicia esse atraso. A resistência a ataques offline depende da senha e da derivação de chave.

Gravações relacionadas são atômicas e comparam a versão esperada de cada registro. `GetSnapshotAsync` lê as coleções solicitadas em uma única transação antes de descriptografar, preservando uma visão consistente dos dados e das versões. Regras sobre conjuntos completos, como duplicidade de CPF e conflito de agenda, usam registros de controle atualizados na mesma transação pela aplicação.

As coleções `ClinicalRecordRevisions`, `SignedDocuments` e `AuditEvents` rejeitam alteração ou exclusão de registros existentes na API genérica de persistência. A finalização e retificação dos demais registros clínicos continuam sujeitas às regras da aplicação. Essas restrições não impedem alguém com controle do navegador de apagar diretamente o banco.

## Backup e restauração

O formato `.isisbackup` versão 1 guarda um envelope AES-GCM com manifesto e todas as coleções. Os registros internos permanecem criptografados. A validação verifica autenticação, senha, verificador do cofre, versão suportada, contagens, identificadores únicos e descriptografia de todos os registros antes de iniciar a substituição.

A restauração exige a confirmação literal `RESTAURAR` e, quando existe um cofre local, que ele esteja desbloqueado. A substituição ocorre em uma única transação IndexedDB. Uma falha aborta a transação. O módulo compara o estado inicial para rejeitar alterações concorrentes durante a validação e gera um novo identificador de época para impedir que abas com sessões anteriores continuem usando versões obsoletas, inclusive ao restaurar um backup do mesmo cofre. Ao concluir, exige novo desbloqueio.

Antes da restauração, `backup-validation.js` verifica os registros que usam o formato `ClinicEntry`. Isso inclui tipos dos campos, datas válidas, números finitos, vínculos de paciente, procedimento, atendimento, prontuário, documento, orçamento, transação, produto e lote. Também confere a correspondência entre paciente e atendimento, referências dos consumos e linhas de orçamento. Modelos históricos podem ser recuperados da cópia preservada no documento assinado quando o modelo original já não existe.

Registros sem o dicionário `fields` são rejeitados. A única representação alternativa aceita é o registro interno `BackupMetadata/external-backup`, com identificador, campos de data e propriedades explicitamente verificados. A verificação não substitui todas as regras de negócio, como reconstituição de saldos financeiros históricos e validação clínica do conteúdo.

O limite atual de arquivo é 128 MB. A preparação de backups e a validação usam memória proporcional ao conteúdo, o que requer avaliação com volumes representativos no iPad.

O registro de backup externo só é atualizado quando a profissional confirma que salvou o arquivo. A aplicação não consegue verificar se o arquivo permanece disponível no destino escolhido.

Scripts executados na origem enquanto o cofre está desbloqueado podem acessar dados. A proteção exige publicação controlada, dependências fixadas, CSP, ausência de scripts externos e revisão da cadeia de fornecimento. Criptografia local não protege contra um sistema operacional comprometido.

O backup usa a mesma proteção criptográfica do cofre e exige sua senha. Não existe recuperação remota. A profissional deve manter arquivo externo e senha em locais seguros e testar restauração.

Não foi implementada uma chave independente de recuperação da senha mestra. Esquecer a senha pode tornar tanto o cofre quanto seus backups inacessíveis. Criptografia autenticada também não detecta sozinha a substituição de todo o armazenamento por uma cópia antiga legítima.

## Evidência de testes

As 14 verificações de infraestrutura passaram em Chromium e WebKit, incluindo senha incorreta, persistência, concorrência, rollback, backup adulterado, restauração em outro contexto, relações inválidas, históricos imutáveis e bloqueio automático. Dezessete testes adicionais validam estruturas de backup. Consulte TESTING.md e TestResults/browser/infrastructure-chromium.json e infrastructure-webkit.json. Auditorias NuGet e pnpm sem vulnerabilidades conhecidas reportadas; revisão independente ainda necessária.

## Aprovação antes do uso real

- [ ] Revisão independente de segurança e dependências.
- [x] Testes reais de criptografia, senha incorreta e arquivos adulterados.
- [ ] Teste de bloqueio limpando dados de tela e memória gerenciada.
- [x] Testes de concorrência e restauração atômica.
- [ ] Templates clínicos e termos revisados pela biomédica.
- [ ] Obrigações de guarda, consentimento e descarte validadas profissionalmente.
- [ ] Política de privacidade adaptada à clínica.
- [ ] Checklist físico do iPad concluído.

Assinatura desenhada registra um traço e evidências técnicas. O hash detecta mudança do conteúdo e não comprova sozinho identidade ou consentimento. O mecanismo precisa de validação jurídica e profissional. Este projeto não declara conformidade automática com LGPD.

