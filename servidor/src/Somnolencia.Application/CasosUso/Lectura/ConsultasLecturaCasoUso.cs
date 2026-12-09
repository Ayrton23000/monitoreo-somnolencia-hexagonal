using System;
using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Somnolencia.Application.DTOs;
using Somnolencia.Application.Ports.Out;
using Somnolencia.Application.Puertos.Entrada;

namespace Somnolencia.Application.CasosUso.Lectura;

public sealed class ConsultasLecturaCasoUso : IConsultasLecturaPort
{
    private readonly IEventoFatigaRepositoryPort _repositorio;

    public ConsultasLecturaCasoUso(IEventoFatigaRepositoryPort repositorio)
    {
        _repositorio = repositorio;
    }

    public async Task<IReadOnlyList<AlertaSomnolenciaRespuestaDto>> ObtenerHistorialConductorAsync(
        Guid conductorId,
        CancellationToken cancellationToken = default)
    {
        return await _repositorio.ConsultarHistorialConductorAsync(conductorId, cancellationToken);
    }

    public async Task<IReadOnlyList<AlertaSomnolenciaRespuestaDto>> ObtenerHistorialGlobalAdminAsync(
        string? filtroConductor = null,
        string? filtroSeveridad = null,
        int? horaInicio = null,
        int? horaFin = null,
        CancellationToken cancellationToken = default)
    {
        return await _repositorio.ObtenerTodoElHistorialAsync(
            filtroConductor,
            filtroSeveridad,
            horaInicio,
            horaFin,
            cancellationToken
        );
    }

    public async Task<DashboardAdminDto> ObtenerDashboardAdminAsync(
        CancellationToken cancellationToken = default)
    {
        return await _repositorio.ObtenerEstadisticasDashboardAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<AuditLogDto>> ObtenerAuditLogsAdminAsync(
        CancellationToken cancellationToken = default)
    {
        return await _repositorio.ObtenerAuditLogsAsync(cancellationToken);
    }
}
