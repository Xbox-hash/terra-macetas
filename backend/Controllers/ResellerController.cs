using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using TerraMacetas.Api.Data;
using TerraMacetas.Api.DTOs;
using TerraMacetas.Api.Models;
using TerraMacetas.Api.Services;

namespace TerraMacetas.Api.Controllers;

/// <summary>
/// Sección de revendedores (/revendedores): login, catálogo con precio mayorista y pedidos.
/// Usa su propio esquema de autenticación (política "Reseller"): los tokens del panel /admin no sirven acá.
/// </summary>
[ApiController]
[Route("api/reseller")]
[Authorize(Policy = "Reseller")]
public class ResellerController : ControllerBase
{
    public const string Channel = "Revendedor";

    private readonly AppDbContext _context;
    private readonly IPasswordService _passwords;
    private readonly ITokenService _tokens;
    private readonly INotificationQueue _queue;
    private readonly IMemoryCache _cache;
    private readonly ILogger<ResellerController> _logger;

    public ResellerController(
        AppDbContext context,
        IPasswordService passwords,
        ITokenService tokens,
        INotificationQueue queue,
        IMemoryCache cache,
        ILogger<ResellerController> logger)
    {
        _context = context;
        _passwords = passwords;
        _tokens = tokens;
        _queue = queue;
        _cache = cache;
        _logger = logger;
    }

    // Bloqueo de fuerza bruta: igual que el login del panel (5 intentos fallidos = 15 min).
    private const int MaxFailedAttempts = 5;
    private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(15);

    private sealed class FailedLogins
    {
        public int Count;
        public DateTime LockoutUntil;
    }

    [AllowAnonymous]
    [EnableRateLimiting("login")]
    [HttpPost("login")]
    public async Task<ActionResult<ResellerLoginResponseDto>> Login([FromBody] ResellerLoginRequestDto request)
    {
        var clientIp = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
        var username = (request.Username ?? string.Empty).Trim().ToLower();
        var key = $"reseller-login-fail:{clientIp}_{username}";
        var now = DateTime.UtcNow;

        if (_cache.TryGetValue<FailedLogins>(key, out var failed) && failed!.LockoutUntil > now)
        {
            var remainingMinutes = Math.Ceiling((failed.LockoutUntil - now).TotalMinutes);
            return StatusCode(429, new { message = $"Demasiados intentos fallidos. Probá de nuevo en {remainingMinutes} minuto(s)." });
        }

        var reseller = await _context.Resellers.FirstOrDefaultAsync(r => r.Username == username && r.Active);
        var check = reseller == null ? PasswordCheck.Invalid : _passwords.Verify(reseller, request.Password ?? string.Empty);

        if (reseller == null || check == PasswordCheck.Invalid)
        {
            var entry = _cache.GetOrCreate(key, e =>
            {
                e.AbsoluteExpirationRelativeToNow = LockoutDuration;
                return new FailedLogins();
            })!;

            if (Interlocked.Increment(ref entry.Count) >= MaxFailedAttempts)
            {
                entry.LockoutUntil = now.Add(LockoutDuration);
                _cache.Set(key, entry, LockoutDuration);
            }

            return Unauthorized(new { message = "Usuario o contraseña incorrectos." });
        }

        _cache.Remove(key);

        if (check == PasswordCheck.ValidNeedsRehash)
        {
            reseller.PasswordHash = _passwords.Hash(reseller, request.Password!);
            await _context.SaveChangesAsync();
        }

        var (token, expiresAt) = _tokens.CreateResellerToken(reseller);
        return Ok(new ResellerLoginResponseDto { Token = token, ExpiresAt = expiresAt, Reseller = ResellersController.MapToDto(reseller) });
    }

    /// <summary>Datos de la cuenta con la que se ingresó.</summary>
    [HttpGet("me")]
    public async Task<ActionResult<ResellerDto>> Me()
    {
        var reseller = await CurrentResellerAsync();
        if (reseller == null) return InactiveAccount();
        return Ok(ResellersController.MapToDto(reseller));
    }

