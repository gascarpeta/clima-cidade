using System.Globalization;
using System.Text.Json;
using ClimaCidade.Application;
using ClimaCidade.Infrastructure;
using Microsoft.Extensions.Caching.Memory;

namespace ClimaCidade.Web;

internal static class WeatherEndpoints
{
    public static void MapWeatherEndpoints(this WebApplication app)
    {
        var log = app.Logger;
        app.MapGet("/api/cities", async (string? name, IWeatherProvider weather, IMemoryCache cache, HttpContext context, CancellationToken ct) =>
        {
            var query = name?.Trim() ?? "";
            if (query.Length is < 2 or > 80)
                return Results.BadRequest(new { error = "Digite entre 2 e 80 caracteres." });
            return await QueryAsync(cache, "geocoding", query.ToUpperInvariant(), TimeSpan.FromMinutes(30),
                () => weather.FindCitiesAsync(query, ct), log, ct, context);
        });

        app.MapGet("/api/forecast", async (string? latitude, string? longitude, IWeatherProvider weather,
            IMemoryCache cache, HttpContext context, CancellationToken ct) =>
        {
            if (!Coordinate(latitude, 90, out var lat) || !Coordinate(longitude, 180, out var lon))
                return Results.BadRequest(new { error = "Informe latitude e longitude válidas." });
            var key = FormattableString.Invariant($"{lat:F5},{lon:F5}");
            return await QueryAsync(cache, "forecast", key, TimeSpan.FromMinutes(10),
                () => weather.ForecastAsync(lat, lon, ct), log, ct, context);
        });
    }

    private static bool Coordinate(string? input, int limit, out double value) =>
        double.TryParse(input, NumberStyles.Float, CultureInfo.InvariantCulture, out value)
        && double.IsFinite(value) && value >= -limit && value <= limit;

    private static async Task<IResult> QueryAsync<T>(IMemoryCache cache, string operation, string key,
        TimeSpan duration, Func<Task<T>> query, ILogger log, CancellationToken ct, HttpContext context)
    {
        try
        {
            var value = await cache.GetOrCreateAsync((operation, key), async entry =>
            {
                entry.Size = 1;
                entry.AbsoluteExpirationRelativeToNow = duration;
                return await query();
            });
            return Results.Ok(value);
        }
        catch (ProviderRateLimitException rateLimit)
        {
            log.LogWarning("Limite da Open-Meteo na operação {Operation}. HTTP {StatusCode}", operation, 429);
            if (rateLimit.RetryAfter is { } delay && delay > TimeSpan.Zero)
            {
                var seconds = Math.Ceiling(delay.TotalSeconds).ToString(CultureInfo.InvariantCulture);
                context.Response.Headers.RetryAfter = seconds;
            }
            return Results.Json(new { error = "A Open-Meteo atingiu o limite de consultas. Tente novamente mais tarde." },
                statusCode: 429);
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            log.LogWarning("Tempo limite da Open-Meteo na operação {Operation}.", operation);
            return Results.Json(new { error = "A consulta demorou demais. Tente novamente." }, statusCode: 504);
        }
        catch (Exception error) when (error is HttpRequestException or JsonException or InvalidDataException)
        {
            log.LogWarning("Falha da Open-Meteo na operação {Operation}. Tipo {FailureType}, HTTP {StatusCode}",
                operation, error.GetType().Name, (int?)(error as HttpRequestException)?.StatusCode);
            return Results.Json(new { error = "O serviço meteorológico está indisponível. Tente novamente." },
                statusCode: 502);
        }
    }
}
