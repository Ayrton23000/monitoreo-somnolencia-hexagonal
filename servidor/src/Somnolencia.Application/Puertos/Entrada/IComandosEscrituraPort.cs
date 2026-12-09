using System;
using System.Threading;
using System.Threading.Tasks;
using Somnolencia.Application.DTOs;

namespace Somnolencia.Application.Puertos.Entrada;

public interface IComandosEscrituraPort
{
    Task<AlertaSomnolenciaRespuestaDto> ProcesarFotogramaAsync(
        TelemetriaOcularEntradaDto entrada,
        CancellationToken cancellationToken = default);

    Task<bool> EliminarRegistroAdminAsync(
        Guid eventoId,
        string usuarioAdmin,
        CancellationToken cancellationToken = default);
}
