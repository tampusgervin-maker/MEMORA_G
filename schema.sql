-- Memora schema for the Freebuff Sites built-in database (Cloudflare D1 / SQLite).
--
-- GENERATED FILE — do not edit by hand.
-- Source of truth: worker/schema.js (the Worker bootstraps D1 from the same
-- constants, so this file can never drift).
--
-- Regenerate with: npm run schema
-- Apply locally with: npm run db:init
--
-- users and notes mirror the original database.sql (kept for reference).
-- sessions and app_meta are Worker infrastructure (PHP kept session state in
-- files; a Worker is stateless).

CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    login_identifier TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    security_question TEXT NOT NULL,
    security_answer_hash TEXT NOT NULL,
    recovery_attempts INTEGER NOT NULL DEFAULT 0,
    recovery_locked_until TEXT,
    role TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );

CREATE UNIQUE INDEX IF NOT EXISTS users_login_identifier_unique ON users (login_identifier);

CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    legacy_id TEXT,
    title TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );

CREATE UNIQUE INDEX IF NOT EXISTS notes_user_legacy_unique ON notes (user_id, legacy_id);

CREATE INDEX IF NOT EXISTS notes_user_updated_at_idx ON notes (user_id, updated_at);

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );

CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

-- ---------------------------------------------------------------------------
-- Sample data. Passwords and normalized security answers are PBKDF2-SHA256
-- verifier strings (iteration count, salt and hash, base64 encoded):
--
--   admin@memora.com     MemoraAdmin2026!   answer: Lisbon
--   clara@example.com    MemoraClara2026    answer: Biscuit
--   james@example.com    MemoraJames2026    answer: Robert
--   priya@example.com    MemoraPriya2026    answer: Mumbai
--   marcus@example.com   MemoraMarcus2026   answer: Chicago
-- ---------------------------------------------------------------------------

INSERT OR IGNORE INTO users
  (id, full_name, login_identifier, password_hash, security_question, security_answer_hash, recovery_attempts, recovery_locked_until, role, created_at)
VALUES
  (1, 'Memora Admin', 'admin@memora.com',
   'pbkdf2$100000$Z/rP5lxBoQDPreYpcR/06A==$F4D+gMGXucdBSurcCWFGz2w3rPGX93PAHdDrQnHYIwc=',
   'What city were you born in?',
   'pbkdf2$100000$MniKkDfwyBe5aYA3QTZXTw==$zPXbmH8FlfpN6RA8eayl5zzVrCHBZWyDg0Cfyyd7UeE=',
   0, NULL, 'admin', '2026-07-02T09:00:00.000Z'),
  (2, 'Clara Bennett', 'clara@example.com',
   'pbkdf2$100000$qkljpVhfQxqkP7qDGmIKqg==$xRgyM+cBpps4kpKdIiHt+lKgRfY2DRjMGeHGqksxxlk=',
   'What is the name of your first pet?',
   'pbkdf2$100000$vrKqTe4hpJyzL6aK2cXVeg==$NDWGzXMi8DqZWMX48vZ2lvzcOAhwJAXCP6WSMkupYjo=',
   0, NULL, 'user', '2026-07-10T08:30:00.000Z'),
  (3, 'James Okafor', 'james@example.com',
   'pbkdf2$100000$9cg3e+pskmnyn7X0/lUq6w==$lSykca7VfyNVQw/JLVmFNOqw8ZoJx4sA0qvIS+cZRUw=',
   'What is your father''s middle name?',
   'pbkdf2$100000$vTVI7pCrwKE2vA2OoXK6kA==$5naDA+YOI4O0PHiaRqOY3bu73j+2CHQllYk7RcyNXVU=',
   0, NULL, 'user', '2026-07-18T16:10:00.000Z'),
  (4, 'Priya Raman', 'priya@example.com',
   'pbkdf2$100000$ttnMCmhCKHNdLnKy4/mxjw==$vnEMmBQcD1P661Vhm8g8SDqACU8ujtDPcijaK6RyjQA=',
   'What city were you born in?',
   'pbkdf2$100000$U6benG9vaT84iBa9CGXNtw==$pUPaYE7olEn6FUscOoEAFMCxhelFR0fyAeHtodoLBu4=',
   0, NULL, 'user', '2026-08-01T11:45:00.000Z'),
  (5, 'Marcus Hale', 'marcus@example.com',
   'pbkdf2$100000$YYFcfZIKhuqrIqqlJhInPQ==$lz9T2mN9P0nshY0kRWJJbtgLFFMI8h9IlbTTO7sMlrM=',
   'What city were you born in?',
   'pbkdf2$100000$yeW9/Bi6KMDaX8e2Ul9F7Q==$asDwczwv8KlL4XfGQxtlmfmJOMU+j/6Dm7I6ODYA2Xw=',
   0, NULL, 'user', '2026-08-08T19:20:00.000Z');

INSERT OR IGNORE INTO notes
  (id, user_id, legacy_id, title, body, created_at, updated_at)
VALUES
  (1, 2, 'sample-clara-1', 'Welcome to Memora',
   'This is your private space to think clearly.

Create notes, capture ideas, and keep track of what matters. Everything is stored in your private workspace.',
   '2026-08-20T09:00:00.000Z', '2026-08-20T09:00:00.000Z'),
  (2, 2, 'sample-clara-2', 'Q3 review — key takeaways',
   'Discussed roadmap priorities for the upcoming quarter.

Key focus areas:
— Performance improvements across mobile
— Redesigned onboarding flow
— API v2 migration deadline: Oct 15
— Reduce time-to-first-value by 30%',
   '2026-08-22T14:30:00.000Z', '2026-08-25T10:15:00.000Z'),
  (3, 2, 'sample-clara-3', 'Reading list',
   '— The Remains of the Day · Kazuo Ishiguro
— Stoner · John Williams
— The Dispossessed · Ursula K. Le Guin
— Parable of the Sower · Octavia Butler
— Housekeeping · Marilynne Robinson',
   '2026-08-26T19:00:00.000Z', '2026-08-28T08:45:00.000Z'),
  (4, 2, 'sample-clara-4', 'Coffee notes',
   'Ethiopia Yirgacheffe — floral, jasmine, bergamot. Best at 93°C, 1:15 ratio.

Kenya AA — blackcurrant, grapefruit. Needs longer bloom, 45s.

Guatemala Huehuetenango — dark chocolate, brown sugar. Great for espresso.',
   '2026-08-27T07:20:00.000Z', '2026-08-29T07:05:00.000Z'),
  (5, 3, 'sample-james-1', 'Sprint planning — week 38',
   'Goals: ship the onboarding redesign, fix payment edge cases, review infra costs.

Blockers: waiting on legal sign-off for new ToS.',
   '2026-08-15T10:00:00.000Z', '2026-08-15T10:00:00.000Z'),
  (6, 3, 'sample-james-2', 'Grocery run',
   '— Oat milk
— Sourdough
— Lemons
— Parmesan
— Olive oil (good one)',
   '2026-08-28T08:00:00.000Z', '2026-08-28T08:00:00.000Z'),
  (7, 4, 'sample-priya-1', 'Film log — August',
   'Chungking Express ★★★★★
In the Mood for Love ★★★★★
Happy Together ★★★★
Fallen Angels ★★★',
   '2026-08-30T21:00:00.000Z', '2026-08-30T21:00:00.000Z');

INSERT INTO app_meta (key, value) VALUES ('seed_version', '1')
  ON CONFLICT (key) DO UPDATE SET value = excluded.value;
