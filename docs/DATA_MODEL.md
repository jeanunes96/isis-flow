# Modelo de dados

O cofre IndexedDB `isis-flow` tem schema versionado. Cada store mantém envelopes criptografados associados a identificador e versão. Dados clínicos ficam dentro do envelope. O cabeçalho técnico contém salt, parâmetros de derivação, verificador criptografado e revisão global.

| Store | Conteúdo |
| --- | --- |
| Patients | Cadastro, contatos, consentimento de contato e arquivamento |
| Appointments | Horário, duração, paciente, procedimento, status e retorno |
| ClinicalRecords / ClinicalRecordRevisions | Registro clínico e retificações |
| AnamnesisTemplates / AnamnesisResponses | Modelos e respostas versionadas |
| ConsentTemplates / SignedDocuments | Modelos, conteúdo final, assinatura e hash |
| Procedures / ProcedureSessions | Catálogo e procedimentos realizados |
| FacialMappings | Coordenadas normalizadas, produto, lote e unidades registradas |
| Photos | Imagem reprocessada sem metadados externos, paciente e atendimento |
| Quotes / TreatmentPlans | Itens, quantidades, preços, desconto e execução |
| FinancialTransactions / PaymentInstallments | Obrigações e pagamentos relacionados |
| Products / ProductBatches / InventoryMovements | Produtos, validade, lotes e movimentos |
| Suppliers | Cadastro de fornecedores |
| Tasks | Retornos, contatos e tarefas |
| AuditEvents | Eventos e identificadores dos registros alterados |
| Settings | Identidade da clínica e preferências |
| BackupMetadata | Metadados de exportação e confirmação |

A criação de uma store não significa que todos os respectivos fluxos já foram implementados. Consulte IMPLEMENTATION_STATUS.md para o estado funcional.

Os dados da UI usam atualmente registros `ClinicEntry` com campos nomeados e metadados de criação/atualização. As regras tipadas de Domain validam valores relevantes. A integração deve preservar compatibilidade com registros antigos e evitar substituição de dados sem migração explícita.

Orçamentos armazenam linhas estruturadas em JSON com identificador e nome do procedimento, quantidade inteira e preço decimal. Total e parcelas são derivados, com arredondamento em centavos. Fotografias são armazenadas criptografadas, representadas como data URLs na camada atual. Essa representação aumenta consumo de armazenamento em relação a binários e está registrada como limitação técnica.
