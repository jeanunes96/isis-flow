# White label — marca, temas e documentos

Planejamento de 09/12/2026. Responsável: subagente `white_label_branding`. Após autorização, implementou editor local, validações, prévia e testes de componentes; integração de telas/tema/PDF realizada pela equipe. Este documento mantém o roteiro visual completo; status por tarefa em `WHITE_LABEL_TASKS.md`. Sem publicação nesta entrega.

## Base existente que será reaproveitada

- `src/IsisFlow.UI/Components/BrandingEditor.razor`: upload PNG/JPEG até 2 MB, remoção de logo e seleção de cor principal, dentro do formulário de configurações.
- `src/IsisFlow.UI/Services/Branding.cs`: valida hexadecimal e contraste mínimo de 4,5:1 contra texto branco. Ampliar para pares de cores e estados; não substituir por validação apenas visual.
- `src/IsisFlow.UI/Services/ClinicState.cs`: nome, profissional, `accent` e `logo` no perfil local criptografado. O perfil é inferido pela primeira linha de Settings com profissional: precisa passar a ser explícito por clínica.
- `src/IsisFlow.Web/wwwroot/app.js`: `applyBrand` altera apenas `--rose`; preferência `isis-theme` é global à origem e não considera clínica. `compressPhoto` converte inclusive PNG em JPEG, inadequado para preservar transparência de logos.
- `src/IsisFlow.Web/wwwroot/app.css`, `documents.css` e `workspace.css`: há tokens existentes, mas também cores fixas; `--rose` mistura diferentes funções de interface. Cor inline pode sobrepor a escolha do modo escuro.
- `ClinicApp.razor`, `index.html`, `manifest.webmanifest` e `pdf.js`: textos fixos ISIS Flow, ISIS VITALITÉ, Carla e CI em entrada, carregamento, navegação, boas-vindas, rodapé, PWA e PDFs. O PDF usa nome e cor fixos e ainda não aplica o logo do perfil.
- `service-worker.published.js`: cache de arquivos por versão do aplicativo e fallback de navegação para um único index. A resolução de marca por endereço não pode reutilizar inadvertidamente o HTML de outra clínica.

## Decisões de escopo propostas

Uma base de código e uma configuração de marca versionada por clínica. Primeiro piloto: uma profissional por clínica; manter ISIS VITALITÉ como identidade padrão do cofre legado. Marca não substitui autorização: resolver endereço ou mudar um identificador no navegador nunca concede acesso a dados.

Separar configuração visual pública, necessária antes do login, de informações privadas. Lista pública permitida: nome de exibição, nome curto do aplicativo, logos aprovados para publicação, tokens visuais, versão e identificação pública do endereço. Não publicar CPF, contatos privados, nome de pacientes ou conteúdo clínico. O usuário deve saber que o logo e a marca usados na tela pública serão públicos. A arquitetura define onde esse manifesto é publicado e quem pode alterá-lo.

Tema da clínica define paletas; preferência pessoal define claro/escuro/sistema. Nunca persistir senha ou conteúdo clínico no armazenamento simples de preferências. Não oferecer CSS, HTML ou JavaScript arbitrário no painel de personalização.

## Tasks distribuídas para esta frente

