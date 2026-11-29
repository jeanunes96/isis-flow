using System.Globalization;
using IsisFlow.Domain;

namespace IsisFlow.UI.Services;

public static class Branding
{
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
