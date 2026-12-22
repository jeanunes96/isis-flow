using System.Globalization;
using System.Text;
using System.Text.Json;
using IsisFlow.Domain;
using IsisFlow.Infrastructure;
using IsisFlow.UI.Services;
using Microsoft.AspNetCore.Components.Forms;
using Microsoft.JSInterop;

namespace IsisFlow.UI;

public partial class ClinicApp
{
    private bool loading = true, exists, unlocked, busy, collapsed, rectifying;
    private bool brandingBusy;
    private IsisFlow.Domain.ClinicBrand publicBrand = IsisFlow.Domain.ClinicBrand.CreateIsisDefault(Guid.Parse("8e668fc1-0679-4a3a-b516-73faf61e9d16"));
    private bool accountMode;
    private string accountSyncStatus = "Conferindo a sincronização…";
    private bool accountSyncNeedsRefresh, accountSyncReading;
    private IJSObjectReference? accountBridge;
    private int accessGeneration;
    private async Task AccountOpened()
    {
        await State.LoadAsync();
        accountMode = unlocked = true;
        await ApplyBrand();
        await ReadBackupMetadata();
        await ReadAccountSyncStatus();
    }
    private async Task AccountChanged() { await State.LoadAsync(); await ApplyBrand(); await ReadAccountSyncStatus(); }
    [JSInvokable]
    public async Task AccountStatusChanged()
    {
        if (!accountMode) return;
        await ReadAccountSyncStatus();
        await InvokeAsync(StateHasChanged);
    }
    private async Task ReadAccountSyncStatus()
    {
        if (!accountMode) return;
        if (accountSyncReading) { accountSyncNeedsRefresh = true; return; }
        var generation = accessGeneration;
        accountSyncReading = true;
        try
        {
            accountBridge ??= await JS.InvokeAsync<IJSObjectReference>("import", "./_content/IsisFlow.Infrastructure/account-bridge.js");
            var current = await accountBridge.InvokeAsync<JsonElement>("accountStatus");
            if (!accountMode || generation != accessGeneration) return;
            if (!current.TryGetProperty("active", out var activeAccount) || !activeAccount.GetBoolean()) { accountSyncStatus = "A sessão da conta foi encerrada. Entre novamente para conferir a sincronização."; return; }
            var pending = current.GetProperty("pending").GetInt32();
            var offline = current.TryGetProperty("offline", out var mode) && mode.GetBoolean();
            var failed = current.TryGetProperty("syncFailed", out var failure) && failure.GetBoolean();
            accountSyncStatus = offline ? $"Cópia offline neste aparelho. {pending} operações aguardam envio; entre com internet para sincronizar."
                : failed ? $"Salvo neste aparelho. {pending} operações pendentes. A sincronização não foi confirmada; confira a conexão ou um possível conflito."
                : pending > 0 ? $"Salvo neste aparelho. {pending} operações aguardam sincronização antes de aparecer em outro dispositivo."
                : "Registros sincronizados com sua conta. Fotografias permanecem neste aparelho.";
        }
        catch (JSException)
        {
            if (accountMode && generation == accessGeneration) accountSyncStatus = "Não foi possível conferir a sincronização. Preserve este aparelho e consulte Conta e sincronização.";
        }
        finally { accountSyncReading = false; }
    }
    private string password = "", confirmation = "", error = "", message = "", search = "", filter = "", special = "";
    private string offlineStatus = "Preparação offline em andamento", lastBackup = "Ainda não registrado";
    private ModuleSpec? active;
    private ClinicEntry? editing, patientHistory, stockBatch, documentTemplate;
    private string rectificationReason = "", stockReason = "", stockType = "Ajuste";
    private bool backupOverdue = true, backupExported;
    private bool BackupDueToday => lastBackupAt is not { } saved || ClinicClock.InSaoPaulo(saved).Date != ClinicClock.Today;
    private DateTimeOffset? lastBackupAt;
    private decimal stockChange;
    private string backupJson = "", backupPassword = "", backupPreview = "", restoreConfirmation = "", storageInfo = "", reportStore = "FinancialTransactions";
    private DateTime periodFrom = new(ClinicClock.Today.Year, ClinicClock.Today.Month, 1), periodTo = ClinicClock.Today;
    private DotNetObjectReference<ClinicApp>? reference;
    private ClinicEntry? paymentEntry;
    private ClinicEntry? quickPatient, contactPatient;
    private string contactContext = "";
    private string documentInitialPatient = "";
    private decimal paymentAmount, paymentFee;
    private string paymentMethod = "Pix", paymentReason = "";
    private bool financePeriodEnabled;
    private string financeCategory = "", financePatient = "", financeProcedure = "";
    private string Title => active?.Title ?? special switch { "backup" => "Backup e segurança", "photos" => "Fotografias e evolução", "mapping" => "Planejamento facial", "reports" => "Relatórios", "plans" => "Planos de tratamento", _ => "Visão geral" };
    private string statusFilter = "", sortOrder = "recent";
    private string PagePurpose => HelpContent.Find(active?.Store ?? (special == "" ? "home" : special)).Purpose;
    private string NewEntryLabel => active?.Store switch { "Settings" => "Configurar clínica", "Tasks" => "Nova tarefa", _ => $"Novo {active?.Singular}" };
    private IEnumerable<ClinicEntry> Upcoming => State.Rows("Appointments")
        .Where(row => DateTime.TryParse(row["date"], out var date) && date >= ClinicClock.Now && row["status"] is not "Cancelado" and not "Concluído" and not "Bloqueado" and not "Não compareceu")
        .OrderBy(row => row["date"]).Take(6);
    private IEnumerable<ClinicEntry> VisibleRows
    {
        get
        {
            var rows = State.Rows(active!.Store).Where(row => row["system"] != "guard" && Match(row, filter)
                && (statusFilter == "" || row["status"] == statusFilter)
                && (active.Store != "FinancialTransactions" || MatchFinance(row)));
            return sortOrder == "name" ? rows.OrderBy(RowName, StringComparer.CurrentCultureIgnoreCase) : rows.OrderByDescending(row => row.UpdatedAt);
        }
    }
    private int searchCount = 25;
    private void ResetSearchCount() => searchCount = 25;
    private void ClearFilters() { filter = statusFilter = financeCategory = financePatient = financeProcedure = ""; financePeriodEnabled = false; }
    private void QuickCreate(string store) { Navigate(Modules.All.Single(module => module.Store == store)); NewEntry(); }
    private void OpenUpcoming(ClinicEntry row) { Navigate(Modules.All.Single(module => module.Store == "Appointments")); Edit(row); }
    private IEnumerable<ClinicEntry> PeriodMoney => FilterPeriod(State.Rows("FinancialTransactions"));
    protected override async Task OnInitializedAsync()
    {
        try
        {
            exists = (await State.Vault.StatusAsync()).Exists;
            accountBridge ??= await JS.InvokeAsync<IJSObjectReference>("import", "./_content/IsisFlow.Infrastructure/account-bridge.js");
            if (await accountBridge.InvokeAsync<bool>("resumeAccount")) await AccountOpened();
        }
        catch { error = "Armazenamento indisponível. Verifique se o navegador permite salvar dados neste dispositivo."; }
        loading = false;
    }
    private bool visitEditorVisible;

