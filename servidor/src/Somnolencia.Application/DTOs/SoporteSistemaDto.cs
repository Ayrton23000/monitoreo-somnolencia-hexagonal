using System;
using System.Collections.Generic;

namespace Somnolencia.Application.DTOs;

public record EstadoComponenteSaludDto(
    string Nombre,
    string Estado,
    string Descripcion,
    double DuracionMs
);

public record MetricaEndpointDto(
    string Metodo,
    string Ruta,
    long TotalPeticiones,
    long Exitosas2xx,
    long ErroresCliente4xx,
    long ErroresServidor5xx,
    double LatenciaPromedioMs,
    double LatenciaMaximaMs,
    double LatenciaP95Ms,
    DateTime? UltimoAccesoUtc
);

public record ResumenRecursosSistemaDto(
    double MemoriaUsadaMb,
    int HilosActivos,
    long TiempoActivoSegundos,
    string Entorno,
    string VersionRuntime
);

public record PoliticaProteccionHttpDto(
    string Nombre,
    string Estado,
    string Detalle
);

public record TableroSoporteSistemaDto(
    string EstadoSaludGeneral,
    long TotalPeticiones,
    long TotalExitosas,
    long TotalErrores4xx,
    long TotalErrores5xx,
    double LatenciaPromedioGlobalMs,
    double LatenciaP95GlobalMs,
    DateTime FechaConsultaUtc,
    ResumenRecursosSistemaDto Recursos,
    IReadOnlyList<EstadoComponenteSaludDto> SaludComponentes,
    IReadOnlyList<MetricaEndpointDto> Endpoints,
    IReadOnlyList<PoliticaProteccionHttpDto> PoliticasProteccion
);
