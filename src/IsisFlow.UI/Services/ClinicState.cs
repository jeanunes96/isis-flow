using IsisFlow.Infrastructure;
using IsisFlow.Domain;
using Microsoft.JSInterop;
using System.Text.Json;

namespace IsisFlow.UI.Services;

public sealed class ClinicEntry
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public Dictionary<string, string> Fields { get; set; } = new();
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public string this[string key] { get => Fields.GetValueOrDefault(key, ""); set => Fields[key] = value; }
    public decimal Number(string key) => decimal.TryParse(this[key], System.Globalization.NumberStyles.AllowDecimalPoint | System.Globalization.NumberStyles.AllowLeadingSign, System.Globalization.CultureInfo.InvariantCulture, out var value) ? value : 0;
    public ClinicEntry Copy() => new() { Id = Id, Fields = new(Fields), CreatedAt = CreatedAt, UpdatedAt = UpdatedAt };
}

public sealed record FieldSpec(string Key, string Label, string Type = "text", bool Required = false, string[]? Options = null);
public sealed record ModuleSpec(string Store, string Title, string Singular, FieldSpec[] Fields);

public sealed class ClinicState(IJSRuntime js)
{
    public LocalVault Vault { get; } = new(js);
    public Dictionary<string, List<ClinicEntry>> Data { get; } = new();
    public List<ClinicEntry> Rows(string store) => Data.GetValueOrDefault(store, []);
    public string Name(string store, string id) => Rows(store).Find(row => row.Id == id)?["name"] ?? "";
    public ClinicEntry? Profile => Rows("Settings").FirstOrDefault(row => row["system"] != "guard" && row["professional"] != "");
    public string Professional => Profile?["professional"] ?? "Carla Isis";
    public string ClinicName => Profile?["name"] ?? "ISIS VITALITÉ";
    public string AppName => Branding.AppName(Profile);
    public string ProfessionalFirstName => Professional.Split(' ', StringSplitOptions.RemoveEmptyEntries).FirstOrDefault() ?? "Profissional";
    public string ProfessionalInitials => string.Concat(Professional.Split(' ', StringSplitOptions.RemoveEmptyEntries).Take(2).Select(part => part[..1].ToUpperInvariant()));
    public IEnumerable<ClinicEntry> PossibleDuplicates(ClinicEntry candidate)
    {
        var phone = new string(candidate["phone"].Where(char.IsAsciiDigit).ToArray());
        var name = candidate["name"].Trim();
        return Rows("Patients").Where(row => row.Id != candidate.Id &&
            ((name.Length >= 3 && string.Equals(row["name"].Trim(), name, StringComparison.CurrentCultureIgnoreCase)) ||
            (phone.Length >= 8 && new string(row["phone"].Where(char.IsAsciiDigit).ToArray()) == phone)));
    }
    public async Task LoadAsync()
    {
        Data.Clear();
        var stores = Modules.All.Select(module => module.Store).Concat(["ClinicalRecordRevisions", "InventoryMovements", "SignedDocuments", "Photos", "FacialMappings", "TreatmentPlans", "AnamnesisResponses", "AuditEvents", "PaymentInstallments"]).ToArray();
        var snapshot = await Vault.GetSnapshotAsync(stores);
        var options = new JsonSerializerOptions(JsonSerializerDefaults.Web);
        foreach (var (store, records) in snapshot)
            Data[store] = records.Select(record => record.Deserialize<ClinicEntry>(options) ?? throw new InvalidOperationException("Registro inválido no cofre.")).ToList();
    }
    public void Clear() => Data.Clear();
    public bool CanCancelAppointment(string id) =>
        Rows("Appointments").Find(row => row.Id == id)?["status"] is "Agendado" or "Confirmado" or "Bloqueado";