| ID | Task e responsável na execução | Dependências | Critério de aceite |
| --- | --- | --- | --- |
| BR-01 | Contrato `ClinicBrand` versionado: nomes, logo claro/escuro, logo para documentos, preset, tokens, modo padrão e versão. Responsável: marca + arquitetura. | Identidade da clínica e política de leitura/escrita definidas na frente de arquitetura. | Perfil legado converte sem perda; configuração inválida não substitui a última válida; clínica nova recebe tema padrão neutro e a ISIS preserva a marca atual. O contrato distingue marca pública de configurações privadas. |
| BR-02 | Ampliar tokens semânticos e temas claro/escuro. Responsável: design/UI. | BR-01. | Tokens para fundo, superfície, texto, texto secundário, borda, ação, texto da ação, seleção, foco e estados. Presets rosé, azul, verde e neutro. Validação de contraste em ambos os modos; mensagens de erro/sucesso não dependem só de cor. Inventário de cores fixas revisado nos 18 módulos. |
| BR-03 | Evoluir BrandingEditor para “Marca e aparência”, com rascunho e prévia ao vivo. Responsável: UI. | BR-01, BR-02. | Prévia de login, menu, cartão e botões; selecionar preset, nome e cores; salvar explicitamente; cancelar restaura exatamente a marca anterior; restaurar padrão exige confirmação. Erro de persistência mantém rascunho e não anuncia sucesso. Salvar/reabrir/recarregar conserva escolhas. |
| BR-04 | Pipeline seguro de logos e variantes. Responsável: UI + infraestrutura. | BR-01. | Conferir bytes/formato, dimensão e limite de pixels além de MIME/tamanho; reencodar localmente removendo metadados; manter transparência PNG; tamanho máximo de arquivo e dimensões documentados; prévia de ajuste sem distorção. SVG, URLs remotas e conteúdo ativo recusados no piloto. Remoção não apaga arquivos referenciados por documentos finalizados. |
| BR-05 | Aplicar marca em todas as superfícies e remover identidade pessoal fixa. Responsável: UI. | BR-01–BR-04, resolvedor de clínica. | Nome de aplicativo, nome da clínica, logo, iniciais e saudação vêm do contexto correto. Carga inicial/login usam manifesto público ou fallback neutro, nunca a marca da conta anterior. Troca de clínica e logout limpam a marca anterior antes de carregar a próxima. Textos internos de diagnóstico e IDs técnicos não precisam ser renomeados. |
| BR-06 | Personalizar PDFs, impressão, orçamentos e novos documentos assinados. Responsável: documentos. | BR-01, BR-04, contrato de snapshot de documento. | Nome/logo/cabeçalho/rodapé e cor de impressão configuráveis por clínica. Tema escuro não gera PDF com fundo escuro. Logo preserva proporção, texto longo pagina corretamente. Documentos novos incluem referência/snapshot da marca usada; PDFs assinados antigos, payload canônico, hashes e assinaturas ficam byte a byte intactos. |
| BR-07 | Tornar catálogo de modelos neutro e cópias particulares por clínica. Responsável: documentos. | Clínica/membros da arquitetura, BR-06. | Modelos usam variáveis de clínica/profissional; copiar modelo padrão cria rascunho da clínica, sem alterar biblioteca compartilhada. Alterações de uma clínica não afetam a outra. Revisar também afirmações antigas de armazenamento exclusivamente local em templates de privacidade, coerentes com a migração aprovada. Revisão profissional continua obrigatória. |
| BR-08 | Publicação da marca, cache e experiência offline. Responsável: infraestrutura/PWA. | BR-01, BR-05, resolvedor de origem/endereço e sincronização. | Manifesto de marca validado e versionado; cache separado por identidade/endereço e versão; atualização atômica mantém última marca válida se rede falhar. Testar clínica A/B online e offline sem vazamento visual. Distinguir “salvo no aparelho”, “aguardando sincronização” e “publicado” quando aplicável. Nunca colocar respostas autenticadas ou dados clínicos em cache público. |
| BR-09 | Nome e ícone da PWA por clínica. Responsável: PWA/publicação. | BR-04, BR-08 e definição de endereços. | Gerar PNG 192/512, máscara com área segura e apple-touch-icon; configurar name/short_name, título Apple, theme/background colors e identidade estável de instalação. URLs de ícones têm versão. Testar instalação nova e atualização no iPad físico; ícone já instalado não é declarado atualizado com base apenas no DOM/manifest. |
| BR-10 | Homologação visual e tour. Responsável: QA/UI. | BR-02–BR-09. | Chromium/WebKit, tablet retrato/paisagem e celular; duas clínicas fictícias com marcas distintas; fluxo salvar/cancelar/recarregar/offline/logout, logo transparente/inválido/grande, nomes longos, contraste, PDF multipágina e documento histórico. Tour ensina Marca e aparência e explica alcance da mudança no app instalado. Revisão física no iPad registrada separadamente. |

## Ordem e paralelismo

1. Arquitetura define `clinicId`, permissões, configuração pública e armazenamento de marca. BR-01 fecha o contrato com essa frente.
2. BR-02 e BR-04 podem executar em paralelo em arquivos distintos.
3. BR-03 e BR-05 consomem o contrato e tokens. Coordenar propriedade de ClinicApp/BrandingEditor antes dos edits.
4. BR-06/BR-07 (documentos) e BR-08/BR-09 (PWA) podem executar em paralelo depois do contrato; `index.html` e service worker têm um único responsável.
5. BR-10 e revisão de integração são condições de publicação, não tarefa posterior à publicação.

## Cuidados de instalação e fotos locais

O ícone dentro da interface muda ao salvar a marca; o ícone na tela inicial é mantido pelo sistema operacional. Não prometer atualização instantânea ou garantida de ícone/nome já instalados. Registrar resultado por versão real de iPadOS. Se houver necessidade de adicionar novamente um atalho, orientar somente após conferir preservação dos dados; não usar remoção do aplicativo ou limpeza de dados do Safari como solução automática.

Domínio/subdomínio diferente é uma origem diferente. O IndexedDB do endereço atual e as fotos locais não passam a estar acessíveis no novo endereço só porque o login é o mesmo. A mudança do endereço da ISIS deve ser uma migração própria com exportação/importação verificada, incluindo arquivos locais, mantendo acesso ao endereço anterior até a conferência. A alteração cosmética inicial não deve exigir mudança da origem de produção.

## Limites da entrega e evidências

Este levantamento não comprova isolamento entre clínicas, atualização de ícone instalado ou personalização publicada. São critérios futuros. Não mudar o manifesto, os hashes offline nem documentos assinados nesta etapa de planejamento.

Fonte oficial consultada para configuração Apple: [Safari Web Content Guide — Configuring Web Applications](https://developer.apple.com/library/archive/documentation/AppleApplications/Reference/SafariWebContent/ConfiguringWebApplications/ConfiguringWebApplications.html). O guia documenta os vínculos de ícone PNG e título usados na adição à tela inicial; é documentação arquivada e não fundamenta promessa sobre atualização automática em versões atuais do iPadOS. Essa atualização depende de homologação física.
