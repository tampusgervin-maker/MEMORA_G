# Memora setup (Freebuff / Cloudflare Workers + D1)

Memora no longer needs XAMPP, Apache, PHP or MySQL. The pages and backend logic
run in a single Cloudflare Worker (`worker/index.js`) on Freebuff Sites, and all
data lives in the project's built-in cloud database (D1, a managed SQLite
database exposed to the Worker as `env.DB`).

## Run it locally

```bash
npm install
npm run dev        # wrangler dev on http://0.0.0.0:3000
```

`wrangler dev` creates a local D1 database (`.wrangler/state`) and the Worker
creates the tables and inserts the sample data on the first request. To apply
`schema.sql` by hand instead, run `npm run db:init`.

## Deploy to Freebuff Sites

| Environment | URL |
| --- | --- |
| Production | <https://memora-frdhln.freebuff.site> |
| Preview | <https://memora-frdhln-preview.freebuff.site> |

Each environment has its own D1 database bound as `DB`, and each one creates
its tables and sample data on the first request.

1. `npm run build` checks that `schema.sql` still matches `worker/schema.js` and
   bundles the Worker into `dist/index.js`. Assets are served from `public/`.
2. The checked-in `deploy.json` is the Sites manifest: `dist/index.js` as the
   Worker module plus `public/` as static assets.
3. The site needs a D1 database bound as `DB`. The Worker creates the tables and
   seeds the sample data on the first request, so no manual import is needed.

Freebuff Sites routes every request to the Worker, so `worker/index.js` forwards
unknown paths to the `ASSETS` binding; `public/` never needs special routing.

## Routes

| Page | Old file | Route |
| --- | --- | --- |
| Landing | `index.php` | `/` |
| Sign in | `login.php` | `/login` |
| Sign up | `register.php` | `/register` |
| Password recovery | `forgot-password.php` | `/forgot-password` |
| Sign out | `logout.php` | `/logout` |
| Notes workspace | `notes-dashboard.php` | `/notes` |
| Admin dashboard | `admin-dashboard.php` | `/admin` |
| Notes API | `notes-api.php` | `/api/notes` |

Old `.php` URLs redirect to the matching route, so existing bookmarks still work.

## Sample accounts

| Email | Password | Role | Security answer |
| --- | --- | --- | --- |
| `admin@memora.com` | `MemoraAdmin2026!` | admin | Lisbon |
| `clara@example.com` | `MemoraClara2026` | user | Biscuit |
| `james@example.com` | `MemoraJames2026` | user | Robert |
| `priya@example.com` | `MemoraPriya2026` | user | Mumbai |
| `marcus@example.com` | `MemoraMarcus2026` | user | Chicago |

Security answers are matched case-insensitively with whitespace collapsed, and
five incorrect answers lock recovery for that account for 15 minutes.

## Database

`worker/schema.js` is the single source of truth for the schema and the sample
data; the Worker bootstraps D1 from its constants. `schema.sql` is generated
from it — never edit that file by hand:

```bash
npm run schema         # regenerate schema.sql
npm run schema:check   # fail if schema.sql is stale (part of npm run build)
```

`users` and `notes` mirror the original `database.sql`; MySQL-only details were
translated:

- `BIGINT UNSIGNED AUTO_INCREMENT` → `INTEGER PRIMARY KEY AUTOINCREMENT`
- `TIMESTAMP ... ON UPDATE CURRENT_TIMESTAMP` → `updated_at` is written
  explicitly by the notes API
- `ON DUPLICATE KEY UPDATE` → `ON CONFLICT (user_id, legacy_id) DO NOTHING`
- `FOR UPDATE` row locks → plain conditional reads/writes (D1 has no
  interactive transactions)
- Passwords and security answers are PBKDF2-SHA256 verifier strings instead of
  PHP `password_hash` bcrypt hashes, because bcrypt is not available in the
  Workers runtime

Two extra tables support the stateless runtime: `sessions` (the cookie-backed
server-side session PHP used to keep in files) and `app_meta` (schema/seed
version marker).

Promote an account to administrator by updating its row:

```bash
npx wrangler d1 execute memora --local \
  --command "UPDATE users SET role = 'admin' WHERE login_identifier = 'you@example.com'"
```

Notes are stored in the cloud database and belong to the account that created
them. On first load after this update, notes saved in that browser's local
storage are still imported into the database.
