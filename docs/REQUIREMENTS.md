# ISIS Flow — Desenvolvimento completo de sistema de gestão clínica

## 1. Papel e objetivo

Atue como uma equipe de engenharia de software sênior, assumindo simultaneamente os papéis de:

- Software Architect.
- Senior .NET Developer.
- Frontend Developer.
- UX/UI Designer.
- QA Automation Engineer.
- DevOps Engineer.
- Application Security Engineer.
- Product Owner.

Sua responsabilidade é projetar, desenvolver, testar, documentar e publicar um sistema completo de gestão clínica chamado **ISIS Flow**, destinado à clínica de estética **ISIS VITALITÉ**, da biomédica esteta Carla Isis.

O sistema será utilizado exclusivamente por uma profissional, principalmente em um iPad.

Não entregue apenas planejamento, exemplos de código, protótipos ou sugestões. Implemente efetivamente todas as funcionalidades, execute os testes, corrija os problemas encontrados e configure a publicação.

## 2. Sistema de referência

Utilize como principal referência funcional e visual:

https://app.cliniciaflow.site

Antes de iniciar a implementação:

1. Acesse o sistema utilizando as ferramentas de navegação disponíveis.
2. Analise os módulos, menus, funcionalidades, fluxos de atendimento, componentes e organização visual.
3. Identifique as funcionalidades relevantes para uma clínica de estética.
4. Analise os fluxos de cadastro, agenda, atendimento, prontuário, documentos e financeiro.
5. Identifique funcionalidades que podem ser simplificadas ou melhoradas.
6. Documente o levantamento em `docs/REFERENCE_ANALYSIS.md`.
7. Crie uma matriz comparativa entre as funcionalidades identificadas e as funcionalidades que serão implementadas no ISIS Flow.

Caso o sistema exija autenticação, solicite apenas o acesso necessário para realizar a análise autorizada ou capturas de tela das funcionalidades internas.

Não tente contornar autenticação, explorar vulnerabilidades ou acessar dados de terceiros.

Caso não seja possível acessar o sistema, documente a limitação e prossiga com os requisitos definidos neste documento.

Não copie código-fonte proprietário, marcas, logotipos ou materiais protegidos. Utilize o sistema como referência de funcionalidades e experiência de utilização, produzindo uma implementação original.

## 3. Restrições obrigatórias

O projeto deverá respeitar as seguintes restrições:

- Não utilizar backend hospedado.
- Não utilizar banco de dados remoto.
- Não utilizar serviços pagos obrigatórios.
- Não exigir conta Apple Developer.
- Não exigir MacBook ou computador Apple.
- Não exigir publicação na App Store.
- Não exigir computador ligado durante a utilização.
- Não exigir conexão com a internet durante os atendimentos.
- Funcionar como Progressive Web App.
- Permitir instalação na tela inicial do iPad pelo Safari.
- Funcionar em orientação horizontal e vertical.
- Armazenar localmente todos os dados clínicos.
- Não transmitir informações de pacientes para serviços externos.
- Não utilizar telemetria, analytics ou rastreamento de usuários.
- Não utilizar recursos de CDN em runtime.
- Não depender de APIs externas para funcionalidades essenciais.
- Manter o custo recorrente de infraestrutura em zero dentro dos limites gratuitos dos provedores escolhidos.

A hospedagem deverá conter exclusivamente os arquivos estáticos da aplicação.

A aplicação deverá funcionar em modo avião após sua instalação e carregamento inicial completos.

## 4. Stack tecnológica

Utilize preferencialmente:

- .NET 10 LTS.
- C#.
- Blazor WebAssembly standalone.
- Progressive Web App.
- MudBlazor.
- HTML5.
- CSS.
- JavaScript Interop.
- IndexedDB.
- Dexie.js.
- Web Crypto API.
- Canvas API.
- SVG.
- jsPDF ou biblioteca equivalente compatível com WebAssembly.
- FluentValidation, caso compatível.
- xUnit.
- bUnit.
- Playwright.
- GitHub Actions.
- Cloudflare Pages.

Utilize versões estáveis e compatíveis das dependências.

Valide a compatibilidade com Safari e iPadOS antes de adicionar bibliotecas.

Não introduza dependências desnecessárias.

Não utilize Entity Framework Core no navegador sem comprovar sua compatibilidade. O armazenamento principal será IndexedDB, encapsulado por interfaces C# e JavaScript Interop.

## 5. Arquitetura

Utilize Clean Architecture simplificada, SOLID, separação de responsabilidades e injeção de dependência.

Estrutura sugerida:

