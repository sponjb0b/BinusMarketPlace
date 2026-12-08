# Binus Marketplace

.NET 8 marketplace split into two projects:

| Project | Tech | URL (http profile) |
|---|---|---|
| `BackendAPI` | ASP.NET Core Web API (controllers), EF Core + SQL Server, JWT auth | http://localhost:5019 (Swagger at `/swagger`) |
| `WebClient` | ASP.NET Core Razor Pages + vanilla JS/CSS (no Bootstrap) | http://localhost:5071 |

The WebClient has no database access. Pages are HTML shells, and the browser calls the API (`/api/v1/...`) with `fetch`, sending the JWT stored in `localStorage`.

## Run

1. Create and seed the database on SQL Server Express:
   ```
   sqlcmd -S .\SQLEXPRESS -E -C -f 65001 -i Database\BinusMarketplace.sql
   ```
   Re-running the script resets all data. For a different server, edit `ConnectionStrings:Default` in `BackendAPI/appsettings.json`.
2. Start both projects (two terminals):
   ```
   dotnet run --project BackendAPI --launch-profile http
   dotnet run --project WebClient --launch-profile http
   ```
3. Open http://localhost:5071 and log in with a seed account. All of them use the password `Password123`:
   `steven_alokie25` (seller of the padel rackets, has notifications), `john_doe`, `alex_b`, `jane_s`.

Seed timestamps are relative to when the script ran, for example "Active 2 hours ago".

If you change ports, update `ApiBaseUrl` in `WebClient/appsettings.json` and `Cors:AllowedOrigins` in `BackendAPI/appsettings.json`.
`Jwt:Key` in `BackendAPI/appsettings.json` is a development key. Override it with an environment variable (`Jwt__Key`) outside local dev.

## API (all under `/api/v1`, JSON, JWT required except auth)

| Method | Route | Purpose |
|---|---|---|
| POST | `/auth/register` | Register (409 if the username is taken, age ≥ 13) |
| POST | `/auth/login` | Login. Returns 429 for 5 minutes after 5 consecutive failures on an account |
| GET / PUT | `/users/me` | Get / update profile (multipart, optional photo ≤ 2MB JPG/PNG) |
| PUT | `/users/me/password` | Change password |
| GET | `/products?search=&page=&pageSize=` | Marketplace: other users' unsold products, top 30 |
| GET | `/products/mine?search=&page=&pageSize=` | My Listings, including sold products |
| GET | `/products/{id}` | Detail with images, seller and comments (404 for buyers if sold) |
| POST | `/products` | Create (multipart, 1–10 JPG/PNG images) |
| PUT | `/products/{id}` | Edit (owner only, `keepImageIds` + new `images`) |
| DELETE | `/products/{id}` | Delete (owner only) |
| PATCH | `/products/{id}/sold` | Mark as sold (owner only) |
| POST | `/products/{id}/comments` | Comment (≤ 500 chars). Notifies the seller when the author is a buyer |
| GET | `/notifications` | Latest 20 + unread count |
| POST | `/notifications/read-all` | Mark all as read |

## Submission contents

- `WebClient/`: frontend
- `BackendAPI/`: API. Seed images are in `wwwroot/uploads/`
- `Database/BinusMarketplace.sql`: DDL + DML seed script
- `Database/ERD.md`: ERD (Mermaid)
