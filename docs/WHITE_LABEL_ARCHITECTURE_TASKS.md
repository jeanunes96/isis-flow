# White label — arquitetura e migração por clínica

Planejamento em 09/12/2026. Responsável desta análise: subagente `white_label_architecture`. Após autorização, implementou contratos Domain de clínica/vínculo/marca versionada e testes. Os itens abaixo continuam como roteiro de arquitetura; não representam integração Supabase concluída. Estado consolidado em WHITE_LABEL_TASKS.md. Nenhuma configuração remota ou publicação realizada.

## Ponto de partida verificado

- A produção documentada continua na versão 0.6.0, com cofre local. Os módulos Supabase ainda não integram o fluxo normal.
- O SQL local usa `owner_id = auth.uid()` como proprietário e chave dos cofres. Não existe uma entidade de clínica independente do usuário.
- `account-crypto.js` inclui o usuário no contexto criptográfico e nos envelopes; `account-session.js` abre uma chave por conta. Isso precisa de uma evolução explícita de protocolo, não de renomear um campo.
- `account-cache.js` cria bancos locais por projeto/usuário. Clínica, versão da chave e fila de operações também precisarão compor a segregação.
- `account-config.js` fixa projeto e retorno da autenticação. Provisionamento manual e recuperação assistida sem SMTP foram escolhidos em 09/12. Não tornar cadastro público parte obrigatória do white label.
- `Branding.cs` valida uma cor de destaque. Logo/cores do perfil atual não equivalem a uma configuração de marca pública antes do login.
- Fotos, mapas com fotos e anexos permanecem no aparelho; `account-files.js` separa esses campos. Payloads e PDFs assinados não podem ser regenerados silenciosamente após mudança de marca.

## Decisões de arquitetura propostas

Manter um código de produto e configurações por clínica. Primeiro piloto: uma profissional proprietária por clínica. Criar a relação de membros desde o início, mas liberar equipes e compartilhamento de chaves somente numa entrega própria. Não introduzir cobrança automática ou contratação de domínio nesta fase.

Separar três tipos de informação:

| Informação | Escopo | Acesso proposto |
| --- | --- | --- |
| Marca de entrada: nome de exibição, logo pública, paleta, ícone e versão | Clínica | Leitura pública restrita ao perfil publicado; alteração por responsável autorizado |
| Configurações internas, dados profissionais privados, templates particulares e dados clínicos | Clínica | Autenticação, vínculo ativo, políticas no banco e conteúdo criptografado no aparelho |
| Senha, chaves abertas e código de recuperação | Usuário/clínica | Somente memória durante uso; não registrar nem publicar |

Publicar a marca é uma ação explícita. Não extrair automaticamente endereço privado, assinatura, logotipo do cofre ou outros campos do perfil para uma tabela pública. Resolver clínica pela rota/endereço identifica a marca, mas não concede autorização. Uma sessão válida sem vínculo continua sem acesso.

Modelo mínimo proposto: `clinics`, `clinic_memberships`, `clinic_branding_public`, `clinic_vaults`, `clinic_key_envelopes`, registros/importações/transações com `clinic_id`. Envelope individual se vincula ao usuário; o conteúdo pertence à clínica. O administrador da plataforma gerencia cadastro e marca, sem receber automaticamente chaves clínicas.

## Tasks de arquitetura