```text
IsisFlow/
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── deploy.yml
├── src/
│   ├── IsisFlow.Domain/
│   ├── IsisFlow.Application/
│   ├── IsisFlow.Infrastructure/
│   ├── IsisFlow.UI/
│   └── IsisFlow.Web/
├── tests/
│   ├── IsisFlow.Domain.Tests/
│   ├── IsisFlow.Application.Tests/
│   ├── IsisFlow.Infrastructure.Tests/
│   ├── IsisFlow.Components.Tests/
│   └── IsisFlow.E2E.Tests/
├── docs/
│   ├── ARCHITECTURE.md
│   ├── REFERENCE_ANALYSIS.md
│   ├── REQUIREMENTS.md
│   ├── DATA_MODEL.md
│   ├── SECURITY.md
│   ├── BACKUP_RESTORE.md
│   ├── DEPLOYMENT.md
│   ├── IPAD_INSTALLATION.md
│   ├── TESTING.md
│   ├── USER_GUIDE.md
│   └── IMPLEMENTATION_STATUS.md
├── AGENTS.md
├── README.md
├── Directory.Build.props
├── Directory.Packages.props
├── .gitignore
└── IsisFlow.sln
```

Requisitos arquiteturais:

- Domain sem dependências de infraestrutura.
- Application responsável pelas regras de negócio.
- Infrastructure responsável pelo armazenamento, criptografia, backup e integrações locais.
- UI responsável pelos componentes reutilizáveis.
- Web responsável pelo bootstrap da PWA.
- Interfaces para persistência e serviços.
- Operações assíncronas quando aplicável.
- Tratamento centralizado de exceções.
- Nullable reference types habilitado.
- CancellationToken quando aplicável.
- Versionamento do schema de dados.
- Migrations automáticas e seguras do IndexedDB.
- Evitar abstrações desnecessárias.
- Evitar overengineering.

Não utilizar microserviços, WebAPI, Docker em produção, Redis, mensageria, JWT ou Kubernetes.

## 6. Identidade visual e experiência

O sistema deverá apresentar uma experiência premium, minimalista, elegante e profissional, adequada a uma clínica de estética.

Identidade:

- Nome: ISIS Flow.
- Clínica: ISIS VITALITÉ.
- Paleta predominantemente rosa, branco, nude e cinza suave.
- Tipografia elegante e legível.
- Componentes modernos.
- Ícones consistentes.
- Bordas suaves.
- Espaçamento confortável.
- Animações discretas.

Utilize o sistema de referência como inspiração, sem replicar sua identidade proprietária.

A interface deve ser tablet-first.

Implemente:

- Menu lateral recolhível.
- Dashboard principal.
- Navegação intuitiva.
- Breadcrumbs quando necessários.
- Botões adequados para toque.
- Modais responsivos.
- Tabelas adaptadas ao iPad.
- Skeleton loading.
- Feedback visual das operações.
- Estados vazios personalizados.
- Mensagens de erro amigáveis.
- Confirmação de operações destrutivas.
- Pesquisa global de pacientes.
- Tema claro e escuro.
- Acessibilidade.
- Suporte ao Apple Pencil nas áreas de desenho e assinatura.

Não dependa exclusivamente de hover para nenhuma interação.

Toda a interface deve estar em português brasileiro.

Utilize BRL, datas DD/MM/AAAA e fuso horário America/Sao_Paulo.

## 7. Módulos funcionais

### 7.1. Dashboard

Implementar indicadores calculados com dados reais armazenados localmente:

- Faturamento mensal.
- Receita efetivamente recebida.
- Receita prevista.
- Despesas.
- Lucro estimado.
- Ticket médio.
- Total de pacientes.
- Novos pacientes.
- Atendimentos realizados.
- Atendimentos agendados.
- Procedimentos mais realizados.
- Próximos retornos.
- Pagamentos pendentes.
- Produtos próximos do vencimento.
- Produtos com estoque baixo.
- Status do último backup externo.

Disponibilizar filtros por período, gráficos de evolução e atalhos para operações frequentes.

### 7.2. Gestão de pacientes

Implementar cadastro completo com:

- Nome.
- CPF.
- RG opcional.
- Data de nascimento.
- Telefone.
- WhatsApp.
- E-mail.
- Endereço.
- Profissão.
- Foto.
- Contato de emergência opcional.
- Origem da indicação.
- Observações.
- Status ativo ou arquivado.

Implementar:

- CRUD.
- Pesquisa por nome, CPF e telefone.
- Validação de CPF.
- Identificação de possíveis cadastros duplicados.
- Histórico completo do paciente.
- Timeline de atendimentos.
- Histórico financeiro.
- Anamneses.
- Termos de consentimento.
- Fotografias.
- Documentos.
- Procedimentos realizados.
- Exportação de dados.
- Arquivamento seguro.

