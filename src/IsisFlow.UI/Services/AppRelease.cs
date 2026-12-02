using System.Reflection;

namespace IsisFlow.UI.Services;

public static class AppRelease
{
    private static readonly Assembly Assembly = typeof(AppRelease).Assembly;
    public static string Version { get; } = Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion.Split('+')[0] ?? "indisponível";
    public static DateOnly Date { get; } = DateOnly.ParseExact(Assembly.GetCustomAttributes<AssemblyMetadataAttribute>().Single(item => item.Key == "ReleaseDate").Value!, "yyyy-MM-dd");
    public static IReadOnlyList<string> Changes { get; } = Array.AsReadOnly(new[]
    {
        "Escolha modelos em cartões com ícones e descrições; crie em branco ou personalize uma cópia.",
        "Editor reorganizado com campos automáticos à esquerda e Salvar sempre à mão.",
        "Fonte, tamanho, cor, sublinhado, tachado e alinhamento preservados no documento e no PDF.",
        "Modelos prontos já abrem com título e identificação formatados."
    });
}
