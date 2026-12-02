using System.ComponentModel.DataAnnotations;

namespace TerraMacetas.Api.Models;

/// <summary>
/// Revendedor: compra al precio mayorista desde la sección /revendedores.
/// Lo da de alta el admin desde el panel; no hay registro público.
/// </summary>
public class Reseller
{
    [Key]
    public string Id { get; set; } = $"REV-{Guid.NewGuid().ToString("N")[..8].ToUpper()}";

    /// <summary>Nombre de la persona de contacto.</summary>
    [Required]
    [MaxLength(150)]
    public string Name { get; set; } = string.Empty;

    /// <summary>Nombre del negocio o tienda del revendedor (opcional).</summary>
    [MaxLength(150)]
    public string? BusinessName { get; set; }

    /// <summary>Usuario para ingresar (se guarda en minúsculas).</summary>
    [Required]
    [MaxLength(150)]
    public string Username { get; set; } = string.Empty;

    [Required]
    public string PasswordHash { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? Phone { get; set; }

    [MaxLength(150)]
    public string? City { get; set; }

    public bool Active { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
