using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using TerraMacetas.Api.Data;
using TerraMacetas.Api.Models;
using TerraMacetas.Api.Services;

namespace TerraMacetas.Api.Tests;

/// <summary>Sección de revendedores: cuentas, precio mayorista y pedidos.</summary>
public class ResellerTests : IClassFixture<TerraApiFactory>, IAsyncLifetime
{
    private const string ResellerPassword = "clave-revendedor";

    private readonly TerraApiFactory _factory;
    private readonly HttpClient _admin;
    private readonly HttpClient _visitor;

    public ResellerTests(TerraApiFactory factory)
    {
        _factory = factory;
        _admin = factory.CreateClient();
        _visitor = factory.CreateClient();
    }

    public async Task InitializeAsync()
    {
        await _factory.SeedAsync();

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            if (!await db.Products.AnyAsync(p => p.Id == "prod-mayorista"))
            {
                db.Products.Add(new Product
                {
                    Id = "prod-mayorista", LineId = "line-test", Name = "Maceta Mayorista", Price = 100_000m, WholesalePrice = 70_000m, Active = true,
                    ColorsJson = """[{"Id":"c1","Name":"Blanco","Hex":"#FFFFFF","Price":120000,"WholesalePrice":70000},{"Id":"c2","Name":"Negro","Hex":"#000000","Price":130000}]"""
                });
                db.Products.Add(new Product
                {
                    Id = "prod-mayorista-inactivo", LineId = "line-test", Name = "Inactiva", Price = 50_000m, WholesalePrice = 30_000m, Active = false
                });
                await db.SaveChangesAsync();
            }
        }

