using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using Somnolencia.Application.DTOs;
using Somnolencia.Application.Ports.In;
using Somnolencia.Application.Ports.Out;

namespace Somnolencia.Application.UseCases;

public sealed class ObservarSoporteSistemaUseCase : IObservarSoporteSistemaUseCase
{
    private static readonly DateTime InicioProcesoUtc = DateTime.UtcNow;
    private readonly IMetricasConsumoPort _metricasPort;
    private readonly ISaludSistemaPort _saludPort;

    public ObservarSoporteSistemaUseCase(
        IMetricasConsumoPort metricasPort,
        ISaludSistemaPort saludPort)
    {
        _metricasPort = metricasPort;
        _saludPort = saludPort;
    }

    public async Task<TableroSoporteSistemaDto> ObtenerTableroSoporteAsync(
        IReadOnlyList<PoliticaProteccionHttpDto> politicasActivas,
        string entorno,
        CancellationToken ct = default)
    {
        var endpoints = _metricasPort.ObtenerMetricasEndpoints();
        var (estadoGeneral, componentes) = await _saludPort.VerificarSaludAsync(ct);

        long totalPeticiones = endpoints.Sum(e => e.TotalPeticiones);
        long totalExitosas = endpoints.Sum(e => e.Exitosas2xx);
        long totalErrores4xx = endpoints.Sum(e => e.ErroresCliente4xx);
        long totalErrores5xx = endpoints.Sum(e => e.ErroresServidor5xx);

        double latenciaPromedioGlobal = totalPeticiones > 0
            ? Math.Round(endpoints.Sum(e => e.LatenciaPromedioMs * e.TotalPeticiones) / totalPeticiones, 2)
            : 0;

        double latenciaP95Global = endpoints.Count > 0
            ? Math.Round(endpoints.Max(e => e.LatenciaP95Ms), 2)
            : 0;

        using var proceso = Process.GetCurrentProcess();
        var recursos = new ResumenRecursosSistemaDto(
            MemoriaUsadaMb: Math.Round(proceso.WorkingSet64 / (1024.0 * 1024.0), 2),
            HilosActivos: proceso.Threads.Count,
            TiempoActivoSegundos: (long)(DateTime.UtcNow - InicioProcesoUtc).TotalSeconds,
            Entorno: entorno,
            VersionRuntime: Environment.Version.ToString()
        );

        return new TableroSoporteSistemaDto(
            EstadoSaludGeneral: estadoGeneral,
            TotalPeticiones: totalPeticiones,
            TotalExitosas: totalExitosas,
            TotalErrores4xx: totalErrores4xx,
            TotalErrores5xx: totalErrores5xx,
            LatenciaPromedioGlobalMs: latenciaPromedioGlobal,
            LatenciaP95GlobalMs: latenciaP95Global,
            FechaConsultaUtc: DateTime.UtcNow,
            Recursos: recursos,
            SaludComponentes: componentes,
            Endpoints: endpoints,
            PoliticasProteccion: politicasActivas
        );
    }

    public void ReiniciarMetricas()
    {
        _metricasPort.Reiniciar();
    }
}
