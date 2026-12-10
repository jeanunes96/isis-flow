# White label — plano de entregas e divisão de trabalho

Solicitado em 09/12/2026. Atualização em 10/12: a candidata 0.7.0 integra marca pública, temas/logos, manifesto e ícones por instalação, protocolo criptográfico por clínica, vínculo imutável, cache/fila segregados, login e importação não destrutiva. Testes locais de conta, recuperação, marca e isolamento passaram. As seções de 09/12 abaixo preservam o histórico da primeira entrega.

Atualização remota em 10/12: SQL 001/002 aplicado, sete tabelas verificadas com RLS ativo e POSTs anônimos a `clinic_context`/`clinic_snapshot` recusados com HTTP 401. E-mail da clínica fornecido; senha e vínculo administrativo ainda pendentes. Cadastro público permanece habilitado (`disable_signup=false`), aguardando aprovação específica para bloquear na interface. Isolamento entre duas contas pela API real ainda precisa ser comprovado.

O [PR #1](https://github.com/jeanunes96/isis-flow/pull/1) está em rascunho. Primeira CI falhou em dependência vulnerável e whitespace; correções de `Microsoft.Extensions.Validation` 10.0.16 e oito finais de arquivo concluídas, com auditoria NuGet local aprovada. Nova CI pendente. Os 143 testes .NET passaram localmente. Produção continua 0.6.0; não houve nova publicação. A migração clínica deve ocorrer voluntariamente no aparelho de origem. Validação física no iPad ainda não realizada. Evidências atuais em ACTION_PLAN_2026_12.md, IMPLEMENTATION_STATUS.md e ACCOUNT_SECURITY_REVIEW.md.

## Resultado esperado

Uma base de código, com nome, logo, paleta e configurações próprias por clínica. ISIS VITALITÉ é a primeira clínica e conserva dados e aparência atuais. O piloto admite uma profissional por clínica; o modelo prevê vínculos de usuários sem exigir compartilhar senhas. Fotos permanecem no aparelho de origem conforme decisão anterior.

## Responsáveis e arquivos exclusivos nesta rodada

| Responsável | Escopo | Documento de análise |
| --- | --- | --- |
| Subagente `white_label_architecture` | Clínicas, usuários, isolamento, chaves e migração | `WHITE_LABEL_ARCHITECTURE_TASKS.md` |
| Subagente `white_label_branding` | Marca, temas, editor, documentos e PWA | `WHITE_LABEL_BRANDING_TASKS.md` |
| Subagente `white_label_quality` | Testes, operação, implantação e reversão | `WHITE_LABEL_QUALITY_TASKS.md` |
| Agente principal | Consolidação, dependências e futura integração | Este documento |

Propriedade confirmada para a primeira implementação: arquitetura cuida dos contratos Domain e seus testes; marca cuida de Branding/BrandingEditor e testes de componentes; qualidade cuida de PDFs e regressão de marca; agente principal integra ClinicApp, ClinicState, app.js, tema, ajuda, CI e documentação. Nenhuma conta remota ou produção foi modificada.

## Lista de tarefas

| ID | Tarefa | Responsável | Depende de | Critério de conclusão |
| --- | --- | --- | --- | --- |
| WL-01 | Inventariar marca fixa e recursos existentes | Marca | — | Mapear telas, mensagens, PDFs, manifest, ícones e estilos; identificar o que já suporta logo/cor |
| WL-02 | Definir clínica e vínculo de usuário | Arquitetura | — | Separar identidade Auth da clínica; prever papéis e manter piloto com uma profissional |
| WL-03 | Definir configuração de marca versionada | Arquitetura + Marca | WL-01, WL-02 | Contrato único para nome, logos, paleta e tema, com padrões compatíveis com ISIS |
| WL-04 | Separar marca pública e configurações privadas | Arquitetura | WL-03 | Login obtém apenas identidade visual publicável; nenhum dado clínico, senha ou chave é público |
| WL-05 | Adaptar RLS e RPCs ao vínculo com clínica | Arquitetura | WL-02 | Servidor verifica associação; adulterar clinic_id ou payload não permite ler/escrever em outra clínica |
| WL-06 | Projetar criptografia por clínica e recuperação | Arquitetura | WL-02 | Definir distribuição de chaves, autenticação separada, revogação e recuperação; suporte administrativo não recebe chave clínica automaticamente |
| WL-07 | Segregar cache, fila e arquivos locais por clínica | Arquitetura | WL-05, WL-06 | Bloqueio/troca de sessão elimina conteúdo em memória; pendências não são enviadas para outra clínica |
| WL-08 | Converter cores fixas em variáveis de tema | Marca | WL-03 | Navegação, botões, formulários, diálogos e documentos usam paleta consistente em claro/escuro |
| WL-09 | Criar temas iniciais e regras de contraste | Marca | WL-08 | Rosé ISIS, azul, verde e neutro; validar pares de texto/fundo, foco, estados ativos e erros |
| WL-10 | Ampliar editor “Marca e aparência” | Marca | WL-03, WL-09 | Nome, logo e cores com prévia; salvar persiste, cancelar desfaz, restaurar padrão exige confirmação |
| WL-11 | Validar e preparar logos | Marca | WL-10 | PNG/JPEG validados pelo conteúdo, limites de tamanho/dimensões, proporção e transparência preservadas; não usar a conversão de fotos para JPEG em logos transparentes |
| WL-12 | Aplicar identidade às telas | Marca | WL-04, WL-10 | Login, navegação, títulos e ajuda mostram a clínica correta; nenhuma marca anterior aparece após troca |
| WL-13 | Aplicar marca a PDFs e modelos | Marca | WL-10 | Novos orçamentos/documentos usam cabeçalho/rodapé da clínica; PDFs e payloads já assinados permanecem intactos |
| WL-14 | Configurar endereço e identidade instalável | Qualidade + Marca | WL-04, WL-12 | Estratégia por origem/domínio, manifest e ícones definidos; troca de origem exige transferência verificada do cofre/fotos, pois IndexedDB não acompanha o domínio; validar iPad |
| WL-15 | Preparar provisionamento administrativo | Arquitetura | WL-05, WL-06 | Criar clínica/conta sem cadastro público; nenhuma credencial administrativa no aplicativo; sem SMTP no piloto |
| WL-16 | Adaptar importação do cofre ISIS | Arquitetura | WL-05, WL-06, WL-07 | Prévia, cópia consistente, verificação de retorno e retomada; cofre original preservado; nenhuma mescla silenciosa |
| WL-17 | Criar matriz de testes com duas clínicas fictícias | Qualidade | WL-03 | Marcas, usuários e registros distintos; cenários diretos de API, cache, importação, documentos e troca de sessão |
| WL-18 | Validar aparência e acessibilidade | Qualidade | WL-08–WL-13 | Chromium/WebKit, celular/tablet/desktop, claro/escuro, teclado/toque, sem corte de controles ou contraste ilegível |
| WL-19 | Validar isolamento, concorrência e recuperação | Qualidade | WL-05–WL-07, WL-15, WL-16 | Acesso cruzado recusado, filas preservadas, operação atômica, código de recuperação testado e fotos locais |
| WL-20 | Validar PWA, atualização e reversão | Qualidade | WL-14, WL-18, WL-19 | Cache e marca corretos offline; atualização preserva cofre; reversão compatível com formato de dados documentada |
| WL-21 | Integrar ajuda e documentação operacional | Agente principal | WL-10–WL-16 | Tutorial mostra como personalizar, recuperar acesso e entender fotos locais; limitações explícitas |
| WL-22 | Executar piloto e publicar | Agente principal + Qualidade | WL-17–WL-21 | Suítes e HTTPS aprovados, artefato verificado, validação física no iPad e conferência da importação antes de uso real |

## Ordem das entregas

1. **Fundação e contratos:** WL-01–WL-07. Resolver clínica/usuário antes de concluir a migração por conta atualmente em andamento.
2. **Marca e aparência:** WL-08–WL-14. Começar após contrato WL-03; integração do login depende de WL-04.
3. **Provisionamento e dados atuais:** WL-15–WL-16. Reaproveitar os módulos locais existentes, ainda não publicados.
4. **Validação e piloto:** WL-17–WL-22. Planejamento de testes começa junto da fundação; execução final depende da integração.

## Limites do piloto

- Sem cobrança automática, marketplace, revenda em camadas ou integrações externas novas.
- Sem compartilhamento de senha entre profissionais; equipes ficam para etapa posterior, com desenho de chaves e permissões preparado.
- Sem prometer atualização imediata do ícone de um aplicativo já instalado no iPad; o comportamento deve ser verificado fisicamente.
- Preservar a origem atual da ISIS durante o piloto. Não recomendar remoção/reinstalação da PWA ou mudança de domínio antes de preservar e verificar os arquivos locais, inclusive fotos que não estarão no Supabase.
- Sem reescrever documentos finalizados para aplicar marca nova.
- Sem promessa de infraestrutura gratuita ilimitada; verificar limites dos serviços antes de ampliar o piloto.
- Temas/configurações são reaproveitados por todas as clínicas; evitar forks de código por cliente.

## Estado

Planejamento concluído: 22 tarefas principais com responsáveis, dependências e critérios de aceite. Os três subagentes concluíram os detalhamentos: arquitetura ARQ-01–ARQ-11, marca BR-01–BR-10 e qualidade Q01–Q12. Esses detalhamentos subdividem a lista principal; não são entregas adicionais independentes.

Achados incorporados: reutilizar editor/validação existentes; preservar transparência de PNG; separar marca pública do perfil criptografado; versionar o protocolo de chave por clínica; integrar testes account/tenant/branding à CI; preservar origem/cofre/fotos antes de trocar domínio. Produção permanece como registrada em IMPLEMENTATION_STATUS.md.

### Primeira implementação local — 09/12/2026

| Tarefas | Situação verificável |
| --- | --- |
| WL-01 | Inventário registrado nos detalhamentos de arquitetura e marca |
| WL-02–WL-03 | Contratos de clínica, vínculo/papel e marca versionada implementados e testados no Domain; ainda não conectados ao Supabase |
| WL-04 | DTO público com lista permitida e validação implementado; resolução de marca antes do login ainda pendente |
| WL-08–WL-09 | Temas rosé, azul, verde e neutro; modos claro, escuro e automático; variáveis semânticas e contraste de texto/ações testados. Auditoria visual integral ainda pendente |
| WL-10–WL-11 | Editor local com nome, prévia, cor, logo normal/escuro, salvar/cancelar, restauração confirmada; PNG/JPEG preparados localmente com limites e transparência |
| WL-12 | Nome, logo, título e textos da área desbloqueada integrados; bloqueio limpa marca privada. Login público e troca de clínica aguardam WL-04–WL-07 |
| WL-13 | Novos PDFs usam marca e logo; bytes de PDFs assinados existentes não são regravados. Hash e arquivo gerados usam a mesma serialização |
| WL-17–WL-18 | Testes locais de contratos, componentes, PDF e personalização Chromium/WebKit implementados; matriz entre duas contas reais ainda pendente |
| WL-21 | Ajuda de Configurações atualizada; documentação de provisionamento/recuperação depende das próximas entregas |
| WL-05–WL-07, WL-14–WL-16, WL-19–WL-20, WL-22 | Pendentes de implementação ou integração; não declarar concluídos com base nos testes locais de marca |

Validação: build/publish local, formatação e 124 testes .NET passaram (44 Domain, 3 Application, 77 componentes). Suítes específicas de marca passaram nos dois motores, incluindo persistência, descarte de rascunho, contraste, limites de logo e limpeza ao bloquear. Testes de PDF real e 19 verificações de backup passaram. Evidências adicionais em TESTING.md.

Próxima entrega: protocolo de chaves por clínica, RLS/RPCs, cache e fila segregados, provisionamento e importação não destrutiva. As configurações atuais continuam dentro do cofre criptografado; não publicar esse perfil como configuração pública. Fotos e cofre original permanecem locais. Sem alteração do ícone instalado, domínio, contas ou produção nesta entrega.
