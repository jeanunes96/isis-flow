using System.Reflection;

namespace IsisFlow.UI.Services;

public static class AppRelease
{
    private static readonly Assembly Assembly = typeof(AppRelease).Assembly;
    public static string Version { get; } = Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion.Split('+')[0] ?? "indisponível";
    public static DateOnly Date { get; } = DateOnly.ParseExact(Assembly.GetCustomAttributes<AssemblyMetadataAttribute>().Single(item => item.Key == "ReleaseDate").Value!, "yyyy-MM-dd");
    public static IReadOnlyList<string> Changes { get; } = Array.AsReadOnly(new[]
    {
        "Os próximos atendimentos aparecem no início. Toque em um horário para abrir a ficha.",
        "No celular, use Mais para acessar todos os módulos e Filtros da agenda para refinar a lista.",
        "Ao fechar o histórico de uma paciente, a busca permanece disponível.",
        "Formulários, documentos, fotos, orçamentos e relatórios se adaptam ao espaço da tela."
    });
}
