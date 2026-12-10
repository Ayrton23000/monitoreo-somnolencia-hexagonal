using System;
using System.Threading;
using System.Threading.Tasks;
using Google.Protobuf;
using Somnolencia.Application.Ports.Out;
using Somnolencia.Infrastructure.Grpc;

namespace Somnolencia.Infrastructure.Adapters.Out.AI;

public sealed class GrpcKerasDetectorAdapter : IDetectorOcularPort
{
    private static DateTime _grpcReintentarDespuesUtc = DateTime.MinValue;
    private readonly OcularClassifier.OcularClassifierClient _grpcClient;

    public GrpcKerasDetectorAdapter(OcularClassifier.OcularClassifierClient grpcClient)
    {
        _grpcClient = grpcClient;
    }

    public async Task<ResultadoInferenciaOcular> ClasificarFotogramaAsync(
        byte[] imagenBytes,
        CancellationToken cancellationToken = default)
    {
        if (DateTime.UtcNow < _grpcReintentarDespuesUtc)
        {
            return new ResultadoInferenciaOcular("FALLBACK_LOCAL", 0.0, false);
        }

        try
        {
            var request = new FotogramaRequest
            {
                ImagenBytes = ByteString.CopyFrom(imagenBytes)
            };

            var reply = await _grpcClient.ClasificarEstadoOcularAsync(
                request,
                deadline: DateTime.UtcNow.AddSeconds(2),
                cancellationToken: cancellationToken
            );

            return new ResultadoInferenciaOcular(
                reply.EstadoOcular,
                reply.Confianza,
                reply.OjosCerrados
            );
        }
        catch
        {
            _grpcReintentarDespuesUtc = DateTime.UtcNow.AddSeconds(15);
            return new ResultadoInferenciaOcular("FALLBACK_LOCAL", 0.0, false);
        }
    }
}