        // Tokens generados directamente: el login por HTTP tiene límite de intentos por IP
        // y en los tests todas las llamadas salen de la misma.
        using var tokenScope = _factory.Services.CreateScope();
        var tokens = tokenScope.ServiceProvider.GetRequiredService<ITokenService>();
        var adminUser = await tokenScope.ServiceProvider.GetRequiredService<AppDbContext>().AdminUsers.SingleAsync(u => u.Id == "USR-TEST");
        var (token, _) = tokens.CreateToken(adminUser, new[] { "all", "users", "products" });
        _admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
    }

    public Task DisposeAsync() => Task.CompletedTask;

    /// <summary>Crea un revendedor desde el panel y devuelve un cliente con su sesión iniciada.</summary>
    private async Task<(HttpClient Client, JsonElement Reseller)> NewResellerAsync(string username, string? business = "Vivero Sol")
    {
        var created = await _admin.PostAsJsonAsync("/api/resellers", new
        {
            name = "Ana Pérez", businessName = business, username, password = ResellerPassword, phone = "0981 111 222", city = "Katueté", active = true
        });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var reseller = await created.Content.ReadFromJsonAsync<JsonElement>();

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var entity = await db.Resellers.SingleAsync(r => r.Id == reseller.GetProperty("id").GetString());
        var (token, _) = scope.ServiceProvider.GetRequiredService<ITokenService>().CreateResellerToken(entity);

        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return (client, reseller);
    }

    [Theory]
    [InlineData("GET", "/api/resellers")]
    [InlineData("POST", "/api/resellers")]
    [InlineData("GET", "/api/reseller/products")]
    [InlineData("POST", "/api/reseller/orders")]
    [InlineData("GET", "/api/reseller/me")]
    public async Task Sin_sesion_no_se_accede(string method, string url)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), url)
        {
            Content = method == "POST" ? JsonContent.Create(new { }) : null
        };
        var response = await _visitor.SendAsync(request);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task El_token_de_revendedor_no_sirve_para_el_panel()
    {
        var (reseller, _) = await NewResellerAsync("cruce-panel");

        Assert.Equal(HttpStatusCode.Unauthorized, (await reseller.GetAsync("/api/orders")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await reseller.GetAsync("/api/resellers")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await reseller.GetAsync("/api/dashboard/stats")).StatusCode);
    }

    [Fact]
    public async Task El_token_del_panel_no_sirve_para_la_seccion_de_revendedores()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await _admin.GetAsync("/api/reseller/products")).StatusCode);
    }

    [Fact]
    public async Task Contrasena_incorrecta_se_rechaza()
    {
        await NewResellerAsync("clave-mal");
        var login = await _visitor.PostAsJsonAsync("/api/reseller/login", new { username = "clave-mal", password = "otra-clave" });
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);
    }

    [Fact]
    public async Task El_login_devuelve_un_token_que_sirve_para_la_seccion()
    {
        await NewResellerAsync("login-ok");
        var login = await _visitor.PostAsJsonAsync("/api/reseller/login", new { username = "login-ok", password = ResellerPassword });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var body = await login.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Vivero Sol", body.GetProperty("reseller").GetProperty("businessName").GetString());

        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", body.GetProperty("token").GetString());
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/reseller/me")).StatusCode);
    }

    [Fact]
    public async Task El_usuario_no_distingue_mayusculas_ni_espacios()
    {
        await NewResellerAsync("vivero.norte");
        var login = await _visitor.PostAsJsonAsync("/api/reseller/login", new { username = "  Vivero.Norte ", password = ResellerPassword });
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
    }

    [Fact]
    public async Task Usuario_repetido_se_rechaza()
    {
        await NewResellerAsync("repetido");
        var again = await _admin.PostAsJsonAsync("/api/resellers", new { name = "Otro", username = "REPETIDO", password = ResellerPassword, active = true });
        Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);
    }

    [Fact]
    public async Task La_tienda_publica_nunca_ve_el_precio_mayorista()
    {
        var list = await _visitor.GetFromJsonAsync<JsonElement>("/api/products");
        foreach (var p in list.EnumerateArray())
            Assert.Equal(JsonValueKind.Null, p.GetProperty("wholesalePrice").ValueKind);

        var one = await _visitor.GetFromJsonAsync<JsonElement>("/api/products/prod-mayorista");
        Assert.Equal(JsonValueKind.Null, one.GetProperty("wholesalePrice").ValueKind);
        Assert.Equal(100_000m, one.GetProperty("price").GetDecimal());
    }

    [Fact]
    public async Task El_panel_si_ve_el_precio_mayorista()
    {
        var one = await _admin.GetFromJsonAsync<JsonElement>("/api/products/prod-mayorista");
        Assert.Equal(70_000m, one.GetProperty("wholesalePrice").GetDecimal());
    }

    [Fact]
    public async Task El_catalogo_mayorista_solo_trae_productos_activos_con_precio_mayorista()
    {
        var (reseller, _) = await NewResellerAsync("catalogo");
        var products = (await reseller.GetFromJsonAsync<JsonElement>("/api/reseller/products")).EnumerateArray().ToList();

        Assert.Contains(products, p => p.GetProperty("id").GetString() == "prod-mayorista");
        Assert.DoesNotContain(products, p => p.GetProperty("id").GetString() == "prod-test");              // sin precio mayorista
        Assert.DoesNotContain(products, p => p.GetProperty("id").GetString() == "prod-mayorista-inactivo"); // inactivo

        var mayorista = products.Single(p => p.GetProperty("id").GetString() == "prod-mayorista");
        Assert.Equal(70_000m, mayorista.GetProperty("price").GetDecimal());
        // Solo los colores con precio mayorista, y su "price" es el mayorista
        var colores = mayorista.GetProperty("colors").EnumerateArray().ToList();
        Assert.Single(colores);
        Assert.Equal("Blanco", colores[0].GetProperty("name").GetString());
        Assert.Equal(70_000m, colores[0].GetProperty("price").GetDecimal());
    }

    [Fact]
    public async Task El_pedido_usa_el_precio_mayorista_del_servidor()
    {
        var (reseller, account) = await NewResellerAsync("pedido");

        var response = await reseller.PostAsJsonAsync("/api/reseller/orders", new
        {
            customerCity = "Salto del Guairá",
            items = new[] { new { productId = "prod-mayorista", productName = "Maceta Mayorista (Color: Blanco)", price = 1, quantity = 3, subtotal = 3 } }
        });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var order = await response.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(210_000m, order.GetProperty("total").GetDecimal()); // 3 × 70.000, ignora el precio del navegador y del color
        Assert.Equal("Revendedor", order.GetProperty("channel").GetString());
        Assert.Equal("Vivero Sol (Ana Pérez)", order.GetProperty("customerName").GetString());
        Assert.Equal("0981 111 222", order.GetProperty("customerPhone").GetString()); // de la cuenta
        Assert.Equal("Salto del Guairá", order.GetProperty("customerCity").GetString()); // la del pedido

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var saved = await db.Orders.SingleAsync(o => o.Id == order.GetProperty("id").GetString());
        Assert.Equal(account.GetProperty("id").GetString(), saved.ResellerId);
    }

    [Fact]
    public async Task Un_color_sin_precio_mayorista_no_se_puede_pedir()
    {
        var (reseller, _) = await NewResellerAsync("color-sin-precio");
        var response = await reseller.PostAsJsonAsync("/api/reseller/orders", new
        {
            items = new[] { new { productId = "prod-mayorista", productName = "Maceta Mayorista (Color: Negro)", price = 1, quantity = 1, subtotal = 1 } }
        });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Un_producto_sin_precio_mayorista_no_se_puede_pedir()
    {
        var (reseller, _) = await NewResellerAsync("sin-precio");
        var response = await reseller.PostAsJsonAsync("/api/reseller/orders", new
        {
            items = new[] { new { productId = "prod-test", productName = "Maceta Test", price = 1, quantity = 1, subtotal = 1 } }
        });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Un_revendedor_desactivado_pierde_el_acceso_aunque_tenga_token()
    {
        var (reseller, account) = await NewResellerAsync("desactivar");
        Assert.Equal(HttpStatusCode.OK, (await reseller.GetAsync("/api/reseller/products")).StatusCode);

        var update = await _admin.PutAsJsonAsync($"/api/resellers/{account.GetProperty("id").GetString()}", new
        {
            name = "Ana Pérez", username = "desactivar", active = false
        });
        Assert.Equal(HttpStatusCode.OK, update.StatusCode);

        Assert.Equal(HttpStatusCode.Unauthorized, (await reseller.GetAsync("/api/reseller/products")).StatusCode);
        var login = await _visitor.PostAsJsonAsync("/api/reseller/login", new { username = "desactivar", password = ResellerPassword });
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);
    }

    [Fact]
    public async Task Un_pedido_publico_no_puede_hacerse_pasar_por_revendedor()
    {
        var response = await _visitor.PostAsJsonAsync("/api/orders", new
        {
            customerName = "Cliente", customerPhone = "0981 000 000", customerCity = "Katueté", channel = "Revendedor", total = 1,
            items = new[] { new { productId = "prod-test", productName = "Maceta Test", price = 1, quantity = 1, subtotal = 1 } }
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var order = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("WhatsApp", order.GetProperty("channel").GetString());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-5)]
    public async Task Un_precio_mayorista_invalido_se_rechaza(decimal wholesale)
    {
        var response = await _admin.PostAsJsonAsync("/api/products", new
        {
            lineId = "line-test", name = "Precio raro", active = true,
            colors = new[] { new { id = "c1", name = "Blanco", hex = "#fff", price = 10_000, wholesalePrice = wholesale } }
        });
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
