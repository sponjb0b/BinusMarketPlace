namespace BackendAPI.Services;

// Stores uploads as physical files under wwwroot/uploads/{folder}; the DB keeps the relative URL.
public class ImageStorage(IWebHostEnvironment env)
{
    public const long ProductMaxBytes = 5 * 1024 * 1024;
    public const long ProfileMaxBytes = 2 * 1024 * 1024;

    private static readonly string[] AllowedExtensions = [".jpg", ".jpeg", ".png"];

    // Returns an error message, or null if the file is a real JPG/PNG within the size limit.
    public static string? Validate(IFormFile file, long maxBytes)
    {
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(ext)) return $"Format file {file.FileName} tidak didukung (hanya .jpg, .jpeg, .png)";
        if (file.Length == 0) return $"File {file.FileName} kosong";
        if (file.Length > maxBytes) return $"Ukuran file {file.FileName} melebihi {maxBytes / 1024 / 1024}MB";

        // Check magic bytes so a renamed non-image is rejected.
        Span<byte> head = stackalloc byte[4];
        using var s = file.OpenReadStream();
        if (s.Read(head) < 4) return $"File {file.FileName} bukan gambar yang valid";
        var isJpeg = head[0] == 0xFF && head[1] == 0xD8 && head[2] == 0xFF;
        var isPng = head[0] == 0x89 && head[1] == 0x50 && head[2] == 0x4E && head[3] == 0x47;
        return isJpeg || isPng ? null : $"File {file.FileName} bukan gambar JPG/PNG yang valid";
    }

    public async Task<string> SaveAsync(IFormFile file, string folder)
    {
        var dir = Path.Combine(env.WebRootPath, "uploads", folder);
        Directory.CreateDirectory(dir);
        var name = $"{Guid.NewGuid():N}{Path.GetExtension(file.FileName).ToLowerInvariant()}";
        await using var fs = File.Create(Path.Combine(dir, name));
        await file.CopyToAsync(fs);
        return $"/uploads/{folder}/{name}";
    }

    public void Delete(string? url)
    {
        if (string.IsNullOrEmpty(url) || !url.StartsWith("/uploads/")) return;
        var path = Path.GetFullPath(Path.Combine(env.WebRootPath, url.TrimStart('/')));
        if (path.StartsWith(Path.GetFullPath(env.WebRootPath)) && File.Exists(path)) File.Delete(path);
    }
}
