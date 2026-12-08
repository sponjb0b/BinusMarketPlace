# Binus Marketplace - ERD

```mermaid
erDiagram
    Users ||--o{ Products : "sells (SellerId)"
    Products ||--|{ ProductImages : "has 1..10"
    Products ||--o{ Comments : "has"
    Users ||--o{ Comments : "writes"
    Comments ||--o| Notifications : "triggers"
    Users ||--o{ Notifications : "receives (RecipientId)"

    Users {
        int Id PK
        nvarchar(50) Username UK
        nvarchar(200) PasswordHash "PBKDF2-SHA256"
        nvarchar(50) FirstName
        nvarchar(50) LastName
        date BirthDate
        nvarchar(10) Gender "Male | Female"
        nvarchar(20) PhoneNumber "digits only"
        nvarchar(255) Address
        nvarchar(300) ProfilePhotoUrl "nullable"
        datetime2 LastLoginAt "nullable, seller 'Active ... ago'"
        int FailedLoginCount "brute-force counter"
        datetime2 LockoutUntil "nullable, HTTP 429 while set"
        datetime2 CreatedAt
    }
    Products {
        int Id PK
        int SellerId FK
        nvarchar(100) Name
        bigint Price "IDR, > 0"
        nvarchar(2000) Description
        bit IsSold "hidden from buyers when 1"
        datetime2 CreatedAt
        datetime2 UpdatedAt "nullable"
    }
    ProductImages {
        int Id PK
        int ProductId FK
        nvarchar(300) ImageUrl "file under BackendAPI/wwwroot/uploads"
        int SortOrder
    }
    Comments {
        int Id PK
        int ProductId FK
        int UserId FK
        nvarchar(500) Content
        datetime2 CreatedAt
    }
    Notifications {
        int Id PK
        int RecipientId FK "the seller"
        int CommentId FK "buyer name, preview, time come from the comment"
        bit IsRead
        datetime2 CreatedAt
    }
```

## Relationships

| Relationship | Cardinality | On delete |
|---|---|---|
| Users → Products (seller) | 1 : N | Restrict |
| Products → ProductImages | 1 : 1..10 (count enforced by the API) | Cascade |
| Products → Comments | 1 : N | Cascade |
| Users → Comments (author) | 1 : N | Restrict |
| Comments → Notifications | 1 : 0..1 (only buyer comments notify the seller) | Cascade |
| Users → Notifications (recipient) | 1 : N | Restrict |

## Design notes

- Comments double as the buyer/seller chat on a product. A notification stores only a reference to its comment, so the buyer's name, the message preview and the timestamp are never duplicated.
- "Mark as Sold" sets `Products.IsSold = 1` instead of deleting the row. The seller still sees the product in My Listings with a SOLD label, and the marketplace query filters it out.
- Images are stored as physical files. The DB keeps only the relative URL, which keeps rows small and lets the API serve images as static files.
- All timestamps are UTC (`SYSUTCDATETIME()`).
