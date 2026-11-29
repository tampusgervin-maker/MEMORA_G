/**
 * Memora database definition — the single source of truth.
 *
 * Everything about the schema and the sample data lives here. The Worker uses
 * these constants directly when it bootstraps D1, and `schema.sql` is generated
 * from this module by `scripts/write-schema.mjs` (`npm run schema`). The build
 * runs `npm run schema:check`, so the two can never drift.
 *
 * Converted from database.sql (MySQL). MySQL-only details were translated:
 *   BIGINT UNSIGNED AUTO_INCREMENT  -> INTEGER PRIMARY KEY AUTOINCREMENT
 *   TIMESTAMP ON UPDATE CURRENT_TIMESTAMP -> updated_at written by the app
 *   ON DUPLICATE KEY UPDATE         -> ON CONFLICT (user_id, legacy_id) DO NOTHING
 *   SELECT ... FOR UPDATE           -> conditional reads/writes (D1 has no
 *                                      interactive transactions)
 *
 * `sessions` and `app_meta` are Worker infrastructure: PHP kept session state
 * in files, a Worker is stateless.
 */

export const SEED_VERSION = '1';

/** ISO-8601 UTC timestamp with milliseconds, comparable as text. */
export const NOW_SQL = "strftime('%Y-%m-%dT%H:%M:%fZ','now')";