    protected override async Task OnAfterRenderAsync(bool firstRender)
    {
        if (!firstRender)
        {
            var visitOpen = unlocked && active?.Store == "Appointments" && editing is not null;
            if (OperatingSystem.IsBrowser() && visitOpen != visitEditorVisible)
            {
                visitEditorVisible = visitOpen;
                await JS.InvokeVoidAsync("isisUi.visitFocus", visitOpen);
            }
            if (accountMode && accountSyncNeedsRefresh && !accountSyncReading)
            {
                accountSyncNeedsRefresh = false;
                await ReadAccountSyncStatus();
                StateHasChanged();
            }
            return;
        }
        try { publicBrand = await JS.InvokeAsync<IsisFlow.Domain.ClinicBrand>("isisPublicBrand.get"); publicBrand.Validate(); }
        catch (Exception exception) when (exception is JSException or DomainException) { publicBrand = IsisFlow.Domain.ClinicBrand.CreateIsisDefault(Guid.Parse("8e668fc1-0679-4a3a-b516-73faf61e9d16")); }
        reference = DotNetObjectReference.Create(this);
        await JS.InvokeVoidAsync("isisUi.connect", reference);
        offlineStatus = await JS.InvokeAsync<string>("isisUi.offlineStatus");
        StateHasChanged();
    }
    private async Task Run(Func<Task> action)
    {
        if (busy) return;
        busy = true; error = ""; message = "";
        try { await action(); }
        catch (Exception exception) when (exception is JSException or DomainException or InvalidOperationException or IOException)
        { error = exception is DomainException ? exception.Message : "Não foi possível concluir. Verifique os campos, a senha e o espaço disponível e tente novamente."; }
        finally { busy = false; await ReadAccountSyncStatus(); }
    }
    private Task PrepareOffline() => Run(async () =>
    {
        offlineStatus = await JS.InvokeAsync<string>("isisUi.prepareOffline");
        message = "Acesso offline preparado. Seus dados foram preservados.";
    });
    private Task Unlock() => Run(async () =>
    {
        if (!exists)
        {
            if (password != confirmation) throw new DomainException("As senhas precisam ser iguais.");
            await State.Vault.CreateAsync(password);
        }
        else await State.Vault.UnlockAsync(password);
        password = confirmation = "";
        await State.LoadAsync(); exists = unlocked = true;
        await ApplyBrand();
        await State.Vault.SetIdleTimeoutAsync(ClinicPreferences.IdleMinutes(State.Profile));
        await ReadBackupMetadata();
        offlineStatus = await JS.InvokeAsync<string>("isisUi.offlineStatus");
    });
    private async Task ReadBackupMetadata()
    {
        var storage = await State.Vault.StorageAsync();
        lastBackupAt = DateTimeOffset.TryParse(storage.LastExternalBackup, out var confirmed) ? confirmed : null;
        lastBackup = lastBackupAt.HasValue ? ClinicClock.InSaoPaulo(lastBackupAt.Value).ToString("dd/MM/yyyy HH:mm") : "Ainda não registrado";
        backupOverdue = !lastBackupAt.HasValue || DateTimeOffset.UtcNow - lastBackupAt.Value >= TimeSpan.FromDays(ClinicPreferences.BackupDays(State.Profile));
    }
    private Task ApplyBrand(bool restorePreference = true) => JS.InvokeVoidAsync("isisUi.applyBrand", new
    {
        appName = State.AppName,
        clinicName = State.ClinicName,
        preset = Branding.Preset(State.Profile),
        accent = Branding.Accent(State.Profile),
        mode = Branding.Mode(State.Profile),
        logo = State.Profile?["logo"] ?? "",
        scope = State.Profile?.Id ?? "legacy"
    }, restorePreference).AsTask();
    private async Task Lock() { await State.Vault.LockAsync(); await VaultLocked(); }
    [JSInvokable]
    public Task VaultLocked()
    {
        mapPhotoId = "";
        accountMode = false; accessGeneration++;
        accountSyncStatus = "Conferindo a sincronização…"; accountSyncNeedsRefresh = false;
        completedVisit = null; draftNotice = ""; State.Clear(); unlocked = false; editing = patientHistory = stockBatch = documentTemplate = paymentEntry = quickPatient = contactPatient = null;
        backupJson = backupPassword = backupPreview = restoreConfirmation = search = filter = password = confirmation = "";
        backupExported = false;
        return InvokeAsync(StateHasChanged);
    }
    private string mapPhotoId = "";
    private async Task MapPhoto(ClinicEntry photo)
    {
        await OpenSpecial("mapping");
        mapPhotoId = photo.Id;
    }
    private void Navigate(ModuleSpec? module) { mapPhotoId = ""; completedVisit = null; draftNotice = ""; active = module; special = error = message = search = ""; ClearFilters(); sortOrder = "recent"; accountSyncNeedsRefresh = accountMode; }
    private async Task OpenSpecial(string page)
    {
        Navigate(null); special = page;
        if (page == "backup") await Run(async () => { var storage = await State.Vault.StorageAsync(); storageInfo = $"Espaço utilizado {storage.Usage / 1048576m:N1} MB de {storage.Quota / 1048576m:N0} MB disponíveis para esta origem."; });
    }
    private bool Match(ClinicEntry row, string term) => term == "" || row.Fields.Values.Any(value => WorkspacePresentation.Matches(value, term))
        || WorkspacePresentation.Matches(State.Name("Patients", row["patient"]), term)
        || WorkspacePresentation.Matches(State.Name("Procedures", row["procedure"]), term);
    private bool MatchFinance(ClinicEntry row)
    {
        var procedure = row["procedure"] != "" ? row["procedure"] : State.Rows("Appointments").SingleOrDefault(appointment => appointment.Id == row["appointment"])?["procedure"] ?? "";
        return (financeCategory == "" || row["category"] == financeCategory)
            && (financePatient == "" || row["patient"] == financePatient)
            && (financeProcedure == "" || procedure == financeProcedure)
            && (!financePeriodEnabled || (DateTime.TryParse(row["date"], out var date) && date.Date >= periodFrom.Date && date.Date <= periodTo.Date));
    }
    private static string Currency(decimal amount) => amount.ToString("C2", CultureInfo.GetCultureInfo("pt-BR"));
    private static string DisplayDate(string value) => DateTime.TryParse(value, out var date) ? date.ToString("dd/MM/yyyy HH:mm") : value;
    private string RowName(ClinicEntry row) => row["name"] != "" ? row["name"] : row["patient"] != "" ? State.Name("Patients", row["patient"]) : "Bloqueio de horário";
    private static string DateLabel(string value) => DateTime.TryParse(value, out var date) ? date.ToString("dd/MM/yyyy") : "Não informada";
    private string RowDetails(ClinicEntry row) => active?.Store switch
    {
        "Patients" => string.Join(" · ", new[] { row["email"], row["city"], row["region"] }.Where(value => value != "")) is { Length: > 0 } contact ? contact : "Contato no cadastro",
        "Procedures" => $"{Currency(row.Number("price"))} · {row["duration"]} min",
        "Quotes" => $"{Currency(row.Number("total"))} · Validade {DateLabel(row["validUntil"])}",
        "FinancialTransactions" => $"{Currency(row.Number("amount"))} · Vence {DateLabel(row["date"])} · Pago {Currency(row.Number("paid"))}",
        "Products" => $"{row["unit"]} · Estoque mínimo {row["minimum"]}",
        "ProductBatches" => $"{State.Name("Products", row["product"])} · Saldo {StockBalance(row.Id)} · Validade {DateLabel(row["expires"])}",
        "Suppliers" => string.Join(" · ", new[] { row["email"], row["contact"] }.Where(value => value != "")),
        "Appointments" => $"{DisplayDate(row["date"])} · {State.Name("Procedures", row["procedure"])}",
        "ClinicalRecords" or "Tasks" => DateLabel(row["date"]),
        "Settings" => row["professional"],
        _ => row["category"]
    };
    private ClinicEntry? completedVisit;
    private string draftNotice = "";
    private Task Checkpoint() => Run(async () =>
    {
        var draft = editing!.Copy();
        draft["status"] = "Rascunho";
        await State.SaveAsync("ClinicalRecords", draft);
        draftNotice = $"Rascunho salvo às {ClinicClock.Now:HH:mm:ss}";
    });
    private void ScheduleReturn()
    {
        var visit = completedVisit!;
        var appointment = State.Rows("Appointments").Single(x => x.Id == visit["appointment"]);
        QuickCreate("Appointments");
        editing!["patient"] = visit["patient"];
        editing["procedure"] = appointment["procedure"];
        editing["duration"] = appointment["duration"];
        editing["date"] = DateTime.TryParse(visit["return"], out var date) ? date.ToString("yyyy-MM-dd") + "T09:00" : "";
        editing["originVisit"] = visit.Id;
    }
    private void NewEntry()
    {
        if (active?.Store == "Settings" && State.Profile is not null) { Edit(State.Profile); return; }
        editing = new(); rectifying = false; error = "";
        foreach (var field in active!.Fields.Where(f => f.Type == "select")) editing[field.Key] = field.Options?.FirstOrDefault() ?? "";
        editing["date"] = active.Store == "Appointments" ? ClinicClock.Now.ToString("yyyy-MM-ddTHH:mm") : ClinicClock.Today.ToString("yyyy-MM-dd");
        editing["duration"] = "30"; editing["installments"] = "1"; editing["splitCount"] = "1"; editing["professional"] = State.Professional;
    }
    private void Edit(ClinicEntry entry) { draftNotice = ""; editing = entry.Copy(); rectifying = active?.Store == "ClinicalRecords" && entry["status"] == "Finalizado"; rectificationReason = ""; error = ""; }
    private void CloseEditor() { editing = quickPatient = null; error = ""; }
    private Task SaveQuickPatient() => Run(async () =>
    {
        quickPatient!["status"] = "Ativo"; quickPatient["contact"] = "Não";
        await State.SaveAsync("Patients", quickPatient); editing!["patient"] = quickPatient.Id; quickPatient = null; message = "Paciente cadastrado e selecionado.";
    });
    private void OpenContact(ClinicEntry row)
    {
        contactPatient = State.Rows("Patients").SingleOrDefault(patient => patient.Id == row["patient"]);
        if (contactPatient is null) { error = "Este registro não possui paciente."; return; }
        contactContext = active?.Store == "Appointments" ? $"Podemos confirmar seu horário em {DisplayDate(row["date"])}?" : "Podemos conversar sobre seu acompanhamento?";
    }
    private Task SaveEntry() => Run(async () =>
    {
        if (brandingBusy) throw new DomainException("Aguarde a preparação do logotipo antes de salvar.");
        var row = editing!; var store = active!.Store;
        if (store == "Appointments" && row["status"] != "Bloqueado" && (row["patient"] == "" || row["procedure"] == "")) throw new DomainException("Selecione paciente e procedimento.");
        if (store == "FinancialTransactions" && (row.Number("paid") < 0 || row.Number("paid") > row.Number("amount") || row.Number("fee") > row.Number("paid"))) throw new DomainException("Pagamento deve estar entre zero e o valor total. Taxas não podem superar o valor pago.");
        State.Validate(store, row);
        if (rectifying)
        {
            if (string.IsNullOrWhiteSpace(rectificationReason)) throw new DomainException("Informe a justificativa da retificação.");
            var original = State.Rows(store).Single(r => r.Id == row.Id).Copy(); original.Id = Guid.NewGuid().ToString(); original["recordId"] = row.Id; original["reason"] = rectificationReason;
            row["patient"] = original["patient"]; row["appointment"] = original["appointment"]; row["date"] = original["date"]; row.CreatedAt = original.CreatedAt;
            row["consumptions"] = original["consumptions"]; row["actualCost"] = original["actualCost"];
            row["attachments"] = original["attachments"];
            row["status"] = "Finalizado"; row.UpdatedAt = DateTimeOffset.UtcNow;
            await State.Vault.CommitAsync([new("ClinicalRecordRevisions", original.Id, original), new(store, row.Id, row)]);
            await State.LoadAsync();
        }
        else if (store is "ConsentTemplates" or "AnamnesisTemplates" && State.Rows(store).Any(template => template.Id == row.Id))
        {
            var previous = State.Rows(store).Single(template => template.Id == row.Id).Copy(); previous["status"] = "Versão anterior";
            row.Id = Guid.NewGuid().ToString(); row["previousVersion"] = previous.Id; row["version"] = (Math.Max(1, previous.Number("version")) + 1).ToString(CultureInfo.InvariantCulture);
            await State.Vault.CommitAsync([new(store, previous.Id, previous), new(store, row.Id, row)]); await State.LoadAsync();
        }
        else if (store == "ClinicalRecords" && row["status"] == "Finalizado")
        {
            var consumed = ClinicalConsumption.Read(row);
            row["actualCost"] = ClinicalConsumption.Validate(State, consumed, DateOnly.Parse(row["date"])).ToString(CultureInfo.InvariantCulture);
            var changes = new List<VaultMutation> { new(store, row.Id, row) };
            foreach (var group in consumed.GroupBy(item => item.BatchId))
            {
                var batch = State.Rows("ProductBatches").Single(batch => batch.Id == group.Key).Copy(); batch.UpdatedAt = DateTimeOffset.UtcNow;
                var movement = new ClinicEntry(); movement["batch"] = batch.Id; movement["quantity"] = (-group.Sum(item => item.Quantity)).ToString(CultureInfo.InvariantCulture);
                movement["patient"] = row["patient"]; movement["clinicalRecord"] = row.Id; movement["appointment"] = row["appointment"]; movement["reason"] = "Consumo no atendimento"; movement["cost"] = batch["cost"];
                changes.Add(new("ProductBatches", batch.Id, batch)); changes.Add(new("InventoryMovements", movement.Id, movement));
            }
            var appointment = State.Rows("Appointments").SingleOrDefault(a => a.Id == row["appointment"]);
            if (appointment is not null)
            {
                var completed = appointment.Copy(); completed["return"] = row["return"]; completed["status"] = "Concluído";
                changes.Add(new("Appointments", completed.Id, completed));
                if (appointment.Number("amount") > 0 && !State.Rows("FinancialTransactions").Any(f => f["appointment"] == appointment.Id))
                {
                    var charge = new ClinicEntry { Id = appointment.Id }; charge["appointment"] = appointment.Id; charge["patient"] = row["patient"]; charge["name"] = "Atendimento · " + State.Name("Procedures", appointment["procedure"]); charge["type"] = "Receita"; charge["amount"] = appointment["amount"]; charge["paid"] = "0"; charge["date"] = ClinicClock.Today.ToString("yyyy-MM-dd");
                    charge["procedure"] = appointment["procedure"];
                    changes.Add(new("FinancialTransactions", charge.Id, charge));
                }
            }
            await State.Vault.CommitAsync(changes); await State.LoadAsync();
            completedVisit = appointment is null ? null : row;
        }
        else if (store == "Quotes" && row["status"] == "Aprovado")
        {
            var existingPlan = State.Rows("TreatmentPlans").SingleOrDefault(plan => plan.Id == row.Id);
            if (existingPlan is not null && existingPlan["lines"] != row["lines"] && existingPlan["completedQuantities"] != "") throw new DomainException("Este plano já possui realizações. Preserve seus procedimentos e crie outro orçamento para adicionar tratamentos.");
            var plan = row.Copy(); plan["quoteId"] = row.Id; plan["status"] = "Pendente";
            if (existingPlan is not null) { plan["completedQuantities"] = existingPlan["completedQuantities"]; plan["status"] = existingPlan["status"]; }
            await State.Vault.CommitAsync([new(store, row.Id, row), new("TreatmentPlans", plan.Id, plan)]); await State.LoadAsync();
        }
        else if (store == "FinancialTransactions" && !State.Rows(store).Any(existing => existing.Id == row.Id))
        {
            var installments = FinancialInstallments.Create(row);
            var changes = installments.Select(installment => new VaultMutation(store, installment.Id, installment)).ToList();
            var audit = new ClinicEntry(); audit["action"] = "Parcelamento financeiro criado"; audit["recordId"] = row.Id;
            changes.Add(new("AuditEvents", audit.Id, audit));
            await State.Vault.CommitAsync(changes); await State.LoadAsync();
        }
        else await State.SaveAsync(store, row);
        if (store == "Settings")
        {
            await ApplyBrand(false);
            await State.Vault.SetIdleTimeoutAsync(ClinicPreferences.IdleMinutes(row));
            await ReadBackupMetadata();
        }
        editing = null; message = "Registro salvo no cofre local.";
    });
    private void OpenTemplateLibrary(string store) => Navigate(Modules.All.Single(module => module.Store == store));
    private void StartTemplateDraft(ClinicEntry template)
    {
        NewEntry();
        foreach (var field in template.Fields) editing![field.Key] = field.Value;
    }
    private void OpenPatient(ClinicEntry patient) => patientHistory = patient;
    private void UsePatientTemplate(ClinicEntry template)
    {
        PrepareDocument(template);
        if (documentTemplate is null || patientHistory is null) return;
        documentInitialPatient = patientHistory.Id;
        patientHistory = null;
    }
    private Task ExportPatient() => Run(async () =>
    {
        var patient = patientHistory!;
        var related = State.Data.ToDictionary(pair => pair.Key, pair => pair.Value.Where(row => row["patient"] == patient.Id || (pair.Key == "Patients" && row.Id == patient.Id)).ToArray());
        if (await JS.InvokeAsync<bool>("confirm", "Exportar dados pessoais em arquivo sem criptografia para este dispositivo?")) await State.Vault.DownloadAsync("paciente.json", JsonSerializer.Serialize(related), "application/json");
    });
    private bool IsBlocked(string id) => State.Rows("Appointments").Find(row => row.Id == id)?["status"] == "Bloqueado";
    private Task CancelAppointment(string id) => Run(async () =>
    {
        var blocked = IsBlocked(id);
        if (!await JS.InvokeAsync<bool>("confirm", blocked ? "Remover este bloqueio e liberar o horário?" : "Cancelar este agendamento e liberar o horário? O registro ficará no histórico."))
            return;

        await State.CancelAppointmentAsync(id);
        CloseEditor();
        message = blocked ? "Bloqueio removido. O horário está livre." : "Agendamento cancelado. O horário está livre.";
    });

