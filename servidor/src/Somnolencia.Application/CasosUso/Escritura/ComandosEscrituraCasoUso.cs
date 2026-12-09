using System;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;
using FluentValidation;
using Somnolencia.Application.DTOs;
using Somnolencia.Application.Ports.Out;
using Somnolencia.Application.Puertos.Entrada;
using Somnolencia.Domain.Entities;

namespace Somnolencia.Application.CasosUso.Escritura;

public sealed class ComandosEscrituraCasoUso : IComandosEscrituraPort
{
    private readonly IDetectorOcularPort _detectorOcular;
    private readonly IAnalizadorSomnolenciaIAPort _analizadorIA;
    private readonly IEventoFatigaRepositoryPort _repositorio;
    private readonly ICacheEstadoOcularPort _cache;
    private readonly IValidator<TelemetriaOcularEntradaDto> _validador;

    public ComandosEscrituraCasoUso(
        IDetectorOcularPort detectorOcular,
        IAnalizadorSomnolenciaIAPort analizadorIA,
        IEventoFatigaRepositoryPort repositorio,
        ICacheEstadoOcularPort cache,
        IValidator<TelemetriaOcularEntradaDto> validador)
    {
        _detectorOcular = detectorOcular;
        _analizadorIA = analizadorIA;
        _repositorio = repositorio;
        _cache = cache;
        _validador = validador;
    }

    public async Task<AlertaSomnolenciaRespuestaDto> ProcesarFotogramaAsync(
        TelemetriaOcularEntradaDto entrada,
        CancellationToken cancellationToken = default)
    {
        await _validador.ValidateAndThrowAsync(entrada, cancellationToken);

        var base64Limpio = entrada.FotogramaBase64.Contains(',')
            ? entrada.FotogramaBase64.Split(',')[1]
            : entrada.FotogramaBase64;

        var imagenBytes = Convert.FromBase64String(base64Limpio);
        var inferencia = await _detectorOcular.ClasificarFotogramaAsync(imagenBytes, cancellationToken);

        bool ojosCerradosConfirmados = entrada.EstadoOcularDetectado switch
        {
            "ABIERTO_PARPADO" => false,
            "CERRADO_PARPADO" => true,
            _ => inferencia.OjosCerrados
        };

        string etiquetaEstado = ojosCerradosConfirmados ? "CERRADO" : "ABIERTO";

        var duracionAcumuladaMs = await _cache.ActualizarDuracionOjosCerradosAsync(
            entrada.ConductorId,
            ojosCerradosConfirmados,
            entrada.DuracionCierreMs,
            cancellationToken
        );

        var evento = new EventoCierreOcular(
            entrada.ConductorId,
            entrada.NombreConductor,
            duracionAcumuladaMs,
            inferencia.Confianza,
            entrada.ValorEar,
            entrada.ValorMar,
            entrada.PuntajeSomnolencia
        );

        if (evento.RequiereAuditoriaContextual())
        {
            try
            {
                var diagnosticoIA = await _analizadorIA.AnalizarFotogramaSomnolenciaAsync(
                    base64Limpio,
                    duracionAcumuladaMs,
                    cancellationToken
                );
                evento.AsignarDiagnosticoIA(diagnosticoIA);
            }
            catch
            {
                evento.AsignarDiagnosticoIA($"Alerta Nivel 1 confirmada (EAR: {entrada.ValorEar:F2}, MAR: {entrada.ValorMar:F2}, Score: {entrada.PuntajeSomnolencia}).");
            }

            var outbox = new OutboxMessage(
                "ALERTA_SOMNOLENCIA_DETECTADA",
                JsonSerializer.Serialize(new
                {
                    evento.Id,
                    evento.ConductorId,
                    evento.NombreConductor,
                    evento.NivelSeveridad,
                    duracionAcumuladaMs,
                    entrada.ValorEar,
                    entrada.ValorMar,
                    entrada.PuntajeSomnolencia
                })
            );

            await _repositorio.RegistrarConOutboxAsync(evento, outbox, cancellationToken);
        }

        return new AlertaSomnolenciaRespuestaDto(
            evento.Id,
            evento.ConductorId,
            evento.NombreConductor,
            $"{etiquetaEstado} - {evento.NivelSeveridad}",
            duracionAcumuladaMs,
            evento.ValorEar,
            evento.ValorMar,
            evento.PuntajeSomnolencia,
            evento.DiagnosticoContextualIA,
            evento.FechaRegistro
        );
    }

    public async Task<bool> EliminarRegistroAdminAsync(
        Guid eventoId,
        string usuarioAdmin,
        CancellationToken cancellationToken = default)
    {
        return await _repositorio.EliminarEventoAsync(eventoId, usuarioAdmin, cancellationToken);
    }
}