export const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    login_identifier TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    security_question TEXT NOT NULL,
    security_answer_hash TEXT NOT NULL,
    recovery_attempts INTEGER NOT NULL DEFAULT 0,
    recovery_locked_until TEXT,
    role TEXT NOT NULL DEFAULT 'user',
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS users_login_identifier_unique ON users (login_identifier)`,
  `CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    legacy_id TEXT,
    title TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (${NOW_SQL}),
    updated_at TEXT NOT NULL DEFAULT (${NOW_SQL})
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS notes_user_legacy_unique ON notes (user_id, legacy_id)`,
  `CREATE INDEX IF NOT EXISTS notes_user_updated_at_idx ON notes (user_id, updated_at)`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS app_meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
];

/**
 * Sample accounts. `passwordHash` / `answerHash` are PBKDF2-SHA256 verifier
 * strings; `samplePassword` / `sampleAnswer` are the demo credentials, used to
 * generate the documentation comments in schema.sql.
 */
export const SAMPLE_USERS = [
  {
    id: 1,
    fullName: 'Memora Admin',
    identifier: 'admin@memora.com',
    passwordHash: 'pbkdf2$100000$Z/rP5lxBoQDPreYpcR/06A==$F4D+gMGXucdBSurcCWFGz2w3rPGX93PAHdDrQnHYIwc=',
    samplePassword: 'MemoraAdmin2026!',
    question: 'What city were you born in?',
    answerHash: 'pbkdf2$100000$MniKkDfwyBe5aYA3QTZXTw==$zPXbmH8FlfpN6RA8eayl5zzVrCHBZWyDg0Cfyyd7UeE=',
    sampleAnswer: 'Lisbon',
    role: 'admin',
    createdAt: '2026-07-02T09:00:00.000Z',
  },
  {
    id: 2,
    fullName: 'Clara Bennett',
    identifier: 'clara@example.com',
    passwordHash: 'pbkdf2$100000$qkljpVhfQxqkP7qDGmIKqg==$xRgyM+cBpps4kpKdIiHt+lKgRfY2DRjMGeHGqksxxlk=',
    samplePassword: 'MemoraClara2026',
    question: 'What is the name of your first pet?',
    answerHash: 'pbkdf2$100000$vrKqTe4hpJyzL6aK2cXVeg==$NDWGzXMi8DqZWMX48vZ2lvzcOAhwJAXCP6WSMkupYjo=',
    sampleAnswer: 'Biscuit',
    role: 'user',
    createdAt: '2026-07-10T08:30:00.000Z',
  },
  {
    id: 3,
    fullName: 'James Okafor',
    identifier: 'james@example.com',
    passwordHash: 'pbkdf2$100000$9cg3e+pskmnyn7X0/lUq6w==$lSykca7VfyNVQw/JLVmFNOqw8ZoJx4sA0qvIS+cZRUw=',
    samplePassword: 'MemoraJames2026',
    question: "What is your father's middle name?",
    answerHash: 'pbkdf2$100000$vTVI7pCrwKE2vA2OoXK6kA==$5naDA+YOI4O0PHiaRqOY3bu73j+2CHQllYk7RcyNXVU=',
    sampleAnswer: 'Robert',
    role: 'user',
    createdAt: '2026-07-18T16:10:00.000Z',
  },
  {
    id: 4,
    fullName: 'Priya Raman',
    identifier: 'priya@example.com',
    passwordHash: 'pbkdf2$100000$ttnMCmhCKHNdLnKy4/mxjw==$vnEMmBQcD1P661Vhm8g8SDqACU8ujtDPcijaK6RyjQA=',
    samplePassword: 'MemoraPriya2026',
    question: 'What city were you born in?',
    answerHash: 'pbkdf2$100000$U6benG9vaT84iBa9CGXNtw==$pUPaYE7olEn6FUscOoEAFMCxhelFR0fyAeHtodoLBu4=',
    sampleAnswer: 'Mumbai',
    role: 'user',
    createdAt: '2026-08-01T11:45:00.000Z',
  },
  {
    id: 5,
    fullName: 'Marcus Hale',
    identifier: 'marcus@example.com',
    passwordHash: 'pbkdf2$100000$YYFcfZIKhuqrIqqlJhInPQ==$lz9T2mN9P0nshY0kRWJJbtgLFFMI8h9IlbTTO7sMlrM=',
    samplePassword: 'MemoraMarcus2026',
    question: 'What city were you born in?',
    answerHash: 'pbkdf2$100000$yeW9/Bi6KMDaX8e2Ul9F7Q==$asDwczwv8KlL4XfGQxtlmfmJOMU+j/6Dm7I6ODYA2Xw=',
    sampleAnswer: 'Chicago',
    role: 'user',
    createdAt: '2026-08-08T19:20:00.000Z',
  },
];

export const SAMPLE_NOTES = [
  {
    id: 1,
    userId: 2,
    legacyId: 'sample-clara-1',
    title: 'Welcome to Memora',
    body: 'This is your private space to think clearly.\n\nCreate notes, capture ideas, and keep track of what matters. Everything is stored in your private workspace.',
    createdAt: '2026-08-20T09:00:00.000Z',
    updatedAt: '2026-08-20T09:00:00.000Z',
  },
  {
    id: 2,
    userId: 2,
    legacyId: 'sample-clara-2',
    title: 'Q3 review — key takeaways',
    body: 'Discussed roadmap priorities for the upcoming quarter.\n\nKey focus areas:\n— Performance improvements across mobile\n— Redesigned onboarding flow\n— API v2 migration deadline: Oct 15\n— Reduce time-to-first-value by 30%',
    createdAt: '2026-08-22T14:30:00.000Z',
    updatedAt: '2026-08-25T10:15:00.000Z',
  },
  {
    id: 3,
    userId: 2,
    legacyId: 'sample-clara-3',
    title: 'Reading list',
    body: '— The Remains of the Day · Kazuo Ishiguro\n— Stoner · John Williams\n— The Dispossessed · Ursula K. Le Guin\n— Parable of the Sower · Octavia Butler\n— Housekeeping · Marilynne Robinson',
    createdAt: '2026-08-26T19:00:00.000Z',
    updatedAt: '2026-08-28T08:45:00.000Z',
  },
  {
    id: 4,
    userId: 2,
    legacyId: 'sample-clara-4',
    title: 'Coffee notes',
    body: 'Ethiopia Yirgacheffe — floral, jasmine, bergamot. Best at 93°C, 1:15 ratio.\n\nKenya AA — blackcurrant, grapefruit. Needs longer bloom, 45s.\n\nGuatemala Huehuetenango — dark chocolate, brown sugar. Great for espresso.',
    createdAt: '2026-08-27T07:20:00.000Z',
    updatedAt: '2026-08-29T07:05:00.000Z',
  },
  {
    id: 5,
    userId: 3,
    legacyId: 'sample-james-1',
    title: 'Sprint planning — week 38',
    body: 'Goals: ship the onboarding redesign, fix payment edge cases, review infra costs.\n\nBlockers: waiting on legal sign-off for new ToS.',
    createdAt: '2026-08-15T10:00:00.000Z',
    updatedAt: '2026-08-15T10:00:00.000Z',
  },
  {
    id: 6,
    userId: 3,
    legacyId: 'sample-james-2',
    title: 'Grocery run',
    body: '— Oat milk\n— Sourdough\n— Lemons\n— Parmesan\n— Olive oil (good one)',
    createdAt: '2026-08-28T08:00:00.000Z',
    updatedAt: '2026-08-28T08:00:00.000Z',
  },
  {
    id: 7,
    userId: 4,
    legacyId: 'sample-priya-1',
    title: 'Film log — August',
    body: 'Chungking Express ★★★★★\nIn the Mood for Love ★★★★★\nHappy Together ★★★★\nFallen Angels ★★★',
    createdAt: '2026-08-30T21:00:00.000Z',
    updatedAt: '2026-08-30T21:00:00.000Z',
  },
];

/** SQL literal for strings/numbers/NULL, doubling single quotes. */
function sqlValue(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return String(value);
  return `'${String(value).replace(/'/g, "''")}'`;
}

