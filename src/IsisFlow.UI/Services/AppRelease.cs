using System.Reflection;

namespace IsisFlow.UI.Services;

public static class AppRelease
{
    private static readonly Assembly Assembly = typeof(AppRelease).Assembly;
    public static string Version { get; } = Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion.Split('+')[0] ?? "indisponível";
    public static DateOnly Date { get; } = DateOnly.ParseExact(Assembly.GetCustomAttributes<AssemblyMetadataAttribute>().Single(item => item.Key == "ReleaseDate").Value!, "yyyy-MM-dd");
    public static IReadOnlyList<string> Changes { get; } = Array.AsReadOnly(new[]
    {
        "Visual mais leve, atalhos na página inicial e cadastros organizados em seções.",
        "Busca de pacientes sem depender de acentos ou pontuação de telefone e CPF.",
        "Listas com filtro de situação, ordenação e indicação de resultados encontrados.",
        "Agenda com filtros de procedimento e situação, visão diária ampla e lista de 30 dias."
    });
}
