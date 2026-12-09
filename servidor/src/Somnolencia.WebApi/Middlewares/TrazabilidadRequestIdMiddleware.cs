using System.Diagnostics;
using Microsoft.AspNetCore.Http;

namespace Somnolencia.WebApi.Middlewares;

public sealed class TrazabilidadRequestIdMiddleware
{
    private readonly RequestDelegate _next;

    public TrazabilidadRequestIdMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var requestId = Guid.NewGuid().ToString("D");
        context.Items["RequestId"] = requestId;
        context.Response.Headers["X-Request-ID"] = requestId;

        var cronometro = Stopwatch.StartNew();

        context.Response.OnStarting(() =>
        {
            cronometro.Stop();
            context.Response.Headers["X-Response-Time-Ms"] = cronometro.ElapsedMilliseconds.ToString();
            return Task.CompletedTask;
        });

        await _next(context);
    }
}