    /// <summary>
    /// Catálogo mayorista: solo productos activos con algún color con precio mayorista, y de cada
    /// pieza solo esos colores. El "price" de cada color trae su precio mayorista, así la tienda
    /// muestra y calcula el carrito con el mismo código que usa para el público.
    /// </summary>
    [HttpGet("products")]
    public async Task<ActionResult<IEnumerable<ProductDto>>> Products()
    {
        if (await CurrentResellerAsync() == null) return InactiveAccount();

        var products = await _context.Products
            .AsNoTracking()
            .Include(p => p.Line)
            .Where(p => p.Active && p.WholesalePrice != null && p.WholesalePrice > 0)
            .OrderByDescending(p => p.Featured)
            .ThenByDescending(p => p.CreatedAt)
            .ToListAsync();

        return Ok(products.Select(ToWholesaleDto).Where(p => p.Colors.Count > 0));
    }

    /// <summary>Pedido de un revendedor: se guarda con el precio mayorista calculado en el servidor.</summary>
    [EnableRateLimiting("orders")]
    [HttpPost("orders")]
    public async Task<ActionResult<OrderDto>> CreateOrder([FromBody] CreateResellerOrderDto dto, CancellationToken ct)
    {
        var reseller = await CurrentResellerAsync();
        if (reseller == null) return InactiveAccount();

        var productIds = (dto.Items ?? new List<OrderItemDto>()).Select(i => i.ProductId).Distinct().ToList();
        var products = await _context.Products
            .AsNoTracking()
            .Where(p => productIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, ct);

        var pricing = OrderPricing.Calculate(dto.Items, products, wholesale: true);
        if (!pricing.IsSuccess)
        {
            return BadRequest(new { message = pricing.Error });
        }

        var phone = string.IsNullOrWhiteSpace(dto.CustomerPhone) ? reseller.Phone : dto.CustomerPhone.Trim();
        var city = string.IsNullOrWhiteSpace(dto.CustomerCity) ? reseller.City : dto.CustomerCity.Trim();

        var order = new Order
        {
            Id = $"ORD-{Guid.NewGuid().ToString("N")[..8].ToUpper()}",
            CustomerName = DisplayName(reseller),
            CustomerPhone = phone,
            CustomerCity = city,
            Notes = dto.Notes?.Trim(),
            Total = pricing.Value!.Total,
            ItemsJson = JsonSerializer.Serialize(pricing.Value.Items),
            Status = "Pendiente",
            PaymentStatus = "Pendiente",
            Channel = Channel,
            ResellerId = reseller.Id,
            CreatedAt = DateTime.UtcNow
        };

        _context.Orders.Add(order);
        await _context.SaveChangesAsync(ct);

        if (!_queue.EnqueueOrderCreated(order.Id))
        {
            _logger.LogWarning("Cola de notificaciones llena; el pedido #{OrderId} se notificará en el próximo reenvío.", order.Id);
        }

        return Ok(OrdersController.MapToDto(order));
    }

    /// <summary>"Negocio (Contacto)" o solo el nombre si no cargó negocio.</summary>
    public static string DisplayName(Reseller r) =>
        string.IsNullOrWhiteSpace(r.BusinessName) ? r.Name : $"{r.BusinessName} ({r.Name})";

    private static ProductDto ToWholesaleDto(Product product)
    {
        var dto = ProductsController.MapToDto(product, isList: true, includeWholesale: true);
        // Solo los colores que se ofrecen a revendedores, con su precio mayorista como precio
        dto.Colors = dto.Colors.Where(c => c.WholesalePrice is > 0).ToList();
        foreach (var color in dto.Colors)
        {
            color.Price = color.WholesalePrice;
            color.WholesalePrice = null;
        }
        dto.Price = dto.Colors.Count > 0 ? dto.Colors.Min(c => c.Price!.Value) : 0;
        dto.WholesalePrice = null;
        return dto;
    }

    /// <summary>
    /// Revendedor del token, solo si sigue activo. Si el admin lo desactiva,
    /// el token deja de servir aunque todavía no haya vencido.
    /// </summary>
    private async Task<Reseller?> CurrentResellerAsync()
    {
        var id = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub");
        if (string.IsNullOrWhiteSpace(id)) return null;
        return await _context.Resellers.AsNoTracking().FirstOrDefaultAsync(r => r.Id == id && r.Active);
    }

    private ObjectResult InactiveAccount() =>
        StatusCode(StatusCodes.Status401Unauthorized, new { message = "Tu cuenta de revendedor no está activa. Comunicate con la tienda." });
}
