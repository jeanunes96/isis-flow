namespace IsisFlow.UI.Services;

public static class ClinicClock
{
    private static readonly TimeZoneInfo Zone = ResolveZone();
    public static DateTime Now => InSaoPaulo(DateTimeOffset.UtcNow).DateTime;
    public static DateTime Today => Now.Date;
    public static DateTimeOffset InSaoPaulo(DateTimeOffset timestamp) => TimeZoneInfo.ConvertTime(timestamp, Zone);
    private static TimeZoneInfo ResolveZone()
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById("America/Sao_Paulo"); }
        catch (TimeZoneNotFoundException) { return TimeZoneInfo.CreateCustomTimeZone("America/Sao_Paulo", TimeSpan.FromHours(-3), "São Paulo", "São Paulo"); }
    }
}