    public async Task CancelAppointmentAsync(string id)
    {
        var appointment = Rows("Appointments").Find(row => row.Id == id);
        if (appointment?["status"] == "Cancelado") return;
        if (appointment is null || !CanCancelAppointment(id))
            throw new DomainException("Só é possível liberar horários bloqueados, agendados ou confirmados.");

        var cancelled = appointment.Copy();
        if (appointment["status"] == "Bloqueado") cancelled["releasedBlock"] = "true";
        cancelled["status"] = "Cancelado";
        await SaveAsync("Appointments", cancelled);
    }

    public async Task SavePhotosAsync(IReadOnlyList<ClinicEntry> photos)
    {
        if (photos.Count is < 1 or > 10) throw new DomainException("Selecione de 1 a 10 fotos.");
        var changes = new List<VaultMutation>();
        foreach (var photo in photos)
        {
            Validate("Photos", photo);
            var audit = new ClinicEntry();
            audit["name"] = "Photos"; audit["recordId"] = photo.Id; audit["action"] = "Salvar";
            changes.Add(new("Photos", photo.Id, photo));
            changes.Add(new("AuditEvents", audit.Id, audit));
        }
        await Vault.CommitAsync(changes);
        if (Data.TryGetValue("Photos", out var rows))
            rows.AddRange(photos.Where(photo => rows.All(existing => existing.Id != photo.Id)));
    }

    public async Task SaveAsync(string store, ClinicEntry entry)
    {
        Validate(store, entry);
        entry.UpdatedAt = DateTimeOffset.UtcNow;
        var audit = new ClinicEntry(); audit["name"] = store; audit["recordId"] = entry.Id; audit["action"] = "Salvar";
        var changes = new List<VaultMutation> { new(store, entry.Id, entry), new("AuditEvents", audit.Id, audit) };
        if (store is "Patients" or "Appointments")
        {
            // A shared row is a compare-and-swap guard for set-wide invariants across tabs.
            var guardId = store == "Patients" ? "00000000-0000-4000-8000-000000000001" : "00000000-0000-4000-8000-000000000002";
            var guard = new ClinicEntry { Id = guardId }; guard["system"] = "guard";
            changes.Add(new("Settings", guardId, guard));
        }
        await Vault.CommitAsync(changes);
        var rows = Rows(store); rows.RemoveAll(row => row.Id == entry.Id); rows.Add(entry.Copy()); Data[store] = rows;
    }
    internal static string CepDigits(string value) => string.Concat(value.Where(char.IsAsciiDigit));

