using BackendAPI.Data;
using BackendAPI.Models;
using BackendAPI.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BackendAPI.Controllers;

[ApiController]
[Route("api/v1/auth")]
public class AuthController(AppDbContext db, TokenService tokens) : ControllerBase
{
    private const int MaxFailedAttempts = 5;
    private static readonly TimeSpan LockoutDuration = TimeSpan.FromMinutes(5);

    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest req)
    {
        var username = req.Username.Trim();
        var birth = req.BirthDate!.Value;
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        if (birth > today)
            return BadRequest(new { message = "Tanggal lahir tidak boleh di masa depan", field = "birthDate" });
        if (birth.AddYears(13) > today)
            return BadRequest(new { message = "Usia minimal untuk mendaftar adalah 13 tahun", field = "birthDate" });

        if (await db.Users.AnyAsync(u => u.Username == username))
            return Conflict(new { message = "Username telah digunakan, silakan pilih yang lain", field = "username" });

        db.Users.Add(new User
        {
            Username = username,
            PasswordHash = PasswordHasher.Hash(req.Password),
            FirstName = req.FirstName.Trim(),
            LastName = req.LastName.Trim(),
            BirthDate = birth.ToDateTime(TimeOnly.MinValue),
            Gender = req.Gender,
            PhoneNumber = req.PhoneNumber,
            Address = req.Address.Trim(),
            CreatedAt = DateTime.UtcNow,
        });
        await db.SaveChangesAsync();
        return StatusCode(201, new { message = "Registrasi berhasil!" });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest req)
    {
        var user = await db.Users.FirstOrDefaultAsync(u => u.Username == req.Username.Trim());
        if (user == null)
            return Unauthorized(new { message = "Username atau password salah" });

        var now = DateTime.UtcNow;
        if (user.LockoutUntil > now)
            return StatusCode(429, new { message = "Terlalu banyak percobaan, coba lagi nanti" });

        if (!PasswordHasher.Verify(req.Password, user.PasswordHash))
        {
            user.FailedLoginCount++;
            var locked = user.FailedLoginCount >= MaxFailedAttempts;
            if (locked)
            {
                user.LockoutUntil = now.Add(LockoutDuration);
                user.FailedLoginCount = 0;
            }
            await db.SaveChangesAsync();
            return locked
                ? StatusCode(429, new { message = "Terlalu banyak percobaan, coba lagi nanti" })
                : Unauthorized(new { message = "Username atau password salah" });
        }

        user.FailedLoginCount = 0;
        user.LockoutUntil = null;
        user.LastLoginAt = now;
        await db.SaveChangesAsync();

        return Ok(new
        {
            token = tokens.Create(user),
            user = new { user.Id, user.Username, user.FullName, photoUrl = Request.AbsoluteUrl(user.ProfilePhotoUrl) },
        });
    }
}

public static class UrlExtensions
{
    public static string? AbsoluteUrl(this HttpRequest req, string? path) =>
        string.IsNullOrEmpty(path) ? null : $"{req.Scheme}://{req.Host}{path}";
}
