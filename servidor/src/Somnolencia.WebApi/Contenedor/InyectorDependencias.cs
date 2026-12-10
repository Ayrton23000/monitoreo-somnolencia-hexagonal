using System;
using FluentValidation;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Polly;
using Polly.Extensions.Http;
using Somnolencia.Application.CasosUso.Escritura;
using Somnolencia.Application.CasosUso.Lectura;
using Somnolencia.Application.DTOs;
using Somnolencia.Application.Mappings;
using Somnolencia.Application.Ports.In;
using Somnolencia.Application.Ports.Out;
using Somnolencia.Application.Puertos.Entrada;
using Somnolencia.Application.UseCases;
using Somnolencia.Application.Validators;
using Somnolencia.Infrastructure.Adapters.Out.AI;
using Somnolencia.Infrastructure.Adapters.Out.Background;
using Somnolencia.Infrastructure.Adapters.Out.Cache;
using Somnolencia.Infrastructure.Adapters.Out.Health;
using Somnolencia.Infrastructure.Adapters.Out.Persistence;
using Somnolencia.Infrastructure.Adapters.Out.Telemetry;
using Somnolencia.Infrastructure.Grpc;

namespace Somnolencia.WebApi.Contenedor;

public static class InyectorDependencias
{
    public static IServiceCollection AgregarModuloAplicacion(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddAutoMapper(cfg => cfg.AddProfile<SomnolenciaMappingProfile>());
        services.AddScoped<IValidator<TelemetriaOcularEntradaDto>, TelemetriaOcularValidator>();
        services.AddScoped<IValidator<CrearUsuarioDto>, CrearUsuarioValidator>();
        services.AddScoped<IValidator<ActualizarCedulaDto>, ActualizarCedulaValidator>();

        services.AddSingleton<IMetricasConsumoPort, InMemoryMetricasConsumoAdapter>();
        services.AddScoped<ISaludSistemaPort, SaludSistemaAdapter>();

        services.AddScoped<IDetectorOcularPort, GrpcKerasDetectorAdapter>();
        services.AddScoped<IEventoFatigaRepositoryPort, PostgresEventoFatigaRepository>();
        services.AddScoped<ICacheEstadoOcularPort, RedisEstadoOcularAdapter>();

        services.AddScoped<IConsultasLecturaPort, ConsultasLecturaCasoUso>();
        services.AddScoped<IComandosEscrituraPort, ComandosEscrituraCasoUso>();
        services.AddScoped<IProcesarFotogramaUseCase, ProcesarFotogramaUseCase>();
        services.AddScoped<IObservarSoporteSistemaUseCase, ObservarSoporteSistemaUseCase>();

        services.AddHealthChecks()
            .AddCheck("api_core", () => Microsoft.Extensions.Diagnostics.HealthChecks.HealthCheckResult.Healthy("API Hexagonal operativa."), tags: new[] { "live" })
            .AddCheck<PostgresHealthCheck>("postgresql", failureStatus: Microsoft.Extensions.Diagnostics.HealthChecks.HealthStatus.Unhealthy, tags: new[] { "ready" })
            .AddCheck<RedisHealthCheck>("redis_cache", failureStatus: Microsoft.Extensions.Diagnostics.HealthChecks.HealthStatus.Degraded, tags: new[] { "ready" })
            .AddCheck<GrpcOcularServiceHealthCheck>("grpc_ia_ocular", failureStatus: Microsoft.Extensions.Diagnostics.HealthChecks.HealthStatus.Degraded, tags: new[] { "ready" });

        services.AddHostedService<OutboxBackgroundWorker>();

        var circuitBreakerPolicy = HttpPolicyExtensions
            .HandleTransientHttpError()
            .CircuitBreakerAsync(3, TimeSpan.FromSeconds(30));

        services.AddHttpClient<IAnalizadorSomnolenciaIAPort, GoogleAIStudioAdapter>()
            .AddPolicyHandler(circuitBreakerPolicy);

        services.AddGrpcClient<OcularClassifier.OcularClassifierClient>(options =>
        {
            options.Address = new Uri(configuration["GRPC_PYTHON_AI_URL"] ?? "http://localhost:50051");
        });

        return services;
    }
}
