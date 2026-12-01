using System.Reflection;

namespace IsisFlow.UI.Services;

public static class AppRelease
{
    private static readonly Assembly Assembly = typeof(AppRelease).Assembly;
    public static string Version { get; } = Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion.Split('+')[0] ?? "indisponível";
    public static DateOnly Date { get; } = DateOnly.ParseExact(Assembly.GetCustomAttributes<AssemblyMetadataAttribute>().Single(item => item.Key == "ReleaseDate").Value!, "yyyy-MM-dd");
    public static IReadOnlyList<string> Changes { get; } = Array.AsReadOnly(new[]
    {
        "Biblioteca de documentos com abas, cartões e catálogo por categoria.",
        "Editor amplo com campos laterais e listas numeradas.",
        "Importação de texto de PDF e Word diretamente no aparelho.",
        "Dez modelos de anamnese, novos tipos de resposta e prévia de preenchimento."
    });
}