Não permitir exclusão acidental de prontuários com registros clínicos.

### 7.3. Agenda

Implementar visualizações:

- Diária.
- Semanal.
- Mensal.
- Lista de atendimentos.

Cada agendamento deverá conter:

- Paciente.
- Procedimento.
- Data.
- Horário.
- Duração.
- Valor previsto.
- Status.
- Observações.
- Data de retorno, quando aplicável.

Status possíveis:

- Agendado.
- Confirmado.
- Em atendimento.
- Concluído.
- Cancelado.
- Não compareceu.

Implementar reagendamento, identificação de conflitos, bloqueio de horários, filtros e criação rápida de pacientes.

Permitir iniciar um atendimento diretamente pela agenda.

Implementar geração de mensagens personalizadas para confirmação e retorno via WhatsApp, utilizando links externos acionados explicitamente pela profissional.

Não prometer envio automático de mensagens ou notificações em segundo plano sem infraestrutura compatível.

### 7.4. Prontuário eletrônico

Cada paciente deverá possuir prontuário individual contendo:

- Histórico de atendimentos.
- Queixa principal.
- Objetivo do tratamento.
- Avaliação clínica.
- Plano de tratamento.
- Evoluções.
- Procedimentos realizados.
- Produtos utilizados.
- Lote e validade dos produtos.
- Quantidades utilizadas.
- Fotografias.
- Recomendações pós-procedimento.
- Intercorrências.
- Orientações.
- Retornos.
- Documentos anexados.

Registrar data, horário e identificação da profissional responsável.

Registros clínicos finalizados deverão possuir histórico de alterações e mecanismo de retificação, evitando sobrescrever silenciosamente informações anteriores.

Permitir exportação do prontuário em PDF.

### 7.5. Anamnese facial

Implementar formulário completo e personalizável para procedimentos estéticos faciais.

Incluir campos relacionados a:

- Histórico clínico.
- Alergias.
- Medicamentos.
- Doenças preexistentes.
- Doenças autoimunes.
- Diabetes.
- Hipertensão.
- Gestação.
- Amamentação.
- Cirurgias anteriores.
- Procedimentos estéticos anteriores.
- Uso de anticoagulantes.
- Histórico de herpes.
- Tendência a queloides.
- Histórico de reações adversas.
- Hábitos pessoais.
- Cuidados com a pele.
- Expectativas do tratamento.
- Observações adicionais.

Implementar:

- Formulários dinâmicos.
- Campos condicionais.
- Templates editáveis.
- Histórico de respostas.
- Versionamento.
- Preenchimento pelo paciente no iPad.
- Assinatura do paciente.
- Assinatura da profissional.
- Geração de PDF.

Os modelos clínicos deverão ser revisados e aprovados pela biomédica antes da utilização real.

Não apresentar diagnósticos automáticos ou substituir julgamento clínico.

### 7.6. Termos de consentimento

Disponibilizar modelos editáveis para:

- Toxina botulínica.
- Preenchimento facial.
- Preenchimento labial.
- Bioestimuladores.
- Skinbooster.
- Microagulhamento.
- Peelings.
- Procedimentos personalizados.
- Autorização de uso de imagem.
- Documentos de privacidade.

Implementar:

- Editor de templates.
- Variáveis dinâmicas do paciente.
- Identificação da profissional.
- Preenchimento automático.
- Assinatura na tela.
- Suporte ao Apple Pencil.
- Registro de data e horário.
- Hash SHA-256 do documento final.
- Versionamento dos modelos.
- Armazenamento do documento finalizado.
- Exportação e compartilhamento de PDF.

Não considerar uma assinatura desenhada automaticamente equivalente a uma assinatura digital certificada.

Documentar as limitações jurídicas e técnicas do mecanismo e exigir validação profissional antes do uso.

### 7.7. Botoxograma e planejamento facial

Criar módulo visual interativo utilizando SVG e Canvas.

Disponibilizar ilustrações originais de:

- Face frontal.
- Perfil esquerdo.
- Perfil direito.

Permitir:

- Marcação de pontos.
- Desenho livre.
- Seleção de cores.
- Inserção de observações.
- Registro de unidades por ponto.
- Registro de produto.
- Registro de lote.
- Cálculo da quantidade total registrada.
- Desfazer e refazer.
- Exclusão de marcações.
- Salvamento por procedimento.
- Comparação com atendimentos anteriores.
- Exportação em PDF e PNG.

Garantir que as coordenadas sejam preservadas independentemente do tamanho da tela.

