using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Somnolencia.Infrastructure.Adapters.Out.Persistence;

namespace Somnolencia.Infrastructure.Adapters.Out.Health;

public sealed class PostgresHealthCheck : IHealthCheck
{
    private readonly SomnolenciaDbContext _dbContext;

    public PostgresHealthCheck(SomnolenciaDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(TimeSpan.FromSeconds(3));

            var conectado = await _dbContext.Database.CanConnectAsync(cts.Token);
            return conectado
                ? HealthCheckResult.Healthy("PostgreSQL conectado y respondiendo.")
                : HealthCheckResult.Unhealthy("No se pudo establecer conexión con PostgreSQL.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Error al verificar PostgreSQL.", ex);
        }
    }
}
