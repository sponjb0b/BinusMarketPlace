using BackendAPI.Data;
using BackendAPI.Models;
using BackendAPI.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BackendAPI.Controllers;

[ApiController]
[Authorize]
[Route("api/v1/products")]
public class ProductsController(AppDbContext db, ImageStorage storage) : ControllerBase
{
    private const int MaxResults = 30; // Requirement: list at most the top 30 records.
    private const int MaxImages = 10;
    private const long UploadLimit = MaxImages * ImageStorage.ProductMaxBytes + 1024 * 1024;

    // Marketplace: other users' unsold products.
    [HttpGet]
    public Task<IActionResult> Marketplace(string? search, int page = 1, int pageSize = 8)
    {
        var me = User.UserId();
        return Page(db.Products.Where(p => p.SellerId != me && !p.IsSold), search, page, pageSize);
    }

    // My Listings: the current user's products, including sold ones.
    [HttpGet("mine")]
    public Task<IActionResult> Mine(string? search, int page = 1, int pageSize = 8) =>
        Page(db.Products.Where(p => p.SellerId == User.UserId()), search, page, pageSize);

    private async Task<IActionResult> Page(IQueryable<Product> q, string? search, int page, int pageSize)
    {
        pageSize = Math.Clamp(pageSize, 1, MaxResults);
        if (!string.IsNullOrWhiteSpace(search)) q = q.Where(p => p.Name.Contains(search.Trim()));

        var total = Math.Min(await q.CountAsync(), MaxResults);
        var totalPages = Math.Max(1, (int)Math.Ceiling(total / (double)pageSize));
        page = Math.Clamp(page, 1, totalPages);
        var skip = (page - 1) * pageSize;

        var items = await q.OrderByDescending(p => p.CreatedAt).ThenByDescending(p => p.Id)
            .Skip(skip).Take(Math.Min(pageSize, total - skip))
            .Select(p => new
            {
                p.Id, p.Name, p.Price, p.IsSold,
                imageUrl = p.Images.OrderBy(i => i.SortOrder).Select(i => i.ImageUrl).FirstOrDefault(),
            })
            .ToListAsync();

        return Ok(new
        {
            items = items.Select(p => new { p.Id, p.Name, p.Price, p.IsSold, imageUrl = Request.AbsoluteUrl(p.imageUrl) }),
            page, pageSize, totalItems = total, totalPages,
        });
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var me = User.UserId();
        var p = await db.Products
            .Include(x => x.Seller)
            .Include(x => x.Images)
            .Include(x => x.Comments).ThenInclude(c => c.User)
            .AsSplitQuery()
            .FirstOrDefaultAsync(x => x.Id == id);

        // Sold products are hidden from buyers.
        if (p == null || (p.IsSold && p.SellerId != me)) return NotFound(new { message = "Produk tidak ditemukan" });

        return Ok(new
        {
            p.Id, p.Name, p.Price, p.Description, p.IsSold, p.CreatedAt,
            isOwner = p.SellerId == me,
            images = p.Images.OrderBy(i => i.SortOrder).Select(i => new { i.Id, url = Request.AbsoluteUrl(i.ImageUrl) }),
            seller = new
            {
                p.Seller.Id, name = p.Seller.FullName,
                photoUrl = Request.AbsoluteUrl(p.Seller.ProfilePhotoUrl),
                lastActiveAt = p.Seller.LastLoginAt,
            },
            comments = p.Comments.OrderBy(c => c.CreatedAt).Select(c => new
            {
                c.Id, c.Content, c.CreatedAt,
                userName = c.User.FullName,
                isSeller = c.UserId == p.SellerId,
            }),
        });
    }

    [HttpPost]
    [RequestSizeLimit(UploadLimit)]
    public async Task<IActionResult> Create([FromForm] ProductForm form)
    {
        var error = ValidateForm(form, form.Images.Count);
        if (error != null) return error;

        var product = new Product
        {
            SellerId = User.UserId(),
            Name = form.Name.Trim(),
            Price = long.Parse(form.Price),
            Description = form.Description.Trim(),
            CreatedAt = DateTime.UtcNow,
        };
        for (var i = 0; i < form.Images.Count; i++)
            product.Images.Add(new ProductImage { ImageUrl = await storage.SaveAsync(form.Images[i], "products"), SortOrder = i });

        db.Products.Add(product);
        await db.SaveChangesAsync();
        return StatusCode(201, new { product.Id, message = "Produk berhasil ditambahkan" });
    }