O módulo deve funcionar com toque e Apple Pencil.

Não recomendar automaticamente doses ou pontos de aplicação. O preenchimento deve ser responsabilidade da profissional.

### 7.8. Fotografias e evolução

Implementar captura e importação de fotografias utilizando recursos compatíveis com Safari e iPadOS.

Funcionalidades:

- Captura pela câmera, quando disponível.
- Importação da galeria.
- Associação ao paciente.
- Associação ao atendimento.
- Classificação antes, depois e retorno.
- Data e observações.
- Comparação lado a lado.
- Comparação com slider.
- Zoom.
- Organização cronológica.
- Compressão configurável.
- Remoção de metadados desnecessários.
- Criptografia das imagens.
- Controle de armazenamento utilizado.

Não realizar upload de fotografias para serviços externos.

Não alterar automaticamente características faciais ou resultados clínicos.

### 7.9. Catálogo de procedimentos

Permitir cadastrar:

- Nome.
- Categoria.
- Descrição.
- Duração.
- Preço padrão.
- Custo estimado.
- Produtos normalmente utilizados.
- Orientações pós-procedimento.
- Modelo de consentimento associado.
- Intervalo sugerido para retorno, definido pela profissional.

Permitir edição, ativação, desativação e pesquisa.

### 7.10. Orçamentos e planos de tratamento

Implementar:

- Criação de orçamento por paciente.
- Adição de múltiplos procedimentos.
- Quantidades.
- Descontos.
- Valor total.
- Condições de pagamento.
- Parcelamento.
- Validade.
- Status.
- Observações.
- Geração de PDF com identidade visual da clínica.
- Conversão de orçamento aprovado em plano de tratamento.
- Acompanhamento de procedimentos realizados e pendentes.

### 7.11. Financeiro

Implementar gestão financeira completa para uma profissional autônoma:

- Receitas.
- Despesas.
- Contas a receber.
- Contas a pagar.
- Parcelamentos.
- Fluxo de caixa.
- Categorias.
- Faturamento bruto.
- Receita líquida.
- Custos dos procedimentos.
- Margem de lucro.
- Ticket médio.

Formas de pagamento:

- Pix.
- Dinheiro.
- Cartão de crédito.
- Cartão de débito.
- Transferência.
- Outros.

Implementar registro de taxas de cartão, descontos, pagamentos parciais e estornos.

Diferenciar valores previstos de valores efetivamente recebidos.

Ao concluir um atendimento, permitir gerar os lançamentos financeiros relacionados, evitando duplicidades.

Disponibilizar filtros por período, categoria, paciente e procedimento.

Implementar relatórios em PDF e CSV.

Utilizar decimal para cálculos monetários e definir regras explícitas de arredondamento.

### 7.12. Estoque

Implementar cadastro e movimentação de:

- Produtos.
- Medicamentos utilizados em procedimentos.
- Materiais descartáveis.
- Fornecedores.
- Lotes.
- Datas de validade.
- Quantidades.
- Unidades de medida.
- Custo unitário.
- Estoque mínimo.

Implementar:

- Entrada.
- Saída.
- Ajuste.
- Perdas.
- Histórico de movimentações.
- Alertas de vencimento.
- Alertas de estoque baixo.
- Controle por lote.
- Consumo associado a procedimentos.
- Cálculo de custo real por procedimento.

Não permitir movimentações inconsistentes ou estoque negativo sem tratamento explícito.

### 7.13. CRM e acompanhamento

Implementar:

- Pacientes sem atendimento recente.
- Aniversariantes.
- Retornos previstos.
- Planos de tratamento pendentes.
- Histórico de contatos manuais.
- Lista de tarefas.
- Mensagens personalizáveis.
- Atalho para WhatsApp.

Respeitar preferências de contato e consentimentos aplicáveis.

### 7.14. Relatórios

Implementar relatórios de:

- Faturamento.
- Despesas.
- Lucro estimado.
- Atendimentos.
- Procedimentos.
- Pacientes.
- Contas a receber.
- Estoque.
- Produtos utilizados.
- Margem por procedimento.

Disponibilizar filtros e exportações.

### 7.15. Configurações

Permitir personalizar:

- Nome da clínica.
- Nome da profissional.
- Registro profissional.
- Logotipo.
- Endereço.
- Telefone.
- E-mail.
- Identidade visual.
- Horários de atendimento.
- Templates de documentos.
- Configurações de backup.
- Tema.
- Preferências da aplicação.
- Segurança.

Não criar gestão multiempresa ou gerenciamento de equipes nesta versão.

## 8. Armazenamento local