    public void Validate(string store, ClinicEntry entry)
    {
        if (store == "ConsentTemplates" && RichDocument.IsRich(entry["body"]) && RichDocument.Read(entry["body"]) is null)
            throw new DomainException("Não foi possível ler a formatação do documento. Reabra o modelo.");
        if (store == "ConsentTemplates" && string.IsNullOrWhiteSpace(RichDocument.Text(entry["body"])))
            throw new DomainException("Escreva o conteúdo do modelo antes de salvar.");
        if (store == "AnamnesisTemplates" && entry["questions"] != "")
        {
            var questions = DocumentContent.ParseQuestions(entry["questions"]);
            if (questions.Any(question => (question.Type is "choice" or "multi") && (question.Options is null || question.Options.Length < 2)))
                throw new DomainException("Adicione pelo menos duas opções em cada pergunta de múltipla escolha.");
        }
        if (store == "ConsentTemplates" && entry["status"] == "Aprovado" && RichDocument.Text(entry["body"]).Contains("[preencher]", StringComparison.OrdinalIgnoreCase))
            throw new DomainException("Preencha todos os campos marcados no rascunho antes de aprovar o modelo.");
        if ((store == "Procedures" && (entry.Number("variableCost") < 0 || entry.Number("cost") < 0)) || (store == "Settings" && entry.Number("goal") < 0)) throw new DomainException("Custos e meta devem ser positivos ou zero.");
        if (store == "Quotes")
        {
            QuoteCalculation.ValidateAndApply(entry);
            if (entry["status"] is "Enviado" or "Em negociação" && entry["sentDate"] == "") entry["sentDate"] = ClinicClock.Today.ToString("yyyy-MM-dd");
            if (Rows("TreatmentPlans").Any(x => x.Id == entry.Id) && entry["status"] != "Aprovado")
                throw new DomainException("Já existe um plano vinculado. Preserve o orçamento aprovado.");
        }
        if (store == "Settings") { Branding.Validate(entry); ClinicPreferences.Validate(entry); }
        var module = Modules.All.SingleOrDefault(item => item.Store == store);
        foreach (var field in module?.Fields ?? [])
        {
            if (field.Required && !(store == "ClinicalRecords" && field.Key == "evolution" && entry["status"] == "Rascunho") && string.IsNullOrWhiteSpace(entry[field.Key])) throw new DomainException($"Preencha {field.Label.ToLowerInvariant()}.");
            if (field.Type == "number" && entry[field.Key] != "" && !decimal.TryParse(entry[field.Key], System.Globalization.NumberStyles.AllowDecimalPoint | System.Globalization.NumberStyles.AllowLeadingSign, System.Globalization.CultureInfo.InvariantCulture, out _))
                throw new DomainException($"Informe um número válido em {field.Label.ToLowerInvariant()}.");
            if (field.Type is "patient" or "procedure" or "product" or "supplier" or "consent" && entry[field.Key] != "")
            {
                var referencedStore = field.Type switch { "patient" => "Patients", "procedure" => "Procedures", "product" => "Products", "supplier" => "Suppliers", _ => "ConsentTemplates" };
                var referenced = Rows(referencedStore).SingleOrDefault(row => row.Id == entry[field.Key]);
                if (referenced is null) throw new DomainException($"O registro de {field.Label.ToLowerInvariant()} não existe.");
                if (store == "Appointments" && entry["status"] != "Cancelado" && referenced["status"] is "Arquivado" or "Inativo") throw new DomainException("Agendamentos exigem paciente e procedimento ativos.");
            }
        }
        if (store == "Patients")
        {
            if (entry["cep"] != "" && (CepDigits(entry["cep"]).Length != 8 || entry["cep"].Any(character => !char.IsAsciiDigit(character) && character is not '-' and not ' ')))
                throw new DomainException("Informe um CEP com oito dígitos.");
            new Patient(Guid.Parse(entry.Id), entry["name"], entry["cpf"], entry["phone"], DateOnly.TryParse(entry["birth"], out var birthday) ? birthday : null).Validate(DateOnly.FromDateTime(ClinicClock.Today));
            if (entry["cpf"] != "" && !Cpf.IsValid(entry["cpf"])) throw new DomainException("CPF inválido.");
            if (entry["cpf"] != "" && Rows(store).Any(row => row.Id != entry.Id && Cpf.Normalize(row["cpf"]) == Cpf.Normalize(entry["cpf"]))) throw new DomainException("Já existe paciente com esse CPF.");
            if (DateOnly.TryParse(entry["birth"], out var birth) && birth > DateOnly.FromDateTime(ClinicClock.Today)) throw new DomainException("Nascimento não pode ser futuro.");
        }
        if (store == "Appointments")
        {
            if (entry["contactId"] != "" && !Rows("Tasks").Any(t => t.Id == entry["contactId"] && t["patient"] == entry["patient"]))
                throw new DomainException("O contato pertence a outro paciente. Abra um novo agendamento.");
            if (entry["contactId"] != "" && entry["status"] is not "Cancelado" and not "Não compareceu" && Rows("Appointments").Any(a => a.Id != entry.Id && a["contactId"] == entry["contactId"] && a["status"] is not "Cancelado" and not "Não compareceu"))
                throw new DomainException("Este contato já gerou um agendamento.");
            if (!DateTime.TryParse(entry["date"], out var start) || entry.Number("duration") < 5 || entry.Number("duration") > 1440 || decimal.Truncate(entry.Number("duration")) != entry.Number("duration")) throw new DomainException("Informe data, horário e duração inteira entre 5 e 1440 minutos.");
            if (entry["status"] is not "Cancelado" and not "Não compareceu" && Rows(store).Any(row => row.Id != entry.Id && row["status"] is not "Cancelado" and not "Não compareceu" && DateTime.TryParse(row["date"], out var other) && start < other.AddMinutes((double)row.Number("duration")) && start.AddMinutes((double)entry.Number("duration")) > other)) throw new DomainException("Existe outro agendamento ou bloqueio nesse horário.");
        }
        foreach (var key in new[] { "amount", "price", "cost", "minimum", "duration", "fee" })
            if (entry.Number(key) < 0) throw new DomainException("Valores e quantidades não podem ser negativos.");
    }
}

