using FluentValidation;
using Somnolencia.Application.DTOs;

namespace Somnolencia.Application.Validators;

public sealed class CrearUsuarioValidator : AbstractValidator<CrearUsuarioDto>
{
    public CrearUsuarioValidator()
    {
        RuleFor(x => x.Username)
            .NotEmpty().WithMessage("El nombre de usuario es obligatorio.")
            .Must(u => u.Trim().Length >= 4 && u.Trim().Length <= 30)
            .WithMessage("El nombre de usuario debe tener entre 4 y 30 caracteres.")
            .Must(u => System.Text.RegularExpressions.Regex.IsMatch(u.Trim(), @"^[a-zA-Z0-9._-]+$"))
            .WithMessage("El nombre de usuario solo permite letras, números, puntos, guiones y guion bajo.");

        RuleFor(x => x.NombreCompleto)
            .NotEmpty().WithMessage("El nombre completo del trabajador es obligatorio.")
            .Must(n => n.Trim().Length >= 5 && n.Trim().Length <= 100)
            .WithMessage("El nombre completo debe tener entre 5 y 100 caracteres.")
            .Must(n => System.Text.RegularExpressions.Regex.IsMatch(n.Trim(), @"^[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ\s().-]+$"))
            .WithMessage("El nombre completo contiene caracteres no válidos.");

        RuleFor(x => x.Cedula)
            .NotEmpty().WithMessage("La cédula es obligatoria.")
            .Must(c => System.Text.RegularExpressions.Regex.IsMatch(c.Trim(), @"^\d{10}$"))
            .WithMessage("La cédula debe contener exactamente 10 dígitos numéricos.");

        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("La contraseña inicial es obligatoria.")
            .MinimumLength(6).WithMessage("La contraseña debe tener al menos 6 caracteres.")
            .MaximumLength(64).WithMessage("La contraseña no debe superar 64 caracteres.");
    }
}

public sealed class ActualizarCedulaValidator : AbstractValidator<ActualizarCedulaDto>
{
    public ActualizarCedulaValidator()
    {
        RuleFor(x => x.Cedula)
            .NotEmpty().WithMessage("La cédula es obligatoria.")
            .Must(c => System.Text.RegularExpressions.Regex.IsMatch(c.Trim(), @"^\d{10}$"))
            .WithMessage("La cédula debe contener exactamente 10 dígitos numéricos.");
    }
}
