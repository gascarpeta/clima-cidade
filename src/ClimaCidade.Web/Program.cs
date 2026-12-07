using ClimaCidade.Application;
using ClimaCidade.Infrastructure;
using ClimaCidade.Web;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddProblemDetails();
builder.Services.AddMemoryCache(options => options.SizeLimit = 512);
builder.Services.AddSingleton(new OpenMeteoEndpoints(
    new Uri(builder.Configuration["OpenMeteo:GeocodingBaseUrl"] ?? "https://geocoding-api.open-meteo.com/"),
    new Uri(builder.Configuration["OpenMeteo:ForecastBaseUrl"] ?? "https://api.open-meteo.com/")));
builder.Services.AddHttpClient<IWeatherProvider, WeatherClient>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(10);
    client.DefaultRequestHeaders.UserAgent.ParseAdd("ClimaCidade/1.0");
}).RemoveAllLoggers();
var app = builder.Build();
app.UseExceptionHandler();
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/health", () => Results.Ok());
app.MapWeatherEndpoints();
app.Run();
