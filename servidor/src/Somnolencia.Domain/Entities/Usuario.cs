using System;

namespace Somnolencia.Domain.Entities;

public sealed class Usuario
{
    public Guid Id { get; private set; }
    public string Username { get; private set; } = string.Empty;
    public string NombreCompleto { get; private set; } = string.Empty;
    public string Cedula { get; private set; } = string.Empty;
    public string PasswordHash { get; private set; } = string.Empty;
    public string Rol { get; private set; } = string.Empty;

    private Usuario() { }

    public Usuario(Guid id, string username, string nombreCompleto, string cedula, string passwordHash, string rol)
    {
        Id = id;
        Username = username;
        NombreCompleto = nombreCompleto;
        Cedula = cedula;
        PasswordHash = passwordHash;
        Rol = rol;
    }

    public void ActualizarCedula(string nuevaCedula)
    {
        Cedula = nuevaCedula;
    }
}
