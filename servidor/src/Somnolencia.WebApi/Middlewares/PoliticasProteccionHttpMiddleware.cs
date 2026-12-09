using System.Threading.Tasks;
using Microsoft.AspNetCore.Http;

namespace Somnolencia.WebApi.Middlewares;

public sealed class PoliticasProteccionHttpMiddleware
{
    private readonly RequestDelegate _next;

    public PoliticasProteccionHttpMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var headers = context.Response.Headers;
        headers["X-Frame-Options"] = "DENY";
        headers["X-Content-Type-Options"] = "nosniff";
        headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        headers["Permissions-Policy"] = "camera=(self), microphone=(), geolocation=()";
        headers["X-Permitted-Cross-Domain-Policies"] = "none";
        headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";

        var path = context.Request.Path.Value ?? string.Empty;
        if (!path.StartsWith("/swagger"))
        {
            headers["Content-Security-Policy"] =
                "default-src 'self' https://cdn.jsdelivr.net https://storage.googleapis.com; " +
                "connect-src 'self' https://cdn.jsdelivr.net https://storage.googleapis.com; " +
                "img-src 'self' data: blob:; " +
                "media-src 'self' blob:; " +
                "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; " +
                "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; " +
                "font-src 'self' https://cdn.jsdelivr.net;";
        }

        if (path.StartsWith("/api/"))
        {
            headers["Cache-Control"] = "no-store, no-cache, must-revalidate";
            headers["Pragma"] = "no-cache";
        }

        await _next(context);
    }
}