| ID | Task e escopo | Dependências | Critérios de aceite |
| --- | --- | --- | --- |
| ARQ-01 | Definir contratos versionados de clínica, marca pública, configuração privada, membro e permissões; registrar a exceção aprovada às restrições originais de clínica única | Nenhuma | Contratos usados por banco, cliente e editor; campos públicos enumerados; padrão ISIS preservado; nenhuma informação clínica no contrato público |
| ARQ-02 | Criar entidade de clínica e associação de proprietário; converter o SQL ainda local para particionar por clínica | ARQ-01 | Uma pessoa pode ter vínculo sem se tornar proprietária dos registros; chaves/índices/foreign keys incluem `clinic_id`; migrações aditivas, sem apagar dados |
| ARQ-03 | Adaptar RLS e todas as RPCs para validar `auth.uid()` e vínculo ativo na clínica solicitada, no servidor | ARQ-02 | Duas clínicas fictícias não leem, alteram, importam nem confirmam operações uma da outra; parâmetro `clinic_id` adulterado falha; anônimo só lê marca publicada; papel administrativo não é concedido pelo próprio cliente |
| ARQ-04 | Criar resolução de marca publicada por identificador estável/rota; separar rascunho e versão publicada da marca | ARQ-01, ARQ-03 | Antes do login é exibida apenas marca autorizada para aquela rota; marca inválida usa fallback neutro/ISIS definido; trocas são atômicas e possuem versão para cache; consultas não retornam lista de membros |
| ARQ-05 | Evoluir criptografia para chave aleatória por clínica e envelope por usuário; registrar versão de chave e contexto de clínica em AAD | ARQ-01, ARQ-02 | Transplantar envelope entre clínica, registro, coleção ou versão falha; trocar senha altera apenas envelope individual; recuperação exige acesso restabelecido e código; migração v1→v2 mantém legibilidade e não modifica conteúdo assinado |
| ARQ-06 | Segregar cache, arquivos locais, importações e fila por clínica e usuário; limpar estado ao trocar clínica/sair | ARQ-03, ARQ-05 | Troca de clínica em duas abas não reutiliza registros/chaves/fila; bloqueio remove dados abertos; confirmação de outra clínica é recusada; acesso offline tem política explícita e verificável |
| ARQ-07 | Adaptar sincronização e importação para revisão/CAS/idempotência por clínica e autorização em cada RPC | ARQ-03, ARQ-05, ARQ-06 | Conflitos de estoque/financeiro não são sobrescritos; lote é atômico; repetição não duplica; conta/clínica não vazia não recebe mistura silenciosa; revogação é verificada em novas chamadas |
| ARQ-08 | Provisionar clínicas e conta inicial por procedimento administrativo controlado, sem SMTP obrigatório | ARQ-02, ARQ-03, ARQ-05 | Cadastro público desabilitado no servidor; segredo administrativo ausente do aplicativo; criação de usuário usa credencial derivada compatível com a criptografia atual; redefinição mantém UID e não substitui chave clínica |
| ARQ-09 | Migrar ISIS VITALITÉ para a primeira clínica com prévia, backup e conferência de retorno | ARQ-04 a ARQ-08, integração visual | Cofre legado fica idêntico byte a byte; IDs, vínculos, versões, valores e conteúdo canônico preservados; etapas retomáveis; sucesso só após verificação remota e local; nenhuma limpeza automática |
| ARQ-10 | Integrar domínio/endereço, autenticação e instalação PWA com configuração de implantação, sem duplicar código | ARQ-04, validação de hospedagem/PWA | Origem/retorno autorizados e HTTPS verificados; não escolher clínica só por parâmetro confiado; instalação/offline da clínica A não mostra marca ou dados da B; troca de origem exige plano de transferência |
| ARQ-11 | Definir entrega posterior de equipes: perfis, concessão criptográfica, revogação e rotação | ARQ-03, ARQ-05, piloto estável | Proprietária concede acesso sem compartilhar senha; servidor e chaves limitam acesso; permissões de recepção/prontuário coerentes; testes não prometem revogar cópias já obtidas |

## Migração segura da primeira clínica

