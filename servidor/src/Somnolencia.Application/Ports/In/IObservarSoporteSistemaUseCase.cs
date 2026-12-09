using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Somnolencia.Application.DTOs;

namespace Somnolencia.Application.Ports.In;

public interface IObservarSoporteSistemaUseCase
{
    Task<TableroSoporteSistemaDto> ObtenerTableroSoporteAsync(
        IReadOnlyList<PoliticaProteccionHttpDto> politicasActivas,
        string entorno,
        CancellationToken ct = default);

    void ReiniciarMetricas();
}
