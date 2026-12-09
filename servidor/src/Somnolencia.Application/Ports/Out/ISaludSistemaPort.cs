using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using Somnolencia.Application.DTOs;

namespace Somnolencia.Application.Ports.Out;

public interface ISaludSistemaPort
{
    Task<(string EstadoGeneral, IReadOnlyList<EstadoComponenteSaludDto> Componentes)> VerificarSaludAsync(CancellationToken ct = default);
}
