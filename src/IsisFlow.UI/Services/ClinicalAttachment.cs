using System.Security.Cryptography;
using System.Text.Json;
using IsisFlow.Domain;

namespace IsisFlow.UI.Services;

public sealed record ClinicalAttachment(string Id, string Name, string Mime, int Size, string DataUrl, string Sha256, DateTimeOffset AddedAt);

public static class ClinicalAttachmentData
{
    public const int MaximumBytes = 12 * 1024 * 1024;

    public static ClinicalAttachment Create(string filename, string suppliedMime, byte[] bytes)
    {
        if (bytes.Length == 0 || bytes.Length > MaximumBytes) throw new DomainException("O anexo precisa ter entre 1 byte e 12 MB.");
        var detectedMime = Detect(bytes);
        if (suppliedMime != detectedMime) throw new DomainException("O conteúdo do arquivo não corresponde ao tipo informado. Use PDF, JPEG ou PNG.");
        var cleanName = new string(filename.Replace('\\', '/').Split('/').Last().Where(character => !char.IsControl(character)).Take(160).ToArray());
        if (string.IsNullOrWhiteSpace(cleanName)) cleanName = "anexo";
        var extension = detectedMime switch { "application/pdf" => ".pdf", "image/png" => ".png", _ => ".jpg" };
        cleanName = Path.GetFileNameWithoutExtension(cleanName) + extension;
        return new(Guid.NewGuid().ToString(), cleanName, detectedMime, bytes.Length,
            $"data:{detectedMime};base64,{Convert.ToBase64String(bytes)}", Convert.ToHexString(SHA256.HashData(bytes)), DateTimeOffset.UtcNow);
    }

    public static List<ClinicalAttachment> Read(ClinicEntry entry)
    {
        if (entry["attachments"] == "") return [];
        try
        {
            var items = JsonSerializer.Deserialize<List<ClinicalAttachment>>(entry["attachments"]) ?? [];
            if (items.Any(item => item is null || string.IsNullOrWhiteSpace(item.Name) || item.DataUrl is null || item.Mime is null || item.Sha256 is null))
                throw new DomainException("A lista de anexos está inválida. Preserve o registro e verifique o backup.");
            return items;
        }
        catch (JsonException) { throw new DomainException("A lista de anexos está inválida. Preserve o registro e verifique o backup."); }
    }

    public static byte[] Verify(ClinicalAttachment attachment)
    {
        var prefix = $"data:{attachment.Mime};base64,";
        if (attachment.DataUrl.Length > MaximumBytes * 1.4 || !attachment.DataUrl.StartsWith(prefix, StringComparison.Ordinal))
            throw new DomainException("Formato de anexo inválido.");
        byte[] bytes;
        try { bytes = Convert.FromBase64String(attachment.DataUrl[prefix.Length..]); }
        catch (FormatException) { throw new DomainException("Conteúdo do anexo inválido."); }
        if (bytes.Length != attachment.Size || bytes.Length > MaximumBytes || Detect(bytes) != attachment.Mime || Convert.ToHexString(SHA256.HashData(bytes)) != attachment.Sha256)
            throw new DomainException("O anexo falhou na verificação de integridade.");
        return bytes;
    }

    private static string Detect(byte[] bytes)
    {
        if (bytes.AsSpan().StartsWith("%PDF-"u8)) return "application/pdf";
        if (bytes.AsSpan().StartsWith(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 })) return "image/png";
        if (bytes.AsSpan().StartsWith(new byte[] { 255, 216, 255 })) return "image/jpeg";
        throw new DomainException("O arquivo deve conter um PDF, JPEG ou PNG válido.");
    }
}
