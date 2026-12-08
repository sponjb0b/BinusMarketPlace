using BackendAPI.Data;
using BackendAPI.Models;
using BackendAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace BackendAPI.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/users/me")]
public class UsersController(AppDbContext db, ImageStorage storage) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get()
    {
        var u = await db.Users.FindAsync(User.UserId());
        return u == null ? Unauthorized() : Ok(ToDto(u));
    }

    [HttpPut]
    [RequestSizeLimit(5 * 1024 * 1024)]
    public async Task<IActionResult> Update([FromForm] UpdateProfileRequest req)
    {
        var u = await db.Users.FindAsync(User.UserId());
        if (u == null) return Unauthorized();

        if (req.Photo != null)
        {
            var error = ImageStorage.Validate(req.Photo, ImageStorage.ProfileMaxBytes);
            if (error != null) return BadRequest(new { message = error, field = "photo" });
            var old = u.ProfilePhotoUrl;
            u.ProfilePhotoUrl = await storage.SaveAsync(req.Photo, "profiles");
            storage.Delete(old);
        }

        u.FirstName = req.FirstName.Trim();
        u.LastName = req.LastName?.Trim() ?? "";
        u.PhoneNumber = req.PhoneNumber;
        u.Address = req.Address.Trim();
        await db.SaveChangesAsync();
        return Ok(ToDto(u));
    }

    [HttpPut("password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest req)
    {
        var u = await db.Users.FindAsync(User.UserId());
        if (u == null) return Unauthorized();
        if (!PasswordHasher.Verify(req.CurrentPassword, u.PasswordHash))
            return BadRequest(new { message = "Current Password salah", field = "currentPassword" });

        u.PasswordHash = PasswordHasher.Hash(req.NewPassword);
        await db.SaveChangesAsync();
        return Ok(new { message = "Password berhasil diperbarui" });
    }

    private object ToDto(User u) => new
    {
        u.Id, u.Username, u.FirstName, u.LastName, u.FullName, u.PhoneNumber, u.Address, u.Gender,
        birthDate = DateOnly.FromDateTime(u.BirthDate),
        photoUrl = Request.AbsoluteUrl(u.ProfilePhotoUrl),
    };
}
