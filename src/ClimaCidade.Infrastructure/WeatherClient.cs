using System.Globalization;
using System.Text.Json;
using System.Net.Http.Json;
using ClimaCidade.Application;

namespace ClimaCidade.Infrastructure;

public sealed class WeatherClient(HttpClient http) : IWeatherProvider
{
    private static readonly JsonSerializerOptions ProviderJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower
    };

    public async Task<City[]> FindCitiesAsync(string query, CancellationToken ct)
    {
        var url = "https://geocoding-api.open-meteo.com/v1/search?count=8&language=pt&name="
            + Uri.EscapeDataString(query);
        return (await ReadAsync<SearchResponse>(url, ct)).Results ?? [];
    }

    public async Task<Forecast> ForecastAsync(double latitude, double longitude, CancellationToken ct)
    {
        var lat = latitude.ToString("F5", CultureInfo.InvariantCulture);
        var lon = longitude.ToString("F5", CultureInfo.InvariantCulture);
        var url = $"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}" +
            "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m" +
            "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
            "&timezone=auto&forecast_days=7";
        var data = await ReadAsync<ProviderForecast>(url, ct);
        var now = data.Current;
        var daily = data.Daily;
        if (now is null || daily?.Time is not { Length: 7 } dates ||
            daily.WeatherCode?.Length != 7 || daily.Temperature2mMax?.Length != 7 ||
            daily.Temperature2mMin?.Length != 7 || daily.PrecipitationProbabilityMax?.Length != 7)
            throw new InvalidDataException("Previsão incompleta.");
        var days = dates.Select((day, i) => new ForecastDay(day, daily.Temperature2mMin[i],
            daily.Temperature2mMax[i], daily.PrecipitationProbabilityMax[i],
            Condition.FromCode(daily.WeatherCode[i]))).ToArray();
        return new(data.Timezone, now.Time, now.Temperature2m, now.ApparentTemperature, now.RelativeHumidity2m,
            now.WindSpeed10m, Condition.FromCode(now.WeatherCode), days);
    }

    private async Task<T> ReadAsync<T>(string url, CancellationToken ct) =>
        await http.GetFromJsonAsync<T>(url, ProviderJson, ct)
        ?? throw new InvalidDataException("Resposta vazia.");
}

