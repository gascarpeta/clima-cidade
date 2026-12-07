using ClimaCidade.Application;

namespace ClimaCidade.Infrastructure;

internal record SearchResponse(City[]? Results);
internal record ProviderForecast(string? Timezone, ProviderCurrent? Current, ProviderDaily? Daily);
internal record ProviderCurrent(string? Time, [property: System.Text.Json.Serialization.JsonPropertyName("temperature_2m")] double? Temperature2m, double? ApparentTemperature,
    [property: System.Text.Json.Serialization.JsonPropertyName("relative_humidity_2m")] int? RelativeHumidity2m, int? WeatherCode, [property: System.Text.Json.Serialization.JsonPropertyName("wind_speed_10m")] double? WindSpeed10m);
internal record ProviderDaily(string[]? Time, int?[]? WeatherCode, [property: System.Text.Json.Serialization.JsonPropertyName("temperature_2m_max")] double?[]? Temperature2mMax,
    [property: System.Text.Json.Serialization.JsonPropertyName("temperature_2m_min")] double?[]? Temperature2mMin, int?[]? PrecipitationProbabilityMax);
