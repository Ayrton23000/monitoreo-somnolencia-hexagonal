using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Somnolencia.Infrastructure.Adapters.Out.Health;

public sealed class RedisHealthCheck : IHealthCheck
{
    private readonly IDistributedCache _cache;

    public RedisHealthCheck(IDistributedCache cache)
    {
        _cache = cache;
    }

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(TimeSpan.FromSeconds(2));

            await _cache.GetStringAsync("health:ping", cts.Token);
            return HealthCheckResult.Healthy("Redis Cache operativo.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Degraded("Redis no disponible; operando sin caché distribuido.", ex);
        }
    }
}