    private Task StartAppointment(ClinicEntry appointment) => Run(async () =>
    {
        if (appointment["status"] is not "Agendado" and not "Confirmado" and not "Em atendimento") throw new DomainException("Este agendamento não pode iniciar um novo atendimento.");
        var existing = State.Rows("ClinicalRecords").SingleOrDefault(record => record["appointment"] == appointment.Id);
        if (existing is not null) { Navigate(Modules.All.Single(m => m.Store == "ClinicalRecords")); Edit(existing); return; }
        appointment = appointment.Copy(); appointment["status"] = "Em atendimento"; await State.SaveAsync("Appointments", appointment);
        Navigate(Modules.All.Single(m => m.Store == "ClinicalRecords")); NewEntry(); editing!.Id = appointment.Id; editing["patient"] = appointment["patient"]; editing["appointment"] = appointment.Id;
        editing["performedProcedure"] = State.Name("Procedures", appointment["procedure"]);
        var procedure = State.Rows("Procedures").Find(x => x.Id == appointment["procedure"]);
        editing["return"] = appointment["return"];
        if (editing["return"] == "" && int.TryParse(procedure?["returnDays"], out var days) && days is > 0 and <= 3650)
            editing["return"] = ClinicClock.Today.AddDays(days).ToString("yyyy-MM-dd");
    });
    private decimal StockBalance(string batchId) => State.Rows("InventoryMovements").Where(row => row["batch"] == batchId).Sum(row => row.Number("quantity"));
    private void MoveStock(ClinicEntry batch) { stockBatch = batch; stockChange = 0; stockReason = ""; stockType = "Ajuste"; }
    private Task SaveMovement() => Run(async () =>
    {
        var change = ClinicPreferences.StockChange(stockType, stockChange);
        if (change + StockBalance(stockBatch!.Id) < 0 || stockReason.Trim() == "") throw new DomainException("Informe quantidade e motivo. O saldo não pode ficar negativo.");
        var movement = new ClinicEntry(); movement["batch"] = stockBatch.Id; movement["quantity"] = change.ToString(CultureInfo.InvariantCulture); movement["reason"] = stockReason; movement["type"] = stockType;
        // Rewriting the batch makes concurrent stock movements conflict atomically.
        var batch = stockBatch.Copy(); batch.UpdatedAt = DateTimeOffset.UtcNow;
        await State.Vault.CommitAsync([new("ProductBatches", batch.Id, batch), new("InventoryMovements", movement.Id, movement)]);
        await State.LoadAsync(); stockBatch = null; message = "Movimentação registrada.";
    });
    private Task ToggleTheme() => JS.InvokeVoidAsync("isisUi.toggleTheme").AsTask();
    private void OpenPayment(ClinicEntry entry) { paymentEntry = entry.Copy(); paymentAmount = paymentFee = 0; paymentReason = ""; }
    private Task SavePayment() => Run(async () =>
    {
        var entry = paymentEntry!.Copy(); var paid = Money.Round(entry.Number("paid") + paymentAmount);
        var fees = Money.Round(entry.Number("fee") + paymentFee);
        if (paymentAmount == 0 || paid < 0 || paid > entry.Number("amount") || (paymentAmount < 0 && string.IsNullOrWhiteSpace(paymentReason))) throw new DomainException("Valor inválido. Estornos exigem justificativa e não podem superar o total pago.");
        if (fees < 0 || fees > paid || (paymentAmount > 0 && (paymentFee < 0 || paymentFee > paymentAmount)) || (paymentAmount < 0 && (paymentFee > 0 || paymentFee < paymentAmount))) throw new DomainException("Revise as taxas. Em estornos, informe taxas devolvidas como valor negativo. O saldo de taxas deve estar entre zero e o valor pago.");
        var payment = new ClinicEntry(); payment["transaction"] = entry.Id; payment["amount"] = Money.Round(paymentAmount).ToString(CultureInfo.InvariantCulture); payment["method"] = paymentMethod; payment["reason"] = paymentReason;
        payment["fee"] = Money.Round(paymentFee).ToString(CultureInfo.InvariantCulture);
        entry["fee"] = fees.ToString(CultureInfo.InvariantCulture);
        entry["paid"] = paid.ToString(CultureInfo.InvariantCulture); entry.UpdatedAt = DateTimeOffset.UtcNow;
        await State.Vault.CommitAsync([new("FinancialTransactions", entry.Id, entry), new("PaymentInstallments", payment.Id, payment)]);
        await State.LoadAsync(); paymentEntry = null; message = "Movimentação financeira registrada.";
    });
    private Task ExportBackup() => Run(async () =>
    {
        backupExported = false;
        var content = await State.Vault.ExportBackupAsync();
        await State.Vault.DownloadAsync("backup-clinica.isisbackup", content, "application/json");
        backupExported = true;
        message = "Arquivo disponibilizado. Confirme após conferir a cópia no iCloud Drive.";
    });
    private Task ConfirmBackup() => Run(async () =>
    {
        await State.Vault.ConfirmBackupSavedAsync();
        backupExported = false;
        await ReadBackupMetadata();
        message = "Confirmação registrada.";
    });
    private Task ReadBackup(InputFileChangeEventArgs args) => Run(async () => { using var reader = new StreamReader(args.File.OpenReadStream(128 * 1024 * 1024)); backupJson = await reader.ReadToEndAsync(); backupPreview = ""; });
    private Task PreviewBackup() => Run(async () => { var preview = await State.Vault.PreviewBackupAsync(backupJson, backupPassword); backupPreview = $"Backup de {ClinicClock.InSaoPaulo(DateTimeOffset.Parse(preview.CreatedAt, CultureInfo.InvariantCulture)):dd/MM/yyyy HH:mm}. {preview.Records} registros. Versão {preview.SchemaVersion}."; });
    private Task RestoreBackup() => Run(async () => { await State.Vault.RestoreBackupAsync(backupJson, backupPassword, restoreConfirmation); await VaultLocked(); exists = true; });
    private void PrepareDocument(ClinicEntry template)
    {
        if (template["status"] != "Aprovado" && !StandardTemplates.IsFacialIntake(template))
        {
            error = "O modelo precisa ser revisado e aprovado pela profissional.";
            return;
        }
        documentTemplate = template.Copy(); documentInitialPatient = "";
    }
    private void AssociatedConsent(ClinicEntry appointment)
    {
        var procedure = State.Rows("Procedures").SingleOrDefault(row => row.Id == appointment["procedure"]);
        var template = State.Rows("ConsentTemplates").SingleOrDefault(row => row.Id == procedure?["consent"]);
        if (template is null) { error = "Associe um modelo de consentimento aprovado ao procedimento."; return; }
        PrepareDocument(template); documentInitialPatient = appointment["patient"];
    }
    private void DocumentSaved()
    {
        documentTemplate = null;
        message = "Documento assinado e histórico de respostas salvos no cofre local.";
    }
    private IEnumerable<ClinicEntry> FilterPeriod(IEnumerable<ClinicEntry> rows) => rows.Where(row => !DateTime.TryParse(row["date"], out var date) || date.Date >= periodFrom.Date && date.Date <= periodTo.Date);
    private Task ExportCsv() => Run(async () =>
    {
        var module = Modules.All.Single(m => m.Store == reportStore);
        static string Csv(string value) => "\"" + (value.TrimStart().StartsWith('=') || value.TrimStart().StartsWith('+') || value.TrimStart().StartsWith('-') || value.TrimStart().StartsWith('@') ? "'" : "") + value.Replace("\"", "\"\"") + "\"";
        var lines = new List<string> { string.Join(';', module.Fields.Select(f => Csv(f.Label))) };
        lines.AddRange(FilterPeriod(State.Rows(reportStore)).Select(row => string.Join(';', module.Fields.Select(f => Csv(row[f.Key])))));
        await State.Vault.DownloadAsync("relatorio.csv", "\uFEFF" + string.Join("\r\n", lines), "text/csv;charset=utf-8");
    });
    private Task PrintReport() => JS.InvokeVoidAsync("isisUi.printDocument", "Relatório", string.Join("\n\n", FilterPeriod(State.Rows(reportStore)).Select(r => string.Join("\n", r.Fields.Select(f => $"{f.Key}: {f.Value}")))), "", "").AsTask();
    private Task PrintEntry() => Run(async () =>
    {
        var entry = editing!;
        if (active!.Store == "ConsentTemplates")
        {
            await JS.InvokeVoidAsync("isisPdf.template", entry["name"], entry["body"]);
            return;
        }
        if (active!.Store != "Quotes")
        {
            await JS.InvokeVoidAsync("isisUi.printDocument", active.Title, string.Join("\n\n", active.Fields.Select(field => $"{field.Label}\n{entry[field.Key]}")), "", "");
            return;
        }
        State.Validate("Quotes", entry);
        var lines = QuoteCalculation.Read(entry).Select(line => $"{line.Name}\n{line.Quantity} × {Currency(line.UnitPrice)}  |  Subtotal {Currency(Money.Total(line.Quantity, line.UnitPrice, 0))}");
        var installments = Money.Split(entry.Number("total"), (int)entry.Number("installments"));
        var summary = string.Join("\n\n", new[]
        {
            $"{State.ClinicName}\nPaciente: {State.Name("Patients", entry["patient"])}\nValidade: {DisplayDate(entry["validUntil"]).Split(' ')[0]}",
            string.Join("\n\n", lines),
            $"Valor bruto: {Currency(entry.Number("amount"))}\nDesconto: {Currency(entry.Number("discount"))}\nTotal: {Currency(entry.Number("total"))}",
            $"Pagamento: {string.Join(" · ", installments.Select(Currency))}\n{entry["conditions"]}",
            entry["notes"]
        }.Where(section => !string.IsNullOrWhiteSpace(section)));
        await JS.InvokeVoidAsync("isisPdf.quote", entry["name"], summary);
    });
    public async ValueTask DisposeAsync()
    {
        reference?.Dispose(); await State.Vault.DisposeAsync();
        if (accountBridge is not null) { try { await accountBridge.DisposeAsync(); } catch (JSDisconnectedException) { } }
    }
}
