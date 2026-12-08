using BackendAPI.Data;
using BackendAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BackendAPI.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/notifications")]
public class NotificationsController(AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get()
    {
        var me = User.UserId();
        var mine = db.Notifications.Where(n => n.RecipientId == me);
        var items = await mine.OrderByDescending(n => n.CreatedAt).Take(20)
            .Select(n => new
            {
                n.Id, n.IsRead, n.CreatedAt,
                n.Comment.ProductId,
                productName = n.Comment.Product.Name,
                buyerName = (n.Comment.User.FirstName + " " + n.Comment.User.LastName).Trim(),
                buyerPhotoUrl = n.Comment.User.ProfilePhotoUrl,
                message = n.Comment.Content,
            })
            .ToListAsync();

        return Ok(new
        {
            unreadCount = await mine.CountAsync(n => !n.IsRead),
            items = items.Select(n => new
            {
                n.Id, n.IsRead, n.CreatedAt, n.ProductId, n.productName, n.buyerName, n.message,
                buyerPhotoUrl = Request.AbsoluteUrl(n.buyerPhotoUrl),
            }),
        });
    }

    [HttpPost("read-all")]
    public async Task<IActionResult> MarkAllRead()
    {
        var me = User.UserId();
        await db.Notifications.Where(n => n.RecipientId == me && !n.IsRead)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true));
        return NoContent();
    }
}
