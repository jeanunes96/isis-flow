using System.Globalization;
using IsisFlow.Domain;

namespace IsisFlow.UI.Services;

public static class Branding
{
    public sealed record BrandPreset(string Id, string Name, string Color, string Description);
    public static IReadOnlyList<BrandPreset> Presets { get; } = Array.AsReadOnly(new[]
    {
        new BrandPreset("rose", "Rosé", "#9a4960", "Acolhedor e delicado"),
        new BrandPreset("blue", "Azul", "#245b96", "Claro e tranquilo"),
        new BrandPreset("green", "Verde", "#28674d", "Natural e equilibrado"),
        new BrandPreset("neutral", "Neutro", "#53515b", "Discreto e elegante")
    });

    public static string AppName(ClinicEntry? entry) => string.IsNullOrWhiteSpace(entry?["appName"]) ? "ISIS Flow" : entry["appName"].Trim();
    public static string Preset(ClinicEntry? entry) => Presets.Any(preset => preset.Id == entry?["brandPreset"]) ? entry!["brandPreset"] : "rose";
    public static string Mode(ClinicEntry? entry) => entry?["brandMode"] is "light" or "dark" ? entry["brandMode"] : "system";
    public static string Accent(ClinicEntry? entry)
    {
        try
        {
            var color = entry?["accent"] ?? "";
            ValidateAccent(color);
            if (!string.IsNullOrWhiteSpace(color)) return color;
        }
        catch (DomainException) { }
        return Presets.Single(preset => preset.Id == Preset(entry)).Color;
    }

    public static void Validate(ClinicEntry entry)
    {
        if (entry["name"].Length > 120 || entry["name"].Any(character => char.IsControl(character) || character is '<' or '>'))
            throw new DomainException("O nome da clínica deve ter até 120 caracteres, sem quebras de linha ou sinais < e >.");
        if (entry["appName"].Length > 60 || entry["appName"].Any(character => char.IsControl(character) || character is '<' or '>'))
            throw new DomainException("O nome do aplicativo deve ter até 60 caracteres, sem quebras de linha ou sinais < e >.");
        if (entry["brandPreset"] != "" && !Presets.Any(preset => preset.Id == entry["brandPreset"]))
            throw new DomainException("Selecione um dos temas disponíveis.");
        if (entry["brandMode"] != "" && entry["brandMode"] is not "system" and not "light" and not "dark")
            throw new DomainException("Selecione aparência automática, clara ou escura.");
        ValidateAccent(entry["accent"]);
        ValidateLogo(entry["logo"]);
        ValidateLogo(entry["logoDark"]);
    }

    public static void ValidateLogo(string source)
    {
        if (source == "") return;
        var png = source.StartsWith("data:image/png;base64,", StringComparison.Ordinal);
        var jpeg = source.StartsWith("data:image/jpeg;base64,", StringComparison.Ordinal);
        if ((!png && !jpeg) || source.Length > 2 * 1024 * 1024 * 1.4)
            throw new DomainException("Use um logotipo PNG ou JPEG de até 2 MB.");
        byte[] content;
        try { content = Convert.FromBase64String(source[(source.IndexOf(',') + 1)..]); }
        catch (FormatException) { throw new DomainException("O conteúdo do logotipo é inválido."); }
        if (content.Length > 2 * 1024 * 1024 ||
            !(png ? content.AsSpan().StartsWith(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }) : content.AsSpan().StartsWith(new byte[] { 255, 216, 255 })))
            throw new DomainException("O conteúdo do logotipo não corresponde ao formato informado.");
    }

    public static void ValidateAccent(string color)
    {
        if (string.IsNullOrWhiteSpace(color)) return;
        if (color.Length != 7 || color[0] != '#' || !int.TryParse(color.AsSpan(1), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var rgb))
            throw new DomainException("Selecione uma cor válida.");
        static double Linear(int channel)
        {
            var value = channel / 255d;
            return value <= 0.04045 ? value / 12.92 : Math.Pow((value + 0.055) / 1.055, 2.4);
        }
        var luminance = 0.2126 * Linear((rgb >> 16) & 255) + 0.7152 * Linear((rgb >> 8) & 255) + 0.0722 * Linear(rgb & 255);
        if (1.05 / (luminance + 0.05) < 4.5) throw new DomainException("Escolha uma cor mais escura para manter a leitura dos botões com texto branco.");
    }
}