/**
 * Render schema.sql from the constants above. Used by scripts/write-schema.mjs;
 * never hand-edit the generated file.
 */
export function renderSchemaSql() {
  const credentialLines = SAMPLE_USERS.map(
    (user) =>
      `--   ${user.identifier.padEnd(20)} ${user.samplePassword.padEnd(18)} answer: ${user.sampleAnswer}`,
  ).join('\n');

  const userRows = SAMPLE_USERS.map(
    (user) =>
      `  (${user.id}, ${sqlValue(user.fullName)}, ${sqlValue(user.identifier)},\n` +
      `   ${sqlValue(user.passwordHash)},\n` +
      `   ${sqlValue(user.question)},\n` +
      `   ${sqlValue(user.answerHash)},\n` +
      `   0, NULL, ${sqlValue(user.role)}, ${sqlValue(user.createdAt)})`,
  ).join(',\n');

  const noteRows = SAMPLE_NOTES.map(
    (note) =>
      `  (${note.id}, ${note.userId}, ${sqlValue(note.legacyId)}, ${sqlValue(note.title)},\n` +
      `   ${sqlValue(note.body)},\n` +
      `   ${sqlValue(note.createdAt)}, ${sqlValue(note.updatedAt)})`,
  ).join(',\n');

  return `-- Memora schema for the Freebuff Sites built-in database (Cloudflare D1 / SQLite).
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

${SCHEMA_STATEMENTS.join(';\n\n')};

-- ---------------------------------------------------------------------------
-- Sample data. Passwords and normalized security answers are PBKDF2-SHA256
-- verifier strings (iteration count, salt and hash, base64 encoded):
--
${credentialLines}
-- ---------------------------------------------------------------------------

INSERT OR IGNORE INTO users
  (id, full_name, login_identifier, password_hash, security_question, security_answer_hash, recovery_attempts, recovery_locked_until, role, created_at)
VALUES
${userRows};

INSERT OR IGNORE INTO notes
  (id, user_id, legacy_id, title, body, created_at, updated_at)
VALUES
${noteRows};

INSERT INTO app_meta (key, value) VALUES ('seed_version', ${sqlValue(SEED_VERSION)})
  ON CONFLICT (key) DO UPDATE SET value = excluded.value;
`;
}
