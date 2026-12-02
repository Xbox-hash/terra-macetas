using System.Text.Json;
using System.Text.RegularExpressions;
using TerraMacetas.Api.DTOs;
using TerraMacetas.Api.Models;

namespace TerraMacetas.Api.Services;

/// <summary>
/// Resultado de una operación que puede fallar por una regla de negocio (patrón Result):
/// en vez de lanzar una excepción o devolver null, se devuelve el error como un valor.
/// </summary>
public record Result<T>(bool IsSuccess, T? Value, string? Error)
{
    public static Result<T> Ok(T value) => new(true, value, null);
    public static Result<T> Fail(string error) => new(false, default, error);
}

public record PricedOrder(List<OrderItemDto> Items, decimal Total);

/// <summary>
/// Calcula el total de un pedido con los precios de la base de datos.
/// Nunca se confía en el precio, subtotal ni total que manda el navegador.
/// </summary>
public static class OrderPricing
{
    public const int MaxItems = 50;
    public const int MaxQuantity = 999;

    private static readonly Regex ColorSuffix = new(@"\(Color:\s*([^)]{1,60})\)\s*$", RegexOptions.IgnoreCase);

    /// <param name="wholesale">
    /// true = pedido de un revendedor: se usa el precio mayorista del producto (igual para todos los colores)
    /// y los productos sin precio mayorista se rechazan.
    /// </param>
    public static Result<PricedOrder> Calculate(
        IReadOnlyCollection<OrderItemDto>? requestedItems,
        IReadOnlyDictionary<string, Product> productsById,
        bool wholesale = false)
    {
        if (requestedItems is null || requestedItems.Count == 0)
            return Result<PricedOrder>.Fail("El pedido no tiene productos.");

        if (requestedItems.Count > MaxItems)
            return Result<PricedOrder>.Fail($"El pedido no puede tener más de {MaxItems} productos distintos.");

        var priced = new List<OrderItemDto>(requestedItems.Count);
        decimal total = 0m;

        foreach (var item in requestedItems)
        {
            if (item.Quantity < 1 || item.Quantity > MaxQuantity)
                return Result<PricedOrder>.Fail($"La cantidad de cada producto debe estar entre 1 y {MaxQuantity}.");

            if (!productsById.TryGetValue(item.ProductId, out var product) || !product.Active)
                return Result<PricedOrder>.Fail("Uno de los productos ya no está disponible. Actualice el carrito e intente de nuevo.");

            // Revendedor: precio mayorista del color elegido. Tienda: precio del color elegido.
            decimal unitPrice;
            if (wholesale)
            {
                var mayorista = WholesaleUnitPrice(product, ColorName(item.ProductName));
                if (mayorista is null)
                    return Result<PricedOrder>.Fail("Uno de los productos ya no está disponible para revendedores en ese color. Actualice el carrito e intente de nuevo.");
                unitPrice = mayorista.Value;
            }
            else
            {
                unitPrice = UnitPrice(product, ColorName(item.ProductName));
            }
            var subtotal = unitPrice * item.Quantity;
            total += subtotal;

            priced.Add(new OrderItemDto
            {
                ProductId = product.Id,
                ProductName = BuildName(product.Name, item.ProductName),
                ProductImage = FirstImage(product.ImagesJson),
                Price = unitPrice,
                Quantity = item.Quantity,
                Subtotal = subtotal
            });
        }

        return Result<PricedOrder>.Ok(new PricedOrder(priced, total));
    }

    /// <summary>Nombre del color que viene al final del nombre: "Vaso Botija (Color: Blanco)".</summary>
    public static string? ColorName(string? clientName)
    {
        var match = ColorSuffix.Match(clientName ?? string.Empty);
        return match.Success ? match.Groups[1].Value.Trim() : null;
    }

    /// <summary>
    /// Precio unitario con los datos de la base: el del color (si existe en el producto y tiene precio
    /// propio) o el precio general. Un color desconocido nunca cambia el precio.
    /// </summary>
    public static decimal UnitPrice(Product product, string? colorName)
    {
        if (string.IsNullOrWhiteSpace(colorName) || string.IsNullOrWhiteSpace(product.ColorsJson)) return product.Price;
        try
        {
            var colors = JsonSerializer.Deserialize<List<ProductColorDto>>(product.ColorsJson);
            var color = colors?.FirstOrDefault(c => string.Equals(c.Name?.Trim(), colorName.Trim(), StringComparison.OrdinalIgnoreCase));
            return color?.Price is > 0 ? color.Price.Value : product.Price;
        }
        catch (JsonException)
        {
            return product.Price;
        }
    }

    /// <summary>
    /// Precio mayorista del color elegido, con los datos de la base. Si no vino color y la pieza
    /// tiene un solo color con precio mayorista, se usa ese. null = no se ofrece a revendedores.
    /// </summary>
    public static decimal? WholesaleUnitPrice(Product product, string? colorName)
    {
        if (string.IsNullOrWhiteSpace(product.ColorsJson)) return null;
        List<ProductColorDto>? colors;
        try
        {
            colors = JsonSerializer.Deserialize<List<ProductColorDto>>(product.ColorsJson);
        }
        catch (JsonException)
        {
            return null;
        }
        var ofrecidos = colors?.Where(c => c.WholesalePrice is > 0).ToList() ?? new List<ProductColorDto>();
        if (string.IsNullOrWhiteSpace(colorName))
            return ofrecidos.Count == 1 ? ofrecidos[0].WholesalePrice : null;
        return ofrecidos.FirstOrDefault(c => string.Equals(c.Name?.Trim(), colorName.Trim(), StringComparison.OrdinalIgnoreCase))?.WholesalePrice;
    }

    // El nombre sale de la base; del navegador solo se toma el color elegido, si vino.
    private static string BuildName(string dbName, string? clientName)
    {
        var match = ColorSuffix.Match(clientName ?? string.Empty);
        return match.Success ? $"{dbName} (Color: {match.Groups[1].Value.Trim()})" : dbName;
    }

    private static string? FirstImage(string? imagesJson)
    {
        if (string.IsNullOrWhiteSpace(imagesJson)) return null;
        try
        {
            return JsonSerializer.Deserialize<List<string>>(imagesJson)?.FirstOrDefault();
        }
        catch (JsonException)
        {
            return null;
        }
    }
}
