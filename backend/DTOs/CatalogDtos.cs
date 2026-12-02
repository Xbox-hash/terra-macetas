namespace TerraMacetas.Api.DTOs;

public class ProductLineDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Image { get; set; } = string.Empty;
    public bool Active { get; set; }
    public bool Featured { get; set; }
    public int ProductsCount { get; set; }
}

public class CreateProductLineDto
{
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Image { get; set; } = string.Empty;
    public bool Active { get; set; } = true;
    public bool Featured { get; set; } = false;
}

public class UpdateProductLineDto
{
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Image { get; set; } = string.Empty;
    public bool Active { get; set; }
    public bool Featured { get; set; }
}

public class ProductColorDto
{
    public string Id { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Hex { get; set; } = string.Empty;
    public string? Image { get; set; }
    /// <summary>Precio de venta de la pieza en este color (obligatorio al guardar).</summary>
    public decimal? Price { get; set; }
    /// <summary>Precio para revendedores en este color; null = este color no se ofrece a revendedores.</summary>
    public decimal? WholesalePrice { get; set; }
}

public class ProductDetailPhotoDto
{
    public string Image { get; set; } = string.Empty;
    public string Caption { get; set; } = string.Empty;
}

public class ProductDto
{
    public string Id { get; set; } = string.Empty;
    public string LineId { get; set; } = string.Empty;
    public string? LineName { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Slug { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    /// <summary>Precio más bajo entre los colores (se calcula al guardar; sirve para ordenar y para "desde").</summary>
    public decimal Price { get; set; }
    /// <summary>Precio mayorista más bajo entre los colores. Solo se completa para el panel /admin; la tienda pública recibe null.</summary>
    public decimal? WholesalePrice { get; set; }
    public List<string> Images { get; set; } = new();
    public string? Dimensions { get; set; }
    public string? Material { get; set; }
    public string? Finish { get; set; }
    public string? ManufacturingTime { get; set; }
    public List<ProductColorDto> Colors { get; set; } = new();
    public string? InstagramUrl { get; set; }
    public List<ProductDetailPhotoDto> DetailPhotos { get; set; } = new();
    public bool Active { get; set; }
    public bool Featured { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class CreateProductDto
{
    public string LineId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    /// <summary>Ya no se usa: el precio sale de los colores. Se acepta para no romper clientes viejos.</summary>
    public decimal Price { get; set; }
    /// <summary>Ya no se usa: el precio mayorista va en cada color.</summary>
    public decimal? WholesalePrice { get; set; }
    public List<string> Images { get; set; } = new();
    public string? Dimensions { get; set; }
    public string? Material { get; set; }
    public string? Finish { get; set; }
    public string? ManufacturingTime { get; set; }
    public List<ProductColorDto>? Colors { get; set; }
    public string? InstagramUrl { get; set; }
    public List<ProductDetailPhotoDto>? DetailPhotos { get; set; }
    public bool Active { get; set; } = true;
    public bool Featured { get; set; } = false;
}

public class UpdateProductDto
{
    public string LineId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    /// <summary>Ya no se usa: el precio sale de los colores. Se acepta para no romper clientes viejos.</summary>
    public decimal Price { get; set; }
    /// <summary>Ya no se usa: el precio mayorista va en cada color.</summary>
    public decimal? WholesalePrice { get; set; }
    public List<string> Images { get; set; } = new();
    public string? Dimensions { get; set; }
    public string? Material { get; set; }
    public string? Finish { get; set; }
    public string? ManufacturingTime { get; set; }
    public List<ProductColorDto>? Colors { get; set; }
    public string? InstagramUrl { get; set; }
    public List<ProductDetailPhotoDto>? DetailPhotos { get; set; }
    public bool Active { get; set; }
    public bool Featured { get; set; }
}
