using ClimaCidade.Application;
using ClimaCidade.Infrastructure;
using ClimaCidade.Web;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddProblemDetails();
builder.Services.AddHttpClient<IWeatherProvider, WeatherClient>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(10);
    client.DefaultRequestHeaders.UserAgent.ParseAdd("ClimaCidade/1.0");
});
var app = builder.Build();
app.UseExceptionHandler();
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/health", () => Results.Ok());
app.MapWeatherEndpoints();
app.Run();
