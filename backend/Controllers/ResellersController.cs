using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TerraMacetas.Api.Data;
using TerraMacetas.Api.DTOs;
using TerraMacetas.Api.Models;
using TerraMacetas.Api.Services;

namespace TerraMacetas.Api.Controllers;

/// <summary>Alta, edición y baja de revendedores desde el panel /admin.</summary>
[ApiController]
[Route("api/[controller]")]
[Authorize(Policy = "ManageUsers")]
public class ResellersController : ControllerBase
{
    public const int MinPasswordLength = 6;

    private readonly AppDbContext _context;
    private readonly IPasswordService _passwords;

    public ResellersController(AppDbContext context, IPasswordService passwords)
    {
        _context = context;
        _passwords = passwords;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<ResellerDto>>> GetAll()
    {
        var resellers = await _context.Resellers.AsNoTracking().OrderBy(r => r.Name).ToListAsync();
        return Ok(resellers.Select(MapToDto));
    }

    [HttpPost]
    public async Task<ActionResult<ResellerDto>> Create([FromBody] CreateResellerDto dto)
    {
        var name = (dto.Name ?? string.Empty).Trim();
        var username = NormalizeUsername(dto.Username);

        if (string.IsNullOrWhiteSpace(name)) return BadRequest(new { message = "El nombre del revendedor es obligatorio." });
        if (string.IsNullOrWhiteSpace(username)) return BadRequest(new { message = "El usuario es obligatorio." });
        if ((dto.Password ?? string.Empty).Length < MinPasswordLength)
            return BadRequest(new { message = $"La contraseña debe tener al menos {MinPasswordLength} caracteres." });
        if (await _context.Resellers.AnyAsync(r => r.Username == username))
            return BadRequest(new { message = "Ya existe un revendedor con ese usuario." });

        var reseller = new Reseller
        {
            Name = name,
            BusinessName = Clean(dto.BusinessName),
            Username = username,
            Phone = Clean(dto.Phone),
            City = Clean(dto.City),
            Active = dto.Active,
            CreatedAt = DateTime.UtcNow
        };
        reseller.PasswordHash = _passwords.Hash(reseller, dto.Password!);

        _context.Resellers.Add(reseller);
        await _context.SaveChangesAsync();

        return Created($"/api/resellers/{reseller.Id}", MapToDto(reseller));
    }

    [HttpPut("{id}")]
    public async Task<ActionResult<ResellerDto>> Update(string id, [FromBody] UpdateResellerDto dto)
    {
        var reseller = await _context.Resellers.FindAsync(id);
        if (reseller == null) return NotFound(new { message = "Revendedor no encontrado." });

        var name = (dto.Name ?? string.Empty).Trim();
        var username = NormalizeUsername(dto.Username);

        if (string.IsNullOrWhiteSpace(name)) return BadRequest(new { message = "El nombre del revendedor es obligatorio." });
        if (string.IsNullOrWhiteSpace(username)) return BadRequest(new { message = "El usuario es obligatorio." });
        if (username != reseller.Username && await _context.Resellers.AnyAsync(r => r.Username == username))
            return BadRequest(new { message = "Ya existe otro revendedor con ese usuario." });
        if (!string.IsNullOrEmpty(dto.NewPassword) && dto.NewPassword.Length < MinPasswordLength)
            return BadRequest(new { message = $"La contraseña debe tener al menos {MinPasswordLength} caracteres." });

        reseller.Name = name;
        reseller.BusinessName = Clean(dto.BusinessName);
        reseller.Username = username;
        reseller.Phone = Clean(dto.Phone);
        reseller.City = Clean(dto.City);
        reseller.Active = dto.Active;

        if (!string.IsNullOrEmpty(dto.NewPassword))
        {
            reseller.PasswordHash = _passwords.Hash(reseller, dto.NewPassword);
        }

        await _context.SaveChangesAsync();
        return Ok(MapToDto(reseller));
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(string id)
    {
        var reseller = await _context.Resellers.FindAsync(id);
        if (reseller == null) return NotFound(new { message = "Revendedor no encontrado." });

        // Los pedidos que ya hizo se conservan (guardan el nombre y el canal "Revendedor").
        _context.Resellers.Remove(reseller);
        await _context.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>Usuario sin espacios y en minúsculas, para que el login no dependa de mayúsculas.</summary>
    public static string NormalizeUsername(string? raw) =>
        new string((raw ?? string.Empty).Trim().ToLower().Where(c => !char.IsWhiteSpace(c)).ToArray());

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();

    public static ResellerDto MapToDto(Reseller r) => new()
    {
        Id = r.Id,
        Name = r.Name,
        BusinessName = r.BusinessName,
        Username = r.Username,
        Phone = r.Phone,
        City = r.City,
        Active = r.Active,
        CreatedAt = r.CreatedAt
    };
}
