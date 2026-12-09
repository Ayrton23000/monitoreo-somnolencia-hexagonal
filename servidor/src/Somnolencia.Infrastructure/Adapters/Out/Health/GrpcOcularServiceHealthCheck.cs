using System;
using System.Net.Sockets;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace Somnolencia.Infrastructure.Adapters.Out.Health;

public sealed class GrpcOcularServiceHealthCheck : IHealthCheck
{
    private readonly Uri _grpcUri;

    public GrpcOcularServiceHealthCheck(IConfiguration configuration)
    {
        var rawUrl = configuration["GRPC_PYTHON_AI_URL"] ?? "http://localhost:50051";
        _grpcUri = new Uri(rawUrl);
    }

    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            using var tcp = new TcpClient();
            using var cts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            cts.CancelAfter(TimeSpan.FromSeconds(2));

            await tcp.ConnectAsync(_grpcUri.Host, _grpcUri.Port, cts.Token);
            return HealthCheckResult.Healthy($"Servicio gRPC IA Ocular alcanzable en {_grpcUri.Host}:{_grpcUri.Port}.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Degraded($"Servicio gRPC IA Ocular no alcanzable en {_grpcUri.Host}:{_grpcUri.Port}.", ex);
        }
    }
}
