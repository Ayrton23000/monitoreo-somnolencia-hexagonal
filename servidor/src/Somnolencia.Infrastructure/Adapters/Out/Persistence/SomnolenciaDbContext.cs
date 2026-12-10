using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Somnolencia.Domain.Entities;

namespace Somnolencia.Infrastructure.Adapters.Out.Persistence;

public sealed class SomnolenciaDbContext : DbContext
{
    public DbSet<EventoFatiga> EventosFatiga => Set<EventoFatiga>();
    public DbSet<EventoCierreOcular> EventosCierreOcular => Set<EventoCierreOcular>();
    public DbSet<OutboxMessage> OutboxMessages => Set<OutboxMessage>();
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    public SomnolenciaDbContext(DbContextOptions<SomnolenciaDbContext> options) : base(options)
    {
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<EventoFatiga>(entity =>
        {
            entity.ToTable("eventos_fatiga");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.NombreConductor).IsRequired().HasMaxLength(150);
            entity.Property(e => e.NivelSeveridad).IsRequired().HasMaxLength(50);

            entity.HasDiscriminator<string>("tipo_evento_fatiga")
                .HasValue<EventoCierreOcular>("CIERRE_OCULAR");

            entity.Property<DateTime>("FechaActualizacion");
            entity.Property<uint>("VersionFila").IsRowVersion();
            entity.HasQueryFilter(e => !e.EstaEliminado);
        });

        modelBuilder.Entity<EventoCierreOcular>(entity =>
        {
            entity.Property(e => e.ValorEar).HasDefaultValue(0.20);
            entity.Property(e => e.ValorMar).HasDefaultValue(0.15);
            entity.Property(e => e.PuntajeSomnolencia).HasDefaultValue(0);
        });

        modelBuilder.Entity<OutboxMessage>(entity =>
        {
            entity.ToTable("outbox_messages");
            entity.HasKey(o => o.Id);
            entity.Property(o => o.TipoEvento).IsRequired().HasMaxLength(100);
            entity.Property(o => o.PayloadJson).IsRequired();
        });

        modelBuilder.Entity<Usuario>(entity =>
        {
            entity.ToTable("usuarios");
            entity.HasKey(u => u.Id);
            entity.Property(u => u.Username).IsRequired().HasMaxLength(60);
            entity.Property(u => u.NombreCompleto).IsRequired().HasMaxLength(150);
            entity.Property(u => u.Cedula).IsRequired().HasMaxLength(10).HasDefaultValue(string.Empty);
            entity.Property(u => u.PasswordHash).IsRequired();
            entity.Property(u => u.Rol).IsRequired().HasMaxLength(30);
            entity.HasIndex(u => u.Username).IsUnique();
        });

        modelBuilder.Entity<AuditLog>(entity =>
        {
            entity.ToTable("audit_logs");
            entity.HasKey(a => a.Id);
            entity.Property(a => a.UsuarioEjecutor).IsRequired().HasMaxLength(60);
            entity.Property(a => a.RolEjecutor).IsRequired().HasMaxLength(30);
            entity.Property(a => a.Accion).IsRequired().HasMaxLength(100);
            entity.Property(a => a.Detalle).IsRequired();
        });

        base.OnModelCreating(modelBuilder);
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        foreach (var entry in ChangeTracker.Entries<EventoFatiga>())
        {
            if (entry.State == EntityState.Added || entry.State == EntityState.Modified)
            {
                entry.Property("FechaActualizacion").CurrentValue = DateTime.Now;
            }
        }

        return base.SaveChangesAsync(cancellationToken);
    }
}
