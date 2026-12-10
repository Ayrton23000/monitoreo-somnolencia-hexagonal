using System;
using System.Collections.Concurrent;
using System.Globalization;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Caching.Distributed;
using Somnolencia.Application.Ports.Out;

namespace Somnolencia.Infrastructure.Adapters.Out.Cache;

public sealed class RedisEstadoOcularAdapter : ICacheEstadoOcularPort
{
    private static readonly ConcurrentDictionary<Guid, double> FallbackMemoria = new();
    private static DateTime _redisReintentarDespuesUtc = DateTime.MinValue;
    private readonly IDistributedCache _cache;

    public RedisEstadoOcularAdapter(IDistributedCache cache)
    {
        _cache = cache;
    }

    public async Task<double> ActualizarDuracionOjosCerradosAsync(
        Guid conductorId,
        bool ojosCerrados,
        double intervaloMs,
        CancellationToken cancellationToken = default)
    {
        var key = $"conductor:ojos_cerrados_ms:{conductorId}";

        if (DateTime.UtcNow >= _redisReintentarDespuesUtc)
        {
            try
            {
                using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
                cts.CancelAfter(TimeSpan.FromMilliseconds(1000));

                if (!ojosCerrados)
                {
                    await _cache.RemoveAsync(key, cts.Token);
                    FallbackMemoria.TryRemove(conductorId, out _);
                    return 0;
                }

                var valorActualStr = await _cache.GetStringAsync(key, cts.Token);
                double acumulado = 0;

                if (!string.IsNullOrEmpty(valorActualStr))
                {
                    double.TryParse(valorActualStr, NumberStyles.Any, CultureInfo.InvariantCulture, out acumulado);
                }

                acumulado += intervaloMs;

                var opciones = new DistributedCacheEntryOptions
                {
                    AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(5)
                };

                await _cache.SetStringAsync(
                    key,
                    acumulado.ToString(CultureInfo.InvariantCulture),
                    opciones,
                    cts.Token
                );

                FallbackMemoria[conductorId] = acumulado;
                return acumulado;
            }
            catch
            {
                _redisReintentarDespuesUtc = DateTime.UtcNow.AddSeconds(30);
            }
        }

        if (!ojosCerrados)
        {
            FallbackMemoria.TryRemove(conductorId, out _);
            return 0;
        }

        return FallbackMemoria.AddOrUpdate(
            conductorId,
            intervaloMs,
            (_, actual) => actual + intervaloMs
        );
    }
}