public static class Modules
{
    private static FieldSpec F(string key, string label, string type = "text", bool required = false, params string[] options) => new(key, label, type, required, options);
    public static readonly ModuleSpec[] All =
    [
        new("Patients", "Pacientes", "paciente", [F("name","Nome completo",required:true),F("preferredName","Nome social ou preferido"),F("cpf","CPF"),F("rg","RG"),F("birth","Nascimento","date"),F("civilStatus","Estado civil"),F("gender","Gênero"),F("guardian","Responsável legal"),F("phone","Telefone","tel"),F("whatsapp","WhatsApp","tel"),F("email","E-mail","email"),F("cep","CEP"),F("address","Rua"),F("addressNumber","Número"),F("addressExtra","Complemento"),F("district","Bairro"),F("city","Cidade"),F("region","Estado (UF)"),F("profession","Profissão"),F("emergency","Contato de emergência"),F("emergencyPhone","Telefone de emergência","tel"),F("source","Indicação"),F("notes","Observações","textarea"),F("contact","Autoriza contato","select",false,"Não","Sim"),F("status","Situação","select",false,"Ativo","Arquivado")]),
        new("Appointments", "Agenda", "agendamento", [F("patient","Paciente","patient"),F("procedure","Procedimento","procedure"),F("date","Data e horário","datetime-local",true),F("duration","Duração em minutos","number",true),F("amount","Valor previsto","number"),F("status","Situação","select",true,"Agendado","Confirmado","Em atendimento","Concluído","Cancelado","Não compareceu","Bloqueado"),F("return","Retorno","date"),F("notes","Observações","textarea")]),
        new("ClinicalRecords", "Prontuários", "registro clínico", [F("patient","Paciente","patient",true),F("date","Data do atendimento","date",true),F("performedProcedure","Nome do procedimento realizado"),F("treatedRegion","Região tratada"),F("productBrand","Marca do produto utilizado"),F("productLot","Lote do produto"),F("productExpiry","Validade do produto","date"),F("productQuantity","Quantidade utilizada"),F("professional","Profissional responsável",required:true),F("complaint","Queixa principal","textarea"),F("objective","Objetivo do tratamento","textarea"),F("assessment","Avaliação clínica","textarea"),F("plan","Plano de tratamento","textarea"),F("evolution","Evolução e procedimentos realizados","textarea",true),F("products","Produtos, lotes, validades e quantidades","textarea"),F("guidance","Orientações e cuidados","textarea"),F("complications","Intercorrências","textarea"),F("return","Retorno","date"),F("status","Situação","select",true,"Rascunho","Finalizado")]),
        new("Procedures", "Procedimentos", "procedimento", [F("name","Nome",required:true),F("category","Categoria"),F("description","Descrição","textarea"),F("duration","Duração em minutos","number",true),F("price","Preço padrão","number",true),F("cost","Custo estimado","number"),F("variableCost","Outros custos variáveis por sessão","number"),F("products","Produtos utilizados","textarea"),F("consent","Modelo de consentimento aprovado","consent"),F("guidance","Orientações pós-procedimento","textarea"),F("returnDays","Dias para retorno","number"),F("status","Situação","select",false,"Ativo","Inativo")]),
        new("AnamnesisTemplates", "Anamneses", "modelo de anamnese", [F("name","Nome do modelo",required:true),F("questions","Perguntas, uma por linha","textarea",true),F("status","Revisão profissional","select",true,"Aguardando revisão","Aprovado")]),
        new("ConsentTemplates", "Documentos", "modelo de documento", [F("name","Nome do modelo",required:true),F("body","Texto com variáveis {paciente}, {cpf}, {profissional}, {data}","textarea",true),F("status","Revisão profissional","select",true,"Aguardando revisão","Aprovado")]),
        new("Quotes", "Orçamentos", "orçamento", [F("patient","Paciente","patient",true),F("name","Título",required:true),F("items","Procedimentos e quantidades","textarea",true),F("amount","Valor bruto","number",true),F("discount","Desconto","number"),F("installments","Número de parcelas","number",true),F("validUntil","Validade","date",true),F("conditions","Condições de pagamento","textarea"),F("status","Situação","select",true,"Rascunho","Pendente","Enviado","Em negociação","Aprovado","Recusado"),F("notes","Observações","textarea")]),
        new("FinancialTransactions", "Financeiro", "lançamento", [F("name","Descrição",required:true),F("patient","Paciente","patient"),F("procedure","Procedimento","procedure"),F("type","Tipo","select",true,"Receita","Despesa"),F("category","Categoria"),F("date","Vencimento","date",true),F("amount","Valor","number",true),F("splitCount","Parcelas mensais (novo lançamento)","number"),F("paid","Valor pago","number"),F("fee","Taxas","number"),F("method","Forma de pagamento","select",false,"Pix","Dinheiro","Cartão de crédito","Cartão de débito","Transferência","Outros"),F("notes","Observações","textarea")]),
        new("Products", "Estoque", "produto", [F("name","Produto",required:true),F("category","Categoria"),F("unit","Unidade de medida",required:true),F("minimum","Estoque mínimo","number"),F("supplierId","Fornecedor cadastrado","supplier"),F("supplier","Fornecedor / referência anterior"),F("notes","Observações","textarea")]),
        new("Suppliers", "Fornecedores", "fornecedor", [F("name","Nome / razão social",required:true),F("document","CPF / CNPJ"),F("phone","Telefone","tel"),F("email","E-mail","email"),F("address","Endereço"),F("contact","Pessoa de contato"),F("notes","Observações","textarea"),F("status","Situação","select",false,"Ativo","Inativo")]),
        new("ProductBatches", "Lotes", "lote", [F("product","Produto","product",true),F("name","Número do lote",required:true),F("expires","Validade","date",true),F("cost","Custo unitário","number",true)]),
        new("Tasks", "Acompanhamento", "tarefa", [F("name","Tarefa",required:true),F("patient","Paciente","patient"),F("date","Data","date",true),F("status","Situação","select",true,"Pendente","Concluída"),F("notes","Histórico do contato / observações","textarea")]),
        new("Settings", "Configurações", "configuração", [F("name","Nome da clínica",required:true),F("professional","Profissional",required:true),F("registration","Registro profissional"),F("address","Endereço"),F("phone","Telefone"),F("email","E-mail","email"),F("hours","Observações dos horários","textarea"),F("whatsappTemplate","Modelo de mensagem: {paciente}, {clinica}, {contexto}","textarea"),F("idleMinutes","Bloqueio do cofre antigo por inatividade (1 a 60 minutos)","number"),F("goal","Meta mensal de recebimentos líquidos","number"),F("backupDays","Lembrar backup após (1 a 365 dias)","number"),F("privacy","Política de privacidade","textarea")])
    ];
}