Utilize IndexedDB como armazenamento persistente principal, com Dexie.js encapsulado em uma camada de infraestrutura.

Criar stores apropriadas para:

- Patients.
- Appointments.
- ClinicalRecords.
- ClinicalRecordRevisions.
- AnamnesisTemplates.
- AnamnesisResponses.
- ConsentTemplates.
- SignedDocuments.
- Procedures.
- ProcedureSessions.
- FacialMappings.
- Photos.
- TreatmentPlans.
- Quotes.
- FinancialTransactions.
- PaymentInstallments.
- Products.
- ProductBatches.
- InventoryMovements.
- Suppliers.
- Tasks.
- AuditEvents.
- Settings.
- BackupMetadata.

Implementar:

- Identificadores UUID.
- Índices necessários.
- Relacionamentos por identificadores.
- Transações atômicas para operações relacionadas.
- Migrations versionadas.
- Validação de integridade.
- Tratamento de quota excedida.
- Tratamento de indisponibilidade do armazenamento.
- Estratégia de arquivamento.
- Metadados de criação e atualização.
- Testes de persistência.
- Testes de atualização de schema.

Armazenar fotografias e documentos como dados binários criptografados sempre que possível.

Não utilizar LocalStorage para armazenar dados clínicos, senhas ou informações sensíveis.

O uso de LocalStorage deve se limitar a preferências não sensíveis.

## 9. Segurança e LGPD

Dados clínicos devem ser tratados como dados pessoais sensíveis.

Implementar segurança desde o início.

Requisitos:

- Configuração de senha mestra.
- Bloqueio automático por inatividade.
- Bloqueio manual.
- Criptografia dos dados clínicos em repouso.
- Criptografia de fotografias e documentos.
- AES-GCM através da Web Crypto API.
- Geração segura de valores aleatórios.
- Salt individual.
- IV único por operação de criptografia.
- Derivação de chave com algoritmo apropriado, preferencialmente PBKDF2 com parâmetros revisados e documentados.
- Separação entre chaves de criptografia e dados criptografados.
- Não armazenar a senha mestra em texto puro.
- Não armazenar chave de descriptografia desprotegida junto aos dados.
- Não registrar dados pessoais em logs.
- Sanitização de entradas.
- Proteção contra XSS.
- Content Security Policy compatível com Blazor WebAssembly.
- Proteção contra importação de arquivos maliciosos.
- Validação de tamanho e tipo de arquivos.
- Histórico de alterações relevantes.
- Política de privacidade editável.
- Exportação de dados do paciente.
- Gestão de consentimentos.
- Procedimento seguro de arquivamento e descarte, respeitando obrigações de guarda.

Não implementar algoritmos criptográficos próprios.

Documentar o threat model e as limitações de segurança de uma aplicação web local.

Considerar que scripts executados na mesma origem podem acessar dados quando a aplicação estiver desbloqueada.

Proteger a cadeia de publicação, as dependências e o repositório.

A senha mestra não poderá ser recuperada remotamente. Implementar e documentar estratégia segura de recuperação, sem comprometer a criptografia.

Utilizar dados totalmente fictícios nos testes.

Não declarar conformidade automática com LGPD ou normas profissionais. Criar checklist de validação para aprovação antes da entrada em produção.

## 10. Backup e recuperação

Este módulo é requisito crítico e deve ser desenvolvido antes de permitir o armazenamento de dados reais.

Implementar:

- Exportação completa dos dados.
- Backup criptografado.
- Inclusão de fotografias.
- Inclusão de documentos.
- Inclusão de configurações.
- Versionamento do formato de backup.
- Manifesto de conteúdo.
- Validação de integridade.
- Restauração completa.
- Preview das informações do backup antes da restauração.
- Verificação de compatibilidade de versão.
- Tratamento de falhas durante a restauração.
- Proteção contra sobrescrita acidental.
- Testes de recuperação.
- Registro da última exportação confirmada.
- Aviso quando não houver backup externo recente.

Criar formato próprio de extensão:

`.isisbackup`

O arquivo deve ser portátil e permitir restaurar o sistema em outro iPad.

Permitir salvar utilizando os mecanismos de compartilhamento ou download disponíveis no Safari.

O usuário deverá poder guardar o backup no aplicativo Arquivos, armazenamento externo USB ou iCloud Drive, opcionalmente.

Não prometer backups automáticos em segundo plano para arquivos externos quando o navegador não oferecer suporte confiável.

Diferenciar backups internos temporários de backups externos efetivamente exportados.

Solicitar armazenamento persistente utilizando `navigator.storage.persist()` quando disponível.

Monitorar quota com `navigator.storage.estimate()`.

