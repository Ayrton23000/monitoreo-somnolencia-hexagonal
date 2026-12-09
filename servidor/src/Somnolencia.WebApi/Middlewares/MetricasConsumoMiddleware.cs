using System.Diagnostics;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Somnolencia.Application.Ports.Out;

namespace Somnolencia.WebApi.Middlewares;

public sealed class MetricasConsumoMiddleware
{
    private readonly RequestDelegate _next;
    private readonly IMetricasConsumoPort _metricas;

    public MetricasConsumoMiddleware(RequestDelegate next, IMetricasConsumoPort metricas)
    {
        _next = next;
        _metricas = metricas;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var path = context.Request.Path.Value ?? "/";
        var esEndpointMonitoreable = path.StartsWith("/api/") || path.StartsWith("/health");

        if (!esEndpointMonitoreable)
        {
            await _next(context);
            return;
        }

        var cronometro = Stopwatch.StartNew();
        try
        {
            await _next(context);
        }
        finally
        {
            cronometro.Stop();
            var routeEndpoint = context.GetEndpoint() as RouteEndpoint;
            var rutaNormalizada = routeEndpoint?.RoutePattern.RawText ?? path;
            if (!rutaNormalizada.StartsWith('/'))
                rutaNormalizada = "/" + rutaNormalizada;

            _metricas.RegistrarPeticion(
                context.Request.Method,
                rutaNormalizada,
                context.Response.StatusCode,
                cronometro.Elapsed.TotalMilliseconds
            );
        }
    }
}
