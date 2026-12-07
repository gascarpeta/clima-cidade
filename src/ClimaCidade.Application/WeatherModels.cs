namespace ClimaCidade.Application;

public interface IWeatherProvider
{
    Task<City[]> FindCitiesAsync(string query, CancellationToken ct);
    Task<Forecast> ForecastAsync(double latitude, double longitude, CancellationToken ct);
}

public record City(int Id, string Name, string? Admin1, string? Country, double Latitude, double Longitude);
public record Forecast(string? TimeZone, string? Time, double? Temperature, double? FeelsLike,
    int? Humidity, double? Wind, Condition Condition, ForecastDay[] Days);
public record ForecastDay(string Date, double? Min, double? Max, int? RainChance, Condition Condition);
public record Condition(string Label, string Icon)
{
    public static Condition FromCode(int? code) => code switch
    {
        0 => new("Céu limpo", "sun"),
        1 => new("Predomínio de céu limpo", "partly"),
        2 => new("Parcialmente nublado", "partly"),
        3 => new("Nublado", "cloud"),
        45 or 48 => new("Neblina", "fog"),
        51 or 53 or 55 or 56 or 57 => new("Garoa", "rain"),
        61 or 63 or 65 or 66 or 67 or 80 or 81 or 82 => new("Chuva", "rain"),
        71 or 73 or 75 or 77 or 85 or 86 => new("Neve", "snow"),
        95 or 96 or 97 or 99 => new("Trovoadas", "storm"),
        _ => new("Condição indisponível", "unknown")
    };
}

