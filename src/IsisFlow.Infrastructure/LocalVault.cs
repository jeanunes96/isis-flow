using Microsoft.JSInterop;
using System.Text.Json;

namespace IsisFlow.Infrastructure;

public sealed record VaultStatus(bool Exists, bool Unlocked, int SchemaVersion, long Revision);
public sealed record VaultMutation(string Store, string Id, object? Value, bool Delete = false, long? ExpectedVersion = null);
public sealed record BackupPreview(int SchemaVersion, string CreatedAt, int Records, Dictionary<string, int> Counts);
public sealed record StorageStatus(long Usage, long Quota, bool Persisted, string? LastExternalBackup);

/// <summary>Browser-local storage. Encryption keys never cross the JavaScript boundary.</summary>
public sealed class LocalVault(IJSRuntime js) : IAsyncDisposable
{
    private readonly SemaphoreSlim moduleGate = new(1, 1);
    private IJSObjectReference? module;

    private async Task<IJSObjectReference> ModuleAsync(CancellationToken cancellationToken)
    {
        await moduleGate.WaitAsync(cancellationToken);
        try
        {
            module ??= await js.InvokeAsync<IJSObjectReference>("import", cancellationToken,
                "./_content/IsisFlow.Infrastructure/account-bridge.js");
            return module;
        }
        finally { moduleGate.Release(); }
    }

    private async Task<T> CallAsync<T>(string name, CancellationToken cancellationToken, params object?[] args)
    {
        var target = await ModuleAsync(cancellationToken);
        return await target.InvokeAsync<T>(name, cancellationToken, args);
    }

    private async Task CallVoidAsync(string name, CancellationToken cancellationToken, params object?[] args)
    {
        var target = await ModuleAsync(cancellationToken);
        await target.InvokeVoidAsync(name, cancellationToken, args);
    }

    public Task<VaultStatus> StatusAsync(CancellationToken cancellationToken = default) =>
        CallAsync<VaultStatus>("status", cancellationToken);
    public Task CreateAsync(string password, CancellationToken cancellationToken = default) =>
        CallVoidAsync("create", cancellationToken, password);
    public Task UnlockAsync(string password, CancellationToken cancellationToken = default) =>
        CallVoidAsync("unlock", cancellationToken, password);
    public Task LockAsync(CancellationToken cancellationToken = default) =>
        CallVoidAsync("lock", cancellationToken);
    public Task SetIdleTimeoutAsync(int minutes, CancellationToken cancellationToken = default) =>
        CallVoidAsync("setIdleTimeout", cancellationToken, minutes);
    public Task<T[]> GetAllAsync<T>(string store, CancellationToken cancellationToken = default) =>
        CallAsync<T[]>("getAll", cancellationToken, store);
    public Task<Dictionary<string, JsonElement[]>> GetSnapshotAsync(string[] stores, CancellationToken cancellationToken = default) =>
        CallAsync<Dictionary<string, JsonElement[]>>("getSnapshot", cancellationToken, (object)stores);
    public Task<T?> GetAsync<T>(string store, string id, CancellationToken cancellationToken = default) =>
        CallAsync<T?>("get", cancellationToken, store, id);
    public Task SaveAsync<T>(string store, string id, T value, CancellationToken cancellationToken = default) =>
        CommitAsync([new VaultMutation(store, id, value)], cancellationToken);
    public Task DeleteAsync(string store, string id, CancellationToken cancellationToken = default) =>
        CommitAsync([new VaultMutation(store, id, null, Delete: true)], cancellationToken);
    public Task CommitAsync(IReadOnlyList<VaultMutation> mutations, CancellationToken cancellationToken = default) =>
        CallVoidAsync("commit", cancellationToken, mutations);
    public Task<string> ExportBackupAsync(CancellationToken cancellationToken = default) =>
        CallAsync<string>("exportBackup", cancellationToken);
    public Task<BackupPreview> PreviewBackupAsync(string json, string password, CancellationToken cancellationToken = default) =>
        CallAsync<BackupPreview>("previewBackup", cancellationToken, json, password);
    public Task RestoreBackupAsync(string json, string password, string confirmation, CancellationToken cancellationToken = default) =>
        CallVoidAsync("restoreBackup", cancellationToken, json, password, confirmation);
    public Task ConfirmBackupSavedAsync(CancellationToken cancellationToken = default) =>
        CallVoidAsync("confirmBackupSaved", cancellationToken);
    public Task<StorageStatus> StorageAsync(CancellationToken cancellationToken = default) =>
        CallAsync<StorageStatus>("storage", cancellationToken);
    public Task<bool> RequestPersistentStorageAsync(CancellationToken cancellationToken = default) =>
        CallAsync<bool>("requestPersistentStorage", cancellationToken);
    public Task DownloadAsync(string filename, string content, string mime = "application/json", CancellationToken cancellationToken = default) =>
        CallVoidAsync("download", cancellationToken, filename, content, mime);

    public async ValueTask DisposeAsync()
    {
        if (module is not null)
        {
            try
            {
                await module.InvokeVoidAsync("lock");
                await module.DisposeAsync();
            }
            catch (JSDisconnectedException) { }
        }
        moduleGate.Dispose();
    }
}
