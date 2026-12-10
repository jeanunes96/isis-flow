using System.Reflection;

namespace IsisFlow.UI.Services;

public static class AppRelease
{
    private static readonly Assembly Assembly = typeof(AppRelease).Assembly;
    public static string Version { get; } = Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion.Split('+')[0] ?? "indisponível";
    public static DateOnly Date { get; } = DateOnly.ParseExact(Assembly.GetCustomAttributes<AssemblyMetadataAttribute>().Single(item => item.Key == "ReleaseDate").Value!, "yyyy-MM-dd");
    public static IReadOnlyList<string> Changes { get; } = Array.AsReadOnly(new[]
    {
        "Nome, cores e logotipos personalizados para a sua clínica.",
        "Histórico de evolução por atendimento com fotografias de antes e depois.",
        "Exclusão confirmada de fotos, preservando as vinculadas a registros clínicos.",
        "Acompanhamento de pacientes e orçamentos com próximos contatos e mensagens para revisar.",
        "Acesso por conta e migração preservando o cofre original, disponíveis após configurar a clínica.",
        "Melhorias para uso no celular, tablet e notebook."
    });
}