    [HttpPut("{id:int}")]
    [RequestSizeLimit(UploadLimit)]
    public async Task<IActionResult> Update(int id, [FromForm] ProductForm form)
    {
        var (product, denied) = await FindOwned(id, includeImages: true);
        if (denied != null) return denied;

        var removed = product!.Images.Where(i => !form.KeepImageIds.Contains(i.Id)).ToList();
        var error = ValidateForm(form, product.Images.Count - removed.Count + form.Images.Count);
        if (error != null) return error;

        product.Name = form.Name.Trim();
        product.Price = long.Parse(form.Price);
        product.Description = form.Description.Trim();
        product.UpdatedAt = DateTime.UtcNow;

        foreach (var img in removed) product.Images.Remove(img);
        var order = product.Images.Count == 0 ? 0 : product.Images.Max(i => i.SortOrder) + 1;
        foreach (var file in form.Images)
            product.Images.Add(new ProductImage { ImageUrl = await storage.SaveAsync(file, "products"), SortOrder = order++ });

        await db.SaveChangesAsync();
        removed.ForEach(i => storage.Delete(i.ImageUrl));
        return Ok(new { product.Id, message = "Perubahan berhasil disimpan" });
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var (product, denied) = await FindOwned(id, includeImages: true);
        if (denied != null) return denied;

        var urls = product!.Images.Select(i => i.ImageUrl).ToList();
        db.Products.Remove(product);
        await db.SaveChangesAsync();
        urls.ForEach(storage.Delete);
        return Ok(new { message = "Produk berhasil dihapus" });
    }

    [HttpPatch("{id:int}/sold")]
    public async Task<IActionResult> MarkAsSold(int id)
    {
        var (product, denied) = await FindOwned(id, includeImages: false);
        if (denied != null) return denied;

        product!.IsSold = true;
        product.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync();
        return Ok(new { message = "Produk ditandai sebagai SOLD" });
    }

    [HttpPost("{id:int}/comments")]
    public async Task<IActionResult> AddComment(int id, CommentRequest req)
    {
        var me = User.UserId();
        var product = await db.Products.FindAsync(id);
        if (product == null || (product.IsSold && product.SellerId != me)) return NotFound(new { message = "Produk tidak ditemukan" });

        var comment = new Comment { ProductId = id, UserId = me, Content = req.Content.Trim(), CreatedAt = DateTime.UtcNow };
        db.Comments.Add(comment);

        // Trigger: a buyer's comment notifies the seller.
        if (product.SellerId != me)
            db.Notifications.Add(new Notification { RecipientId = product.SellerId, Comment = comment, CreatedAt = comment.CreatedAt });

        await db.SaveChangesAsync();
        return StatusCode(201, new { comment.Id, message = "Komentar berhasil dikirim" });
    }

    private async Task<(Product?, IActionResult?)> FindOwned(int id, bool includeImages)
    {
        IQueryable<Product> q = includeImages ? db.Products.Include(p => p.Images) : db.Products;
        var product = await q.FirstOrDefaultAsync(p => p.Id == id);
        if (product == null) return (null, NotFound(new { message = "Produk tidak ditemukan" }));
        if (product.SellerId != User.UserId()) return (null, StatusCode(403, new { message = "Anda tidak memiliki akses ke produk ini" }));
        return (product, null);
    }

    private IActionResult? ValidateForm(ProductForm form, int imageCount)
    {
        if (long.Parse(form.Price) <= 0) return BadRequest(new { message = "Price harus lebih besar dari 0", field = "price" });
        if (imageCount < 1) return BadRequest(new { message = "Minimal 1 foto wajib dilampirkan", field = "images" });
        if (imageCount > MaxImages) return BadRequest(new { message = "Maksimal 10 foto", field = "images" });
        foreach (var file in form.Images)
        {
            var error = ImageStorage.Validate(file, ImageStorage.ProductMaxBytes);
            if (error != null) return BadRequest(new { message = error, field = "images" });
        }
        return null;
    }
}
