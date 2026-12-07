using System.Globalization;
using System.Text.Json;
using System.Net;
using System.Net.Http.Json;
using ClimaCidade.Application;

namespace ClimaCidade.Infrastructure;

public sealed class WeatherClient(HttpClient http, OpenMeteoEndpoints endpoints) : IWeatherProvider
{
    private static readonly JsonSerializerOptions ProviderJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower
    };

    public async Task<City[]> FindCitiesAsync(string query, CancellationToken ct)
    {
        var url = "v1/search?count=8&language=pt&name="
            + Uri.EscapeDataString(query);
        return (await ReadAsync<SearchResponse>(new Uri(endpoints.Geocoding, url), ct)).Results ?? [];
    }

    public async Task<Forecast> ForecastAsync(double latitude, double longitude, CancellationToken ct)
    {
        var lat = latitude.ToString("F5", CultureInfo.InvariantCulture);
        var lon = longitude.ToString("F5", CultureInfo.InvariantCulture);
        var url = $"v1/forecast?latitude={lat}&longitude={lon}" +
            "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m" +
            "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
            "&timezone=auto&forecast_days=7";
        var data = await ReadAsync<ProviderForecast>(new Uri(endpoints.Forecast, url), ct);
        var now = data.Current;
        var daily = data.Daily;
        if (now is null || daily?.Time is not { Length: 7 } dates ||
            daily.WeatherCode?.Length != 7 || daily.Temperature2mMax?.Length != 7 ||
            daily.Temperature2mMin?.Length != 7 || daily.PrecipitationProbabilityMax?.Length != 7 ||
            dates.Any(date => !DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _)))
            throw new InvalidDataException("Previsão incompleta.");
        var days = dates.Select((day, i) => new ForecastDay(day, daily.Temperature2mMin[i],
            daily.Temperature2mMax[i], daily.PrecipitationProbabilityMax[i],
            Condition.FromCode(daily.WeatherCode[i]))).ToArray();
        return new(data.Timezone, now.Time, now.Temperature2m, now.ApparentTemperature, now.RelativeHumidity2m,
            now.WindSpeed10m, Condition.FromCode(now.WeatherCode), days);
    }

    private async Task<T> ReadAsync<T>(Uri url, CancellationToken ct)
    {
        using var response = await http.GetAsync(url, ct);
        if (response.StatusCode == HttpStatusCode.TooManyRequests)
        {
            var header = response.Headers.RetryAfter;
            var delay = header?.Delta ?? (header?.Date - DateTimeOffset.UtcNow);
            throw new ProviderRateLimitException(delay);
        }
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<T>(ProviderJson, ct)
            ?? throw new InvalidDataException("Resposta vazia.");
    }
}

public sealed record OpenMeteoEndpoints(Uri Geocoding, Uri Forecast);

public sealed class ProviderRateLimitException(TimeSpan? retryAfter) : Exception
{
    public TimeSpan? RetryAfter { get; } = retryAfter;
}
