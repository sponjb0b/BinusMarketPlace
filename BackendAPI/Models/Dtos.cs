using System.ComponentModel.DataAnnotations;

namespace BackendAPI.Models;

// [Required] on strings also rejects whitespace-only values.

public class RegisterRequest
{
    [Required(ErrorMessage = "Username wajib diisi"), MaxLength(50)]
    public string Username { get; set; } = "";

    [Required(ErrorMessage = "First Name wajib diisi"), MaxLength(50)]
    public string FirstName { get; set; } = "";

    [Required(ErrorMessage = "Last Name wajib diisi"), MaxLength(50)]
    public string LastName { get; set; } = "";

    [Required(ErrorMessage = "Password wajib diisi"), MaxLength(100)]
    public string Password { get; set; } = "";

    [Required(ErrorMessage = "Re-type Password wajib diisi"), Compare(nameof(Password), ErrorMessage = "Kata sandi tidak cocok")]
    public string ConfirmPassword { get; set; } = "";

    [Required(ErrorMessage = "Birth of Date wajib diisi")]
    public DateOnly? BirthDate { get; set; }

    [Required(ErrorMessage = "Gender wajib diisi"), RegularExpression("^(Male|Female)$", ErrorMessage = "Gender tidak valid")]
    public string Gender { get; set; } = "";

    [Required(ErrorMessage = "Phone Number wajib diisi"), MaxLength(20), RegularExpression(@"^\d+$", ErrorMessage = "Phone Number hanya boleh berisi angka")]
    public string PhoneNumber { get; set; } = "";

    [Required(ErrorMessage = "Address wajib diisi"), MaxLength(255)]
    public string Address { get; set; } = "";
}

public class LoginRequest
{
    [Required(ErrorMessage = "Username wajib diisi")]
    public string Username { get; set; } = "";

    [Required(ErrorMessage = "Password wajib diisi")]
    public string Password { get; set; } = "";
}

public class UpdateProfileRequest
{
    [Required(ErrorMessage = "First Name wajib diisi"), MaxLength(50)]
    public string FirstName { get; set; } = "";

    [MaxLength(50)]
    public string? LastName { get; set; }

    [Required(ErrorMessage = "Phone Number wajib diisi"), MaxLength(20), RegularExpression(@"^\d+$", ErrorMessage = "Phone Number hanya boleh berisi angka")]
    public string PhoneNumber { get; set; } = "";

    [Required(ErrorMessage = "Address wajib diisi"), MaxLength(255)]
    public string Address { get; set; } = "";

    public IFormFile? Photo { get; set; }
}

public class ChangePasswordRequest
{
    [Required(ErrorMessage = "Current Password wajib diisi")]
    public string CurrentPassword { get; set; } = "";

    [Required(ErrorMessage = "New Password wajib diisi"), MaxLength(100)]
    public string NewPassword { get; set; } = "";

    [Required(ErrorMessage = "Confirm New Password wajib diisi"), Compare(nameof(NewPassword), ErrorMessage = "Sandi baru tidak cocok")]
    public string ConfirmNewPassword { get; set; } = "";
}

public class ProductForm
{
    [Required(ErrorMessage = "Item Name wajib diisi"), MaxLength(100, ErrorMessage = "Item Name maksimal 100 karakter")]
    public string Name { get; set; } = "";

    // String so "1.000" or "-5" fails with our message instead of a generic binding error.
    [Required(ErrorMessage = "Price wajib diisi"), RegularExpression(@"^\d{1,15}$", ErrorMessage = "Price harus berupa angka murni tanpa titik atau koma")]
    public string Price { get; set; } = "";

    [Required(ErrorMessage = "Description wajib diisi"), MaxLength(2000, ErrorMessage = "Description maksimal 2000 karakter")]
    public string Description { get; set; } = "";

    public List<IFormFile> Images { get; set; } = new();

    // Edit only: ids of existing images the seller kept.
    public List<int> KeepImageIds { get; set; } = new();
}

public class CommentRequest
{
    [Required(ErrorMessage = "Komentar tidak boleh kosong"), MaxLength(500, ErrorMessage = "Komentar maksimal 500 karakter")]
    public string Content { get; set; } = "";
}
