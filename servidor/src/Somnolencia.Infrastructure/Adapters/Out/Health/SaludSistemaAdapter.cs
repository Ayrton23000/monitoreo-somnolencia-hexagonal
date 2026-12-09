using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Somnolencia.Application.DTOs;
using Somnolencia.Application.Ports.Out;

namespace Somnolencia.Infrastructure.Adapters.Out.Health;

public sealed class SaludSistemaAdapter : ISaludSistemaPort
{
    private readonly HealthCheckService _healthCheckService;

    public SaludSistemaAdapter(HealthCheckService healthCheckService)
    {
        _healthCheckService = healthCheckService;
    }

    public async Task<(string EstadoGeneral, IReadOnlyList<EstadoComponenteSaludDto> Componentes)> VerificarSaludAsync(CancellationToken ct = default)
    {
        var report = await _healthCheckService.CheckHealthAsync(ct);

        var componentes = report.Entries
            .Select(e => new EstadoComponenteSaludDto(
                Nombre: e.Key,
                Estado: e.Value.Status.ToString(),
                Descripcion: e.Value.Description ?? e.Value.Exception?.Message ?? "Operativo",
                DuracionMs: Math.Round(e.Value.Duration.TotalMilliseconds, 2)
            ))
            .OrderBy(c => c.Nombre)
            .ToList();

        return (report.Status.ToString(), componentes);
    }
}
