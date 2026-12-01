using System.Reflection;

namespace IsisFlow.UI.Services;

public static class AppRelease
{
    private static readonly Assembly Assembly = typeof(AppRelease).Assembly;
    public static string Version { get; } = Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion.Split('+')[0] ?? "indisponível";
    public static DateOnly Date { get; } = DateOnly.ParseExact(Assembly.GetCustomAttributes<AssemblyMetadataAttribute>().Single(item => item.Key == "ReleaseDate").Value!, "yyyy-MM-dd");
    public static IReadOnlyList<string> Changes { get; } = Array.AsReadOnly(new[]
    {
        "Formatação de documentos e perguntas configuráveis na anamnese.",
        "Cadastro de pacientes com endereço estruturado e consulta de CEP no cofre local.",
        "Fotos no mapa facial, comparativo automático e galeria na ficha do paciente.",
        "Registro detalhado dos procedimentos realizados e novo PDF de orçamento."
    });
}