Documentar que armazenamento persistente não elimina o risco de perda dos dados.

Implementar alertas visíveis para backup atrasado.

## 11. PWA e funcionamento offline

Configurar:

- Web App Manifest.
- Nome e nome curto.
- Ícones nos tamanhos necessários.
- Apple Touch Icon.
- Modo standalone.
- Theme color.
- Background color.
- Service Worker.
- Cache versionado.
- Página de erro offline.
- Gerenciamento de atualizações.

Garantir que todos os recursos necessários estejam disponíveis offline:

- Assemblies .NET.
- Runtime WebAssembly.
- Fontes.
- CSS.
- JavaScript.
- Bibliotecas.
- Ícones.
- Recursos gráficos.
- Templates.

Não depender de CDNs em runtime.

Exibir status de preparação offline.

Somente informar que o aplicativo está pronto para uso offline após confirmar o armazenamento dos recursos necessários.

Implementar atualização segura:

1. Detectar nova versão.
2. Informar a profissional.
3. Evitar atualização durante atendimento ou preenchimento.
4. Solicitar backup antes de migrations destrutivas.
5. Aplicar atualização mediante confirmação.
6. Preservar os dados locais.
7. Validar integridade após atualização.

Não excluir o IndexedDB durante atualização do Service Worker.

Implementar um fluxo claro de recuperação caso o cache da aplicação seja removido.

Utilizar sempre uma origem HTTPS estável para produção, pois o armazenamento do navegador está associado à origem.

## 12. Estratégia de testes

Não considerar nenhuma funcionalidade concluída sem testes relevantes.

### Testes unitários com xUnit

Cobrir:

- Entidades.
- Value objects.
- Validações.
- Regras de negócio.
- Cálculos financeiros.
- Parcelamentos.
- Descontos.
- Regras de arredondamento.
- Estoque.
- Conflitos de agendamento.
- Versionamento de documentos.
- Casos de uso.
- Tratamento de exceções.

Meta inicial: pelo menos 85% de cobertura das regras de negócio em Domain e Application.

### Testes de componentes com bUnit

Cobrir:

- Formulários.
- Validações.
- Estados de carregamento.
- Mensagens de erro.
- Confirmações.
- Componentes do dashboard.
- Navegação.
- Operações CRUD.
- Comportamento responsivo quando aplicável.

### Testes de integração

Cobrir:

- IndexedDB.
- JavaScript Interop.
- Persistência.
- Transações.
- Migrations.
- Criptografia.
- Descriptografia.
- Exportação de backup.
- Restauração.
- Geração de documentos.
- Integridade de dados.

Não substituir todos os testes reais de IndexedDB e Web Crypto por mocks.

Executar testes de navegador para os componentes de infraestrutura que dependem de APIs web.

### Testes E2E com Playwright

Executar em Chromium e WebKit.

Configurar viewport representativa de iPad.

Testar:

1. Configuração inicial.
2. Criação de senha mestra.
3. Bloqueio e desbloqueio.
4. Cadastro de paciente.
5. Edição de paciente.
6. Agendamento.
7. Início de atendimento.
8. Preenchimento de anamnese.
9. Assinatura.
10. Geração de documento.
11. Registro de procedimento.
12. Registro de marcações faciais.
13. Importação de fotografia fictícia.
14. Finalização de atendimento.
15. Lançamento financeiro.
16. Movimentação de estoque.
17. Exportação de backup.
18. Restauração de backup.
19. Utilização offline.
20. Persistência após recarregar a aplicação.
21. Recuperação após fechamento do navegador.
22. Atualização do Service Worker.
23. Migration de schema.
24. Tratamento de armazenamento indisponível.
25. Tratamento de backup inválido.
26. Tentativa de descriptografia com senha incorreta.
27. Fluxos em orientação horizontal e vertical.
28. Ausência de requisições externas contendo dados clínicos.

Capturar screenshots em caso de falha.

Gerar relatórios de testes.

Executar testes de regressão após cada módulo.

Documentar que Playwright WebKit não substitui testes em um iPad físico.

Criar checklist manual para:

- Instalação pelo Safari.
- Inicialização pela tela inicial.
- Apple Pencil.
- Câmera.
- Compartilhamento de PDF.
- Exportação de backup.
- Restauração.
- Modo avião.
- Fechamento e reabertura.
- Reinicialização do iPad.
- Atualizações da aplicação.
- Persistência dos dados.
- Bloqueio de segurança.

## 13. CI/CD e hospedagem

Configurar GitHub Actions para:

### Pipeline de integração contínua

Executar em pull requests e pushes:

