/* =====================================================================
   Binus Marketplace - Database Script (SQL Server)
   DDL (Create Table) + DML (Seeding)

   Run:  sqlcmd -S .\SQLEXPRESS -E -C -i Database\BinusMarketplace.sql
   Re-running drops and recreates all tables (seed data is restored).

   Seed accounts (password for all: Password123)
     steven_alokie25 | john_doe | alex_b | jane_s

   Seed images live in BackendAPI/wwwroot/uploads/{products,profiles}.
   ===================================================================== */

IF DB_ID(N'BinusMarketplace') IS NULL
    CREATE DATABASE BinusMarketplace;
GO

USE BinusMarketplace;
GO

/* ---------------------------- DDL ---------------------------- */

DROP TABLE IF EXISTS Notifications;
DROP TABLE IF EXISTS Comments;
DROP TABLE IF EXISTS ProductImages;
DROP TABLE IF EXISTS Products;
DROP TABLE IF EXISTS Users;
GO

CREATE TABLE Users (
    Id               INT IDENTITY(1,1) PRIMARY KEY,
    Username         NVARCHAR(50)  NOT NULL,
    PasswordHash     NVARCHAR(200) NOT NULL,          -- PBKDF2$iterations$salt$hash
    FirstName        NVARCHAR(50)  NOT NULL,
    LastName         NVARCHAR(50)  NOT NULL DEFAULT N'',
    BirthDate        DATE          NOT NULL,
    Gender           NVARCHAR(10)  NOT NULL,
    PhoneNumber      NVARCHAR(20)  NOT NULL,
    Address          NVARCHAR(255) NOT NULL,
    ProfilePhotoUrl  NVARCHAR(300) NULL,
    LastLoginAt      DATETIME2     NULL,              -- shown as "Active ... ago" (UTC)
    FailedLoginCount INT           NOT NULL DEFAULT 0, -- brute-force protection
    LockoutUntil     DATETIME2     NULL,
    CreatedAt        DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT UQ_Users_Username UNIQUE (Username),
    CONSTRAINT CK_Users_Gender CHECK (Gender IN (N'Male', N'Female')),
    CONSTRAINT CK_Users_Phone CHECK (PhoneNumber NOT LIKE N'%[^0-9]%')
);

CREATE TABLE Products (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    SellerId    INT            NOT NULL,
    Name        NVARCHAR(100)  NOT NULL,
    Price       BIGINT         NOT NULL,             -- Rupiah, no decimals
    Description NVARCHAR(2000) NOT NULL,
    IsSold      BIT            NOT NULL DEFAULT 0,
    CreatedAt   DATETIME2      NOT NULL DEFAULT SYSUTCDATETIME(),
    UpdatedAt   DATETIME2      NULL,
    CONSTRAINT FK_Products_Users FOREIGN KEY (SellerId) REFERENCES Users(Id),
    CONSTRAINT CK_Products_Price CHECK (Price > 0)
);
CREATE INDEX IX_Products_SellerId ON Products(SellerId);

CREATE TABLE ProductImages (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    ProductId INT           NOT NULL,
    ImageUrl  NVARCHAR(300) NOT NULL,                -- relative path served by the API
    SortOrder INT           NOT NULL DEFAULT 0,
    CONSTRAINT FK_ProductImages_Products FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE CASCADE
);
CREATE INDEX IX_ProductImages_ProductId ON ProductImages(ProductId);

CREATE TABLE Comments (
    Id        INT IDENTITY(1,1) PRIMARY KEY,
    ProductId INT           NOT NULL,
    UserId    INT           NOT NULL,
    Content   NVARCHAR(500) NOT NULL,
    CreatedAt DATETIME2     NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Comments_Products FOREIGN KEY (ProductId) REFERENCES Products(Id) ON DELETE CASCADE,
    CONSTRAINT FK_Comments_Users FOREIGN KEY (UserId) REFERENCES Users(Id)
);
CREATE INDEX IX_Comments_ProductId ON Comments(ProductId);

-- One row per buyer comment, addressed to the product's seller.
CREATE TABLE Notifications (
    Id          INT IDENTITY(1,1) PRIMARY KEY,
    RecipientId INT       NOT NULL,
    CommentId   INT       NOT NULL,
    IsRead      BIT       NOT NULL DEFAULT 0,
    CreatedAt   DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
    CONSTRAINT FK_Notifications_Users FOREIGN KEY (RecipientId) REFERENCES Users(Id),
    CONSTRAINT FK_Notifications_Comments FOREIGN KEY (CommentId) REFERENCES Comments(Id) ON DELETE CASCADE
);
CREATE INDEX IX_Notifications_RecipientId ON Notifications(RecipientId);
GO

