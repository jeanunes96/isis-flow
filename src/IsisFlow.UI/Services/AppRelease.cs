using System.Reflection;

namespace IsisFlow.UI.Services;

public static class AppRelease
{
    private static readonly Assembly Assembly = typeof(AppRelease).Assembly;
    public static string Version { get; } = Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion.Split('+')[0] ?? "indisponível";
    public static DateOnly Date { get; } = DateOnly.ParseExact(Assembly.GetCustomAttributes<AssemblyMetadataAttribute>().Single(item => item.Key == "ReleaseDate").Value!, "yyyy-MM-dd");
    public static IReadOnlyList<string> Changes { get; } = Array.AsReadOnly(new[]
    {
        "Número da versão e novidades disponíveis em todas as telas, inclusive sem internet.",
        "Tour do sistema e ajuda específica em cada tela.",
        "Backup diário privado e recuperação guiada, após ativação do serviço Cloudflare.",
        "Melhorias no acesso offline e na confirmação das atualizações."
    });
}