1. Checkout.
2. Instalação do .NET SDK.
3. Instalação das dependências.
4. Restore.
5. Build em Release.
6. Verificação de formatação.
7. Análise estática.
8. Testes unitários.
9. Testes de componentes.
10. Testes de integração.
11. Instalação dos browsers do Playwright.
12. Testes E2E.
13. Análise de dependências vulneráveis.
14. Geração de cobertura.
15. Publicação dos relatórios como artifacts.
16. Build final da PWA.

A pipeline deverá falhar se houver erros de build, falhas nos testes ou vulnerabilidades críticas não tratadas.

### Pipeline de deployment

Utilizar Cloudflare Pages no plano gratuito, sujeito aos limites vigentes.

Publicar apenas:

`src/IsisFlow.Web/bin/Release/net10.0/publish/wwwroot`

Criar workflow de deployment contendo:

- Build.
- Execução dos testes.
- Publicação estática.
- Deployment via mecanismo oficial compatível com Cloudflare Pages.
- Smoke tests após deployment.
- Verificação de HTTPS.
- Verificação do manifesto.
- Verificação do Service Worker.
- Verificação da versão publicada.

Configurar:

- Repositório GitHub privado.
- Permissões mínimas para GitHub Actions.
- Branch principal protegida quando disponível.
- Secrets do GitHub.
- API token Cloudflare com escopo mínimo.
- Headers HTTP de segurança.
- Rotas SPA.
- Política de cache adequada.
- Ambiente de produção estável.
- Versionamento de releases.

Não publicar dados de pacientes, backups, segredos ou credenciais.

Caso as ferramentas e permissões permitam, criar o projeto Cloudflare Pages e configurar efetivamente o deployment.

Caso seja necessária autenticação, criação de conta ou autorização do usuário, solicitar apenas essa etapa específica e documentar os comandos necessários.

Não simular sucesso de deployment.

Não afirmar que o sistema foi publicado sem validar a URL e executar smoke tests reais.

Não contratar serviços pagos sem autorização explícita.

## 14. Estratégia de implementação

Dividir o desenvolvimento em fases.

### Fase 1 — Discovery e fundação

- Analisar sistema de referência.
- Documentar requisitos.
- Criar arquitetura.
- Criar solution.
- Configurar dependências.
- Criar identidade visual.
- Configurar testes.
- Configurar CI.
- Criar AGENTS.md.

### Fase 2 — Prova de conceito crítica

Implementar uma aplicação funcional com:

- Configuração de senha.
- IndexedDB.
- Criptografia.
- Cadastro simples de pacientes fictícios.
- Captura ou importação de fotografias.
- Assinatura na tela.
- Backup.
- Restauração.
- PWA offline.
- Deployment inicial.

Validar a viabilidade técnica antes de ampliar o escopo.

Solicitar teste em iPad físico antes de utilizar dados clínicos reais.

### Fase 3 — Gestão clínica

- Pacientes.
- Agenda.
- Prontuários.
- Anamnese.
- Procedimentos.
- Termos de consentimento.

### Fase 4 — Recursos estéticos

- Fotografias.
- Botoxograma.
- Planejamento facial.
- Comparação de resultados.
- Planos de tratamento.
- Orçamentos.

### Fase 5 — Gestão administrativa

- Financeiro.
- Estoque.
- CRM.
- Relatórios.
- Dashboard completo.

### Fase 6 — Hardening

- Revisão de código.
- Revisão de arquitetura.
- Revisão de segurança.
- Testes de regressão.
- Testes de performance.
- Testes de recuperação.
- Testes offline.
- Revisão de acessibilidade.
- Validação de migrations.
- Análise de dependências.

### Fase 7 — Entrega

- Deployment de produção.
- Documentação.
- Manual da profissional.
- Manual de instalação no iPad.
- Manual de backup.
- Manual de atualização.
- Relatórios de testes.
- Checklist de aprovação clínica.
- Checklist de entrada em produção.

## 15. Autonomia e organização do trabalho

Crie um arquivo AGENTS.md contendo todas as regras arquiteturais, convenções, restrições e critérios de qualidade do projeto.

Caso o ambiente ofereça agentes especializados, utilize agentes independentes para:

- Arquitetura.
- Implementação de funcionalidades.
- UX/UI.
- Testes.
- Segurança.
- DevOps.
- Code review.

Não permita que agentes façam alterações conflitantes nos mesmos arquivos sem coordenação.

Mantenha `docs/IMPLEMENTATION_STATUS.md` atualizado contendo:

- Funcionalidades planejadas.
- Funcionalidades concluídas.
- Funcionalidades pendentes.
- Testes executados.
- Resultados dos testes.
- Bugs identificados.
- Bugs corrigidos.
- Decisões arquiteturais.
- Bloqueios.
- Próximas ações.