/* ---------------------------- DML (Seeding) ---------------------------- */

DECLARE @now DATETIME2 = SYSUTCDATETIME();
DECLARE @pwd NVARCHAR(200) = N'PBKDF2$100000$WXvHfI80OsYay5p+7mASoQ==$vMQLwMFVmtI5wj1MHnohQothhur5LRlr+1NBX5dZsx8='; -- Password123

SET IDENTITY_INSERT Users ON;
INSERT INTO Users (Id, Username, PasswordHash, FirstName, LastName, BirthDate, Gender, PhoneNumber, Address, ProfilePhotoUrl, LastLoginAt, CreatedAt) VALUES
(1, N'steven_alokie25', @pwd, N'Steven', N'',    '2004-05-12', N'Male',   N'081234567890', N'Jl. Daan mogot Blok G No. 77',   N'/uploads/profiles/seed-steven.jpg', DATEADD(MINUTE, -5, @now), DATEADD(DAY, -30, @now)),
(2, N'john_doe',        @pwd, N'John',   N'Doe', '2003-02-20', N'Male',   N'081298765432', N'Jl. Kebon Jeruk Raya No. 27',    NULL,                                 DATEADD(HOUR, -2, @now),   DATEADD(DAY, -30, @now)),
(3, N'alex_b',          @pwd, N'Alex',   N'B',   '2002-11-03', N'Male',   N'081377788899', N'Jl. Anggrek Cakra No. 10',       N'/uploads/profiles/seed-alex.jpg',   DATEADD(MINUTE, -2, @now), DATEADD(DAY, -20, @now)),
(4, N'jane_s',          @pwd, N'Jane',   N'S',   '2005-08-17', N'Female', N'081355544433', N'Jl. Syahdan No. 9, Palmerah',    N'/uploads/profiles/seed-jane.jpg',   DATEADD(HOUR, -1, @now),   DATEADD(DAY, -20, @now));
SET IDENTITY_INSERT Users OFF;

