using ClimaCidade.Application;

namespace ClimaCidade.Web;

internal static class WeatherEndpoints
{
    public static void MapWeatherEndpoints(this WebApplication app)
    {
        app.MapGet("/api/cities", async (string? name, IWeatherProvider weather, CancellationToken ct) =>
        {
            var query = name?.Trim() ?? "";
            if (query.Length is < 2 or > 80)
                return Results.BadRequest(new { error = "Digite entre 2 e 80 caracteres." });
            return await FromProvider(async () => await weather.FindCitiesAsync(query, ct), ct);
        });
        app.MapGet("/api/forecast", async (double latitude, double longitude, IWeatherProvider weather, CancellationToken ct) =>
        {
            if (!double.IsFinite(latitude) || !double.IsFinite(longitude) ||
                latitude is < -90 or > 90 || longitude is < -180 or > 180)
                return Results.BadRequest(new { error = "Coordenadas inválidas." });
            return await FromProvider(async () => await weather.ForecastAsync(latitude, longitude, ct), ct);
        });

    }

    private static async Task<IResult> FromProvider(Func<Task<object>> query, CancellationToken ct)
    {
        try { return Results.Ok(await query()); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            return Results.Json(new { error = "A consulta demorou demais. Tente novamente." }, statusCode: 504);
        }
        catch (Exception error) when (error is HttpRequestException or System.Text.Json.JsonException or InvalidDataException)
        {
            return Results.Json(new { error = "O serviço meteorológico está indisponível. Tente novamente." }, statusCode: 502);
        }
    }

}
