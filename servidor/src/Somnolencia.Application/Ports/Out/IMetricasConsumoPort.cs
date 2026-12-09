using System.Collections.Generic;
using Somnolencia.Application.DTOs;

namespace Somnolencia.Application.Ports.Out;

public interface IMetricasConsumoPort
{
    void RegistrarPeticion(string metodo, string ruta, int codigoEstado, double latenciaMs);
    IReadOnlyList<MetricaEndpointDto> ObtenerMetricasEndpoints();
    void Reiniciar();
}