SET IDENTITY_INSERT Products ON;
INSERT INTO Products (Id, SellerId, Name, Price, Description, IsSold, CreatedAt) VALUES
(1, 1, N'Raket Padel Hirostar Alien Pro', 2500000,
 N'Raket padel Hirostar Alien Pro (Tolito Aguirre Signature) dirancang khusus untuk pemain agresif yang ingin mendominasi area net. Profil raket ini menawarkan keseimbangan yang solid, memberikan transisi sempurna bagi pemain yang ingin beralih dari raket hybrid yang lebih ringan ke opsi high-power tanpa mengorbankan stabilitas pukulan.

Spesifikasi & Kondisi Barang:
- Tipe Permainan: Power & Attack (Cocok untuk volleyball agresif dan smash keras).
- Fitur Khusus: Dilengkapi teknologi Anti-Vibration Core untuk meredam getaran maksimal.
- Kondisi: Bekas pakai (pre-loved), material face dan frame masih sangat solid.
- Kelengkapan: Dilengkapi grip hitam bawaan yang masih tebal dan nyaman.', 0, DATEADD(HOUR, -5, @now)),
(2, 1, N'Raket Padel Metalbone CTRL 3.4 2025', 3500000,
 N'Raket padel Adidas Metalbone CTRL 3.4 edisi 2025. Fokus pada kontrol dan presisi, cocok untuk pemain bertahan maupun all-round. Kondisi 95%, lengkap dengan tas bawaan.', 0, DATEADD(HOUR, -6, @now)),
(3, 2, N'Crocs Classic Clog', 300000,
 N'Set sail with this stunning One Piece "Thousand Sunny" edition of the Crocs Classic Clog, a must-have piece for true fans and collectors. This pair is in absolutely pristine condition and has never been worn. It was purchased strictly as a collector''s item and kept purely for display purposes on a shelf. Featuring intricate Thousand Sunny ship elements, including the iconic lion figurehead, Jolly Roger sails, and wood-plank deck styling, this is a flawless piece of memorabilia perfect for anyone looking to showcase their love for the series rather than just everyday footwear.', 0, DATEADD(HOUR, -1, @now)),
(4, 2, N'iPhone 15 1TB', 18000000, N'iPhone 15 1TB warna biru, garansi resmi iBox masih aktif. Fullset dengan kotak dan kabel original, baterai 98%.', 0, DATEADD(HOUR, -2, @now)),
(5, 2, N'Yamaha R6 2012', 100000000, N'Yamaha YZF-R6 tahun 2012, surat lengkap, pajak hidup. Mesin halus, servis rutin di bengkel resmi.', 0, DATEADD(HOUR, -3, @now)),
(6, 2, N'Sepatu tennis Lotto', 1500000, N'Sepatu tennis Lotto ukuran 42, baru dipakai 2 kali. Nyaman untuk lapangan hard court.', 0, DATEADD(HOUR, -4, @now)),
(7, 3, N'Mechanical Keyboard Keychron K2', 950000, N'Keychron K2 hot-swappable, switch brown, koneksi bluetooth dan kabel. Mulus tanpa lecet.', 0, DATEADD(DAY, -1, @now)),
(8, 3, N'Sony WH-1000XM4 Headphone', 2800000, N'Headphone noise cancelling Sony WH-1000XM4, warna hitam, lengkap dengan hard case.', 0, DATEADD(DAY, -2, @now)),
(9, 3, N'Buku Kalkulus Purcell Edisi 9', 120000, N'Buku Kalkulus Purcell edisi 9 jilid 1, kondisi bagus, ada sedikit catatan pensil.', 0, DATEADD(DAY, -3, @now)),
(10, 4, N'Meja Belajar Lipat', 175000, N'Meja belajar lipat kayu, cocok untuk kos. Ukuran 60x40 cm.', 0, DATEADD(DAY, -4, @now)),
(11, 4, N'Kamera Mirrorless Fujifilm X-T200', 7500000, N'Fujifilm X-T200 kit 15-45mm, shutter count rendah, lengkap dengan charger dan strap.', 0, DATEADD(DAY, -5, @now)),
(12, 4, N'Sepeda Lipat Element Pikes', 2200000, N'Sepeda lipat Element Pikes 20 inch, 7 speed. Rutin servis, ban baru diganti.', 0, DATEADD(DAY, -6, @now)),
(13, 4, N'Kursi Gaming Rexus (gambar rusak, contoh fallback image)', 850000, N'Kursi gaming Rexus, sandaran bisa direbahkan. Produk ini sengaja memakai URL gambar yang tidak ada untuk menunjukkan fallback image.', 0, DATEADD(DAY, -7, @now));
SET IDENTITY_INSERT Products OFF;

INSERT INTO ProductImages (ProductId, ImageUrl, SortOrder) VALUES
(1, N'/uploads/products/seed-hirostar-1.jpg', 0),
(1, N'/uploads/products/seed-hirostar-2.jpg', 1),
(2, N'/uploads/products/seed-metalbone-1.jpg', 0),
(3, N'/uploads/products/seed-crocs-1.jpg', 0),
(3, N'/uploads/products/seed-crocs-2.jpg', 1),
(4, N'/uploads/products/seed-iphone-1.jpg', 0),
(5, N'/uploads/products/seed-yamaha-1.jpg', 0),
(6, N'/uploads/products/seed-lotto-1.jpg', 0),
(7, N'/uploads/products/seed-keyboard-1.jpg', 0),
(8, N'/uploads/products/seed-headphone-1.jpg', 0),
(9, N'/uploads/products/seed-kalkulus-1.jpg', 0),
(10, N'/uploads/products/seed-meja-1.jpg', 0),
(11, N'/uploads/products/seed-kamera-1.jpg', 0),
(12, N'/uploads/products/seed-sepeda-1.jpg', 0),
(13, N'/uploads/products/does-not-exist.jpg', 0);

SET IDENTITY_INSERT Comments ON;
INSERT INTO Comments (Id, ProductId, UserId, Content, CreatedAt) VALUES
(1, 3, 1, N'Is this still available?', DATEADD(MINUTE, -50, @now)),
(2, 3, 2, N'Yes, it is! Let me know if you want to COD at campus.', DATEADD(MINUTE, -40, @now)),
(3, 1, 3, N'Apakah harganya bisa di nego menjadi 2.200.000 ?', DATEADD(DAY, -1, @now)),
(4, 2, 4, N'Halo, apakah barang ini masih ada? Saya butuh secepatnya. Tolong kabari ya, terima kasih banyak!', DATEADD(HOUR, -1, @now)),
(5, 1, 3, N'Can the price be negotiated to 2000k? I want to buy the racket.', DATEADD(MINUTE, -2, @now));
SET IDENTITY_INSERT Comments OFF;

-- Buyer comments notify the seller; the seller's own reply (comment 2) does not.
INSERT INTO Notifications (RecipientId, CommentId, IsRead, CreatedAt) VALUES
(2, 1, 0, DATEADD(MINUTE, -50, @now)),
(1, 3, 1, DATEADD(DAY, -1, @now)),
(1, 4, 0, DATEADD(HOUR, -1, @now)),
(1, 5, 0, DATEADD(MINUTE, -2, @now));
GO
