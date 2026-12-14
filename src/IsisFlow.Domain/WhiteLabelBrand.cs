using System.Buffers.Binary;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace IsisFlow.Domain;

/// <summary>
/// Explicit allowlist for publishable brand metadata. Never serialize a clinical Settings
/// record into this contract. Publication and authorization belong to application services.
/// </summary>
[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
public sealed record ClinicBrand
{
    public const int CurrentSchemaVersion = 1;
    public const int MaximumLogoBytes = 2 * 1024 * 1024;
    public const int MaximumLogoDimension = 2048;

    [JsonPropertyName("schemaVersion")] public int SchemaVersion { get; init; } = CurrentSchemaVersion;
    [JsonPropertyName("clinicId")] public Guid ClinicId { get; init; }
    [JsonPropertyName("appName")] public string AppName { get; init; } = "ISIS Flow";
    [JsonPropertyName("clinicName")] public string ClinicName { get; init; } = "ISIS VITALITÉ";
    [JsonPropertyName("preset")] public string Preset { get; init; } = "rose";
    [JsonPropertyName("accent")] public string Accent { get; init; } = "#9a4960";
    [JsonPropertyName("mode")] public string Mode { get; init; } = "system";
    [JsonPropertyName("logoDataUrl")] public string? LogoDataUrl { get; init; }
    [JsonPropertyName("logoDarkDataUrl")] public string? LogoDarkDataUrl { get; init; }

    public static ClinicBrand CreateIsisDefault(Guid clinicId)
    {
        var brand = new ClinicBrand { ClinicId = clinicId };
        brand.Validate();
        return brand;
    }

    public void Validate()
    {
        if (SchemaVersion != CurrentSchemaVersion || ClinicId == Guid.Empty)
            throw new DomainException("A configuração de marca possui versão ou clínica inválida.");
        WhiteLabelText.Validate(AppName, 60, "nome do aplicativo");
        WhiteLabelText.Validate(ClinicName, 120, "nome da clínica");
        if (Preset is not ("rose" or "blue" or "green" or "neutral"))
            throw new DomainException("Selecione um tema disponível.");
        if (Mode is not ("system" or "light" or "dark"))
            throw new DomainException("Selecione aparência automática, clara ou escura.");
        ValidateAccent(Accent);
        ValidateLogo(LogoDataUrl);
        ValidateLogo(LogoDarkDataUrl);
    }

    public static ClinicBrand ParsePublished(string json)
    {
        if (string.IsNullOrWhiteSpace(json) || json.Length > MaximumLogoBytes * 3 + 4096)
            throw new DomainException("A configuração de marca está vazia ou excede o tamanho permitido.");
        try
        {
            // Reject duplicate properties as well as unknown properties: different clients
            // must never interpret the same public manifest with different clinic identities.
            using var document = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = 4 });
            if (document.RootElement.ValueKind != JsonValueKind.Object)
                throw new DomainException("A configuração de marca precisa ser um objeto.");
            var names = new HashSet<string>(StringComparer.Ordinal);
            foreach (var property in document.RootElement.EnumerateObject())
                if (!names.Add(property.Name)) throw new DomainException("A configuração de marca contém campos repetidos.");
            if (!names.Contains("schemaVersion") || !names.Contains("clinicId"))
                throw new DomainException("A configuração de marca precisa informar versão e clínica.");
            var result = JsonSerializer.Deserialize<ClinicBrand>(json)
                ?? throw new DomainException("A configuração de marca está inválida.");
            result.Validate();
            return result;
        }
        catch (JsonException)
        {
            throw new DomainException("A configuração de marca contém campos ou formato não permitidos.");
        }
    }

    private static void ValidateAccent(string? color)
    {
        if (color is null || color.Length != 7 || color[0] != '#'
            || !int.TryParse(color.AsSpan(1), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var rgb))
            throw new DomainException("Selecione uma cor hexadecimal válida.");
        static double Linear(int channel)
        {
            var value = channel / 255d;
            return value <= 0.04045 ? value / 12.92 : Math.Pow((value + 0.055) / 1.055, 2.4);
        }
        var luminance = 0.2126 * Linear((rgb >> 16) & 255) + 0.7152 * Linear((rgb >> 8) & 255) + 0.0722 * Linear(rgb & 255);
        if (1.05 / (luminance + 0.05) < 4.5)
            throw new DomainException("Escolha uma cor que mantenha o contraste dos botões com texto branco.");
    }

    /// <summary>Checks envelope, content signature and declared dimensions. The upload
    /// pipeline must also decode/re-encode the image before offering publication.</summary>
    private static void ValidateLogo(string? dataUrl)
    {
        if (dataUrl is null) return;
        const string pngPrefix = "data:image/png;base64,";
        const string jpegPrefix = "data:image/jpeg;base64,";
        var png = dataUrl.StartsWith(pngPrefix, StringComparison.Ordinal);
        var prefix = png ? pngPrefix : jpegPrefix;
        if ((!png && !dataUrl.StartsWith(jpegPrefix, StringComparison.Ordinal))
            || dataUrl.Length > prefix.Length + (MaximumLogoBytes + 2) / 3 * 4)
            throw new DomainException("O logotipo deve ser PNG ou JPEG de até 2 MB.");
        byte[] bytes;
        try { bytes = Convert.FromBase64String(dataUrl[prefix.Length..]); }
        catch (FormatException) { throw new DomainException("O conteúdo do logotipo é inválido."); }
        if (bytes.Length == 0 || bytes.Length > MaximumLogoBytes
            || Convert.ToBase64String(bytes) != dataUrl[prefix.Length..])
            throw new DomainException("O conteúdo do logotipo é inválido.");
        int width, height;
        if (png)
        {
            if (bytes.Length < 33 || !bytes.AsSpan(0, 8).SequenceEqual(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 })
                || BinaryPrimitives.ReadUInt32BigEndian(bytes.AsSpan(8, 4)) != 13
                || !bytes.AsSpan(12, 4).SequenceEqual("IHDR"u8))
                throw new DomainException("O arquivo não contém um PNG válido.");
            width = BinaryPrimitives.ReadInt32BigEndian(bytes.AsSpan(16, 4));
            height = BinaryPrimitives.ReadInt32BigEndian(bytes.AsSpan(20, 4));
        }
        else (width, height) = JpegDimensions(bytes);
        if (width is < 1 or > MaximumLogoDimension || height is < 1 or > MaximumLogoDimension)
            throw new DomainException("O logotipo deve ter dimensões entre 1 e 2048 pixels.");
    }

    private static (int Width, int Height) JpegDimensions(byte[] bytes)
    {
        if (bytes.Length < 4 || bytes[0] != 255 || bytes[1] != 216)
            throw new DomainException("O arquivo não contém um JPEG válido.");
        var offset = 2;
        while (offset < bytes.Length)
        {
            if (bytes[offset++] != 255) break;
            while (offset < bytes.Length && bytes[offset] == 255) offset++;
            if (offset >= bytes.Length) break;
            var marker = bytes[offset++];
            if (marker is 0 or 0xD9 or 0xDA) break;
            if (marker is 0x01 or >= 0xD0 and <= 0xD8) continue;
            if (offset + 2 > bytes.Length) break;
            var length = BinaryPrimitives.ReadUInt16BigEndian(bytes.AsSpan(offset, 2));
            if (length < 2 || offset + length > bytes.Length) break;
            if (marker is 0xC0 or 0xC1 or 0xC2)
            {
                if (length < 8) break;
                return (BinaryPrimitives.ReadUInt16BigEndian(bytes.AsSpan(offset + 5, 2)),
                    BinaryPrimitives.ReadUInt16BigEndian(bytes.AsSpan(offset + 3, 2)));
            }
            offset += length;
        }
        throw new DomainException("Não foi possível validar as dimensões do JPEG.");
    }
}
