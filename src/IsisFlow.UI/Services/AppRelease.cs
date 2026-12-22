using System.Reflection;

namespace IsisFlow.UI.Services;

public static class AppRelease
{
    private static readonly Assembly Assembly = typeof(AppRelease).Assembly;
    public static string Version { get; } = Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion.Split('+')[0] ?? "indisponível";
    public static DateOnly Date { get; } = DateOnly.ParseExact(Assembly.GetCustomAttributes<AssemblyMetadataAttribute>().Single(item => item.Key == "ReleaseDate").Value!, "yyyy-MM-dd");
    public static IReadOnlyList<string> Changes { get; } = Array.AsReadOnly(new[]
    {
        "Avance por seções na ficha facial e importe uma foto diretamente na tela do mapa para marcar.",
        "Preencha e assine a anamnese facial diretamente em Anamneses ou no histórico da paciente.",
        "Personalize a anamnese facial e o consentimento para toxina botulínica tipo A da ISIS VITALITÉ.",
        "Importe até 10 fotos por vez, marque sobre a foto e baixe o mapa em PNG ou PDF.",
        "Selecione vários procedimentos do catálogo ou adicione itens avulsos no orçamento.",
        "Remova bloqueios sem informar paciente ou procedimento e reutilize o horário. A sessão dura uma hora a partir do login, inclusive ao recarregar a mesma aba.",
        "Salve o rascunho durante o atendimento. Ao finalizar, registre o pagamento ou agende o retorno.",
        "Confira as prioridades do dia e use Ctrl+K para buscar pacientes, procedimentos, horários e orçamentos.",
        "Acompanhe propostas e retornos, consulte a previsão de caixa e veja a margem por procedimento.",
        "Compare fotos com zoom conjunto e confira o espaço usado no dispositivo em Backup e segurança."
    });
}