1. Consolidar o contrato por clínica antes de publicar a migração por conta atualmente incompleta. Conferir novamente se o SQL remoto continua vazio antes de escolher migração inicial ou incremental.
2. Criar a clínica ISIS VITALITÉ, vincular a identidade Auth já provisionada ou a provisionar e manter a marca atual como padrão.
3. No iPad de origem, pedir a senha do cofre apenas para leitura local e preparar backup criptografado. A confirmação de arquivo salvo permanece explícita.
4. Separar arquivos locais dos registros a sincronizar; verificar seus hashes, espaço disponível e vínculo com a clínica. Não apagar os bytes do cofre antigo.
5. Criptografar sob a nova chave da clínica. Preservar os bytes dos campos canônicos, assinaturas e PDFs existentes; apenas o envelope externo pode mudar.
6. Enviar lotes para preparação isolada. Recarregar e comparar contagens, IDs, versões e integridade antes de promover atomicamente.
7. Confirmar uso normal e leitura em outro aparelho com dados fictícios antes de importar dados reais. Fotos ausentes em outro aparelho precisam de indicação clara.
8. Manter cofre e backup anteriores até confirmação operacional da profissional. Voltar ao aplicativo anterior não pode perder novas operações: rollback exige exportar/conservar a fila e os registros novos.

## Dependências entre frentes

O editor de marca pode avançar com contratos e dados fictícios após ARQ-01, enquanto ARQ-02/03/05 avançam. Sua persistência definitiva depende de ARQ-04 e ARQ-06. Documentos novos consomem a marca publicada; documentos assinados preservam o snapshot histórico. QA deve preparar os cenários de isolamento antes de ARQ-03, mas somente marcar aprovação após executá-los na integração real.

Arquivos de infraestrutura previstos: `account-crypto.js`, `account-session.js`, `account-cache.js`, `account-auth.js`, `account-config.js`, `account-files.js` e migrações SQL. Reservar esses arquivos a uma frente por vez; a frente visual não deve alterar o protocolo nem a configuração de conta durante essa execução. Integração no `ClinicApp` deve ficar com o coordenador, após os contratos estarem estáveis.

## Riscos que precisam orientar os critérios de aceite

- **Mudança de origem:** IndexedDB pertence à origem. Mover a ISIS para outro domínio não transporta o cofre/fotos automaticamente. Manter a origem existente na primeira migração ou oferecer transferência explícita com backup verificado.
- **Logo antes do login:** precisa de fonte pública distinta dos dados criptografados. Restringir formato/tamanho e não aceitar scripts, CSS livre ou URLs arbitrárias como configuração de marca.
- **PWA:** instalar clínicas diferentes numa mesma origem pode gerar identidade/cache ambíguos. A estratégia de manifest, escopo e origem precisa ser validada fisicamente no iPad antes de prometer ícones independentes ou atualização instantânea do ícone instalado.
- **Criptografia compartilhada:** RLS por perfil não garante confidencialidade entre usuários que possuem a mesma chave e receberam o mesmo conteúdo. Se recepção não deve ler prontuários, a distribuição de chaves/conteúdo precisa acompanhar essa regra; equipes ficam fora do piloto até isso estar resolvido.
- **Revogação offline:** não é possível recolher uma cópia já baixada ou uma chave já conhecida. Definir validade da autorização offline, rotação para novos dados e comportamento ao reconectar, sem promessas de apagamento remoto absoluto.
- **Administração versus prontuário:** não incluir função de suporte que revele chaves ou abra registros clínicos por conveniência. Acesso administrativo ao banco continua sendo sensível mesmo com payload criptografado.
- **Compatibilidade do formato:** mudar `owner_id` para `clinic_id` sem migração criptográfica fará AAD divergir e impedirá leitura. Versionar explicitamente o protocolo e testar conversão/retomada.
- **Arquivos locais:** limites do separador de anexos, tamanho máximo do envelope e capacidade do iPad precisam ser harmonizados; um anexo permitido não pode falhar silenciosamente ao ser recriptografado.
- **Custos:** uma plataforma com várias clínicas não deve ser apresentada como gratuita indefinidamente. Não habilitar planos pagos automaticamente; medir limites antes de abrir o piloto comercial.

## Estado final desta análise

Tasks definidas; implementação e validação pendentes. Nenhum teste foi executado nesta tarefa de planejamento. As evidências anteriores documentadas não validam ainda uma arquitetura multi-clínica.