Crie commits pequenos e descritivos por módulo.

Antes de finalizar cada fase:

1. Executar build.
2. Executar testes.
3. Revisar código.
4. Corrigir problemas.
5. Atualizar documentação.
6. Registrar resultados.
7. Prosseguir para a próxima fase.

Não interrompa o desenvolvimento apenas para pedir aprovação de decisões técnicas pequenas e reversíveis.

Tome decisões sensatas e documente-as.

Solicite intervenção do usuário apenas quando houver:

- Necessidade de credenciais.
- Autorização externa.
- Decisão irreversível.
- Contratação de serviço pago.
- Validação clínica.
- Teste obrigatório em dispositivo físico.
- Risco relevante de segurança ou perda de dados.

Nunca invente resultados de testes ou execução de comandos.

Nunca exponha secrets.

## 16. Gerenciamento de contexto

Como este projeto poderá exigir múltiplas sessões de desenvolvimento:

- Mantenha AGENTS.md como fonte central de instruções.
- Registre decisões arquiteturais em ADRs.
- Mantenha documentação atualizada.
- Divida tarefas grandes em subtarefas independentes.
- Não dependa exclusivamente do histórico da conversa.
- Registre o estado atual antes de encerrar uma sessão.
- Ao iniciar nova sessão, leia AGENTS.md, documentação e IMPLEMENTATION_STATUS.md.
- Identifique o último commit válido.
- Execute testes relevantes antes de continuar.
- Não reimplemente funcionalidades que já estão concluídas e validadas.

## 17. Definition of Done

Uma funcionalidade somente será considerada concluída quando:

- Estiver implementada.
- Estiver integrada à aplicação.
- Possuir persistência real quando necessária.
- Funcionar offline quando aplicável.
- Possuir tratamento de erros.
- Possuir validações.
- Estiver adequada ao iPad.
- Possuir testes relevantes.
- Passar nos testes.
- Passar na revisão de código.
- Respeitar os requisitos de segurança.
- Estiver documentada quando necessário.

Não entregar:

- Botões sem funcionalidade.
- Telas meramente demonstrativas.
- Dados mockados em produção.
- TODOs em funcionalidades essenciais.
- Implementações fictícias de persistência.
- Placeholders em módulos obrigatórios.
- Testes desabilitados para mascarar falhas.
- Funcionalidades declaradas concluídas sem validação.

Um modo de demonstração separado com dados fictícios é permitido, desde que possa ser removido completamente antes da utilização real.

## 18. Critérios finais de aceitação

O sistema será considerado tecnicamente pronto quando:

- A aplicação estiver compilando corretamente.
- Todos os módulos obrigatórios estiverem implementados.
- Os testes automatizados estiverem passando.
- O deployment estiver acessível por HTTPS.
- A aplicação puder ser instalada no iPad.
- Os dados permanecerem locais.
- Os recursos essenciais funcionarem offline.
- Os dados persistirem após fechar e reabrir.
- A aplicação suportar atualização sem perder dados.
- O backup puder ser exportado.
- O backup puder ser restaurado.
- Os documentos puderem ser assinados e exportados.
- O controle financeiro estiver funcional.
- O estoque estiver funcional.
- O prontuário estiver funcional.
- As fotografias estiverem protegidas.
- A documentação estiver completa.

A utilização clínica real dependerá adicionalmente da aprovação profissional dos documentos e formulários, validação das obrigações legais aplicáveis, revisão de segurança e execução bem-sucedida dos testes no iPad físico.

## 19. Entrega final esperada

Ao concluir, apresentar:

1. Resumo da arquitetura implementada.
2. Funcionalidades concluídas.
3. URL de produção.
4. Repositório.
5. Instruções para instalação no iPad.
6. Instruções para atualização.
7. Instruções de backup e restauração.
8. Resultado real dos testes.
9. Cobertura de código.
10. Resultado da análise de segurança.
11. Custos recorrentes.
12. Limitações conhecidas.
13. Pendências reais.
14. Checklist para entrada em produção.

## 20. Instrução inicial

Comece agora.

Inspecione o ambiente atual, analise o sistema de referência, verifique as ferramentas disponíveis, crie a documentação inicial, configure a solution e implemente o projeto seguindo as fases propostas.

Não encerre a execução apenas após apresentar um plano.

Prossiga efetivamente com a criação dos arquivos, implementação do código, execução de comandos, testes, correções e configuração da infraestrutura estática até atingir os critérios de aceitação ou encontrar um bloqueio real que exija intervenção do usuário.
