using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using Somnolencia.Application.DTOs;
using Somnolencia.Application.Ports.Out;

namespace Somnolencia.Infrastructure.Adapters.Out.Telemetry;

public sealed class InMemoryMetricasConsumoAdapter : IMetricasConsumoPort
{
    private readonly ConcurrentDictionary<(string Metodo, string Ruta), AcumuladorEndpoint> _metricas = new();

    public void RegistrarPeticion(string metodo, string ruta, int codigoEstado, double latenciaMs)
    {
        var clave = (metodo.ToUpperInvariant(), ruta);
        var acumulador = _metricas.GetOrAdd(clave, _ => new AcumuladorEndpoint());
        acumulador.Registrar(codigoEstado, latenciaMs);
    }

    public IReadOnlyList<MetricaEndpointDto> ObtenerMetricasEndpoints()
    {
        return _metricas
            .Select(kv => kv.Value.ConstruirDto(kv.Key.Metodo, kv.Key.Ruta))
            .OrderByDescending(m => m.TotalPeticiones)
            .ThenBy(m => m.Ruta)
            .ToList();
    }

    public void Reiniciar()
    {
        _metricas.Clear();
    }

    private sealed class AcumuladorEndpoint
    {
        private const int CapacidadMuestras = 256;
        private readonly object _sync = new();
        private readonly double[] _muestras = new double[CapacidadMuestras];
        private int _indiceMuestra;
        private int _cantidadMuestras;

        private long _totalPeticiones;
        private long _exitosas2xx;
        private long _errores4xx;
        private long _errores5xx;
        private double _sumaLatenciasMs;
        private double _latenciaMaximaMs;
        private DateTime? _ultimoAccesoUtc;

        public void Registrar(int codigoEstado, double latenciaMs)
        {
            lock (_sync)
            {
                _totalPeticiones++;
                if (codigoEstado is >= 200 and < 400)
                    _exitosas2xx++;
                else if (codigoEstado is >= 400 and < 500)
                    _errores4xx++;
                else if (codigoEstado >= 500)
                    _errores5xx++;

                _sumaLatenciasMs += latenciaMs;
                if (latenciaMs > _latenciaMaximaMs)
                    _latenciaMaximaMs = latenciaMs;

                _muestras[_indiceMuestra] = latenciaMs;
                _indiceMuestra = (_indiceMuestra + 1) % CapacidadMuestras;
                if (_cantidadMuestras < CapacidadMuestras)
                    _cantidadMuestras++;

                _ultimoAccesoUtc = DateTime.UtcNow;
            }
        }

        public MetricaEndpointDto ConstruirDto(string metodo, string ruta)
        {
            lock (_sync)
            {
                double promedio = _totalPeticiones > 0
                    ? Math.Round(_sumaLatenciasMs / _totalPeticiones, 2)
                    : 0;

                double p95 = 0;
                if (_cantidadMuestras > 0)
                {
                    var ordenadas = new double[_cantidadMuestras];
                    Array.Copy(_muestras, ordenadas, _cantidadMuestras);
                    Array.Sort(ordenadas);
                    int idxP95 = (int)Math.Ceiling(0.95 * _cantidadMuestras) - 1;
                    p95 = Math.Round(ordenadas[Math.Clamp(idxP95, 0, _cantidadMuestras - 1)], 2);
                }

                return new MetricaEndpointDto(
                    Metodo: metodo,
                    Ruta: ruta,
                    TotalPeticiones: _totalPeticiones,
                    Exitosas2xx: _exitosas2xx,
                    ErroresCliente4xx: _errores4xx,
                    ErroresServidor5xx: _errores5xx,
                    LatenciaPromedioMs: promedio,
                    LatenciaMaximaMs: Math.Round(_latenciaMaximaMs, 2),
                    LatenciaP95Ms: p95,
                    UltimoAccesoUtc: _ultimoAccesoUtc
                );
            }
        }
    }
}
