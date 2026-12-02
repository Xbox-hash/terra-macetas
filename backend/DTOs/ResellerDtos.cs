namespace TerraMacetas.Api.DTOs;

public class ResellerDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string? BusinessName { get; set; }
    public string Username { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? City { get; set; }
    public bool Active { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateResellerDto
{
    public string Name { get; set; } = string.Empty;
    public string? BusinessName { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
    public string? Phone { get; set; }
    public string? City { get; set; }
    public bool Active { get; set; } = true;
}

public class UpdateResellerDto
{
    public string Name { get; set; } = string.Empty;
    public string? BusinessName { get; set; }
    public string Username { get; set; } = string.Empty;
    /// <summary>Vacío = no cambia la contraseña.</summary>
    public string? NewPassword { get; set; }
    public string? Phone { get; set; }
    public string? City { get; set; }
    public bool Active { get; set; }
}

public class ResellerLoginRequestDto
{
    public string Username { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
}

public class ResellerLoginResponseDto
{
    public string Token { get; set; } = string.Empty;
    public DateTime ExpiresAt { get; set; }
    public ResellerDto Reseller { get; set; } = new();
}

/// <summary>Pedido desde la sección de revendedores: los datos del cliente salen de la cuenta.</summary>
public class CreateResellerOrderDto
{
    public List<OrderItemDto> Items { get; set; } = new();
    /// <summary>Teléfono de contacto para este pedido (si no, se usa el de la cuenta).</summary>
    public string? CustomerPhone { get; set; }
    /// <summary>Ciudad de entrega para este pedido (si no, se usa la de la cuenta).</summary>
    public string? CustomerCity { get; set; }
    public string? Notes { get; set; }
}
