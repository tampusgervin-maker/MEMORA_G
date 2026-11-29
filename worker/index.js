/**
 * Memora — Cloudflare Workers edition.
 *
 * This replaces the XAMPP (PHP + MySQL) application. It serves the same pages,
 * executes the same authentication / notes logic, and stores everything in the
 * Freebuff Sites built-in cloud database (Cloudflare D1, a SQLite database
 * exposed to the Worker as env.DB).
 *
 * Route map (was .php, is now):
 *   index.php            -> /
 *   login.php            -> /login
 *   register.php         -> /register
 *   forgot-password.php  -> /forgot-password
 *   logout.php           -> /logout
 *   notes-dashboard.php  -> /notes
 *   admin-dashboard.php  -> /admin
 *   notes-api.php        -> /api/notes
 */

const SESSION_COOKIE = 'memora_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const ASSET_VERSION = '4';
const PBKDF2_ITERATIONS = 100000;
const MAX_NOTE_BODY_BYTES = 1000000;

const SECURITY_QUESTIONS = [
  'What is the name of your first pet?',
  "What is your father's middle name?",
  "What is your mother's maiden name?",
  'What is the name of your childhood best friend?',
  'What city were you born in?',
  'What was your childhood nickname?',
];

import {
  NOW_SQL,
  SAMPLE_NOTES,
  SAMPLE_USERS,
  SCHEMA_STATEMENTS,
  SEED_VERSION,
} from './schema.js';

/* -------------------------------------------------------------------------- */
/* Bootstrap                                                                  */
/* -------------------------------------------------------------------------- */

let bootstrapPromise = null;

function ensureDatabase(env) {
  if (!env || !env.DB) {
    return Promise.reject(new Error('Database unavailable. Check the Memora database setup.'));
  }
  if (!bootstrapPromise) {
    bootstrapPromise = bootstrapDatabase(env).catch((error) => {
      bootstrapPromise = null;
      throw error;
    });
  }
  return bootstrapPromise;
}

async function bootstrapDatabase(env) {
  const db = env.DB;
  await db.batch(SCHEMA_STATEMENTS.map((sql) => db.prepare(sql)));

  const marker = await db
    .prepare("SELECT value FROM app_meta WHERE key = 'seed_version'")
    .first();
  if (marker && marker.value === SEED_VERSION) return;

  const statements = SAMPLE_USERS.map((user) =>
    db
      .prepare(
        `INSERT OR IGNORE INTO users
           (id, full_name, login_identifier, password_hash, security_question, security_answer_hash, role, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        user.id,
        user.fullName,
        user.identifier,
        user.passwordHash,
        user.question,
        user.answerHash,
        user.role,
        user.createdAt,
      ),
  );

  for (const note of SAMPLE_NOTES) {
    statements.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO notes (id, user_id, legacy_id, title, body, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          note.id,
          note.userId,
          note.legacyId,
          note.title,
          note.body,
          note.createdAt,
          note.updatedAt,
        ),
    );
  }

  statements.push(
    db
      .prepare(
        `INSERT INTO app_meta (key, value) VALUES ('seed_version', ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      )
      .bind(SEED_VERSION),
  );

  await db.batch(statements);
}

/* -------------------------------------------------------------------------- */
/* Small helpers                                                              */
/* -------------------------------------------------------------------------- */

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function byteLength(value) {
  return new TextEncoder().encode(String(value)).length;
}

function normalizeIdentifier(identifier) {
  return String(identifier).trim().toLowerCase();
}

function isValidIdentifier(identifier) {
  const value = String(identifier);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return value.length <= 254;
  }
  return /^[A-Za-z0-9._-]{3,32}$/.test(value);
}

function normalizeSecurityAnswer(answer) {
  return String(answer).trim().replace(/\s+/g, ' ').toLowerCase();
}

function randomHex(bytes) {
  const buffer = new Uint8Array(bytes);
  crypto.getRandomValues(buffer);
  return Array.from(buffer, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function bytesToBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/* -------------------------------------------------------------------------- */
/* Password hashing (PBKDF2-SHA256 via WebCrypto; PHP used password_hash bcrypt) */
/* -------------------------------------------------------------------------- */

async function deriveBits(secret, salt, iterations) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  return crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    key,
    256,
  );
}

async function hashSecret(secret) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = new Uint8Array(await deriveBits(secret, salt, PBKDF2_ITERATIONS));
  return `pbkdf2$${PBKDF2_ITERATIONS}$${bytesToBase64(salt)}$${bytesToBase64(bits)}`;
}

async function verifySecret(secret, storedHash) {
  const parts = String(storedHash || '').split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1000) return false;

  let expected;
  let salt;
  try {
    salt = base64ToBytes(parts[2]);
    expected = base64ToBytes(parts[3]);
  } catch {
    return false;
  }

  const actual = new Uint8Array(await deriveBits(secret, salt, iterations));
  if (actual.length !== expected.length) return false;

  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) {
    difference |= actual[index] ^ expected[index];
  }
  return difference === 0;
}

/* -------------------------------------------------------------------------- */
/* Sessions (server-side, in D1 — the Worker equivalent of PHP sessions)       */
/* -------------------------------------------------------------------------- */

function parseCookies(header) {
  const cookies = {};
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (name) cookies[name] = value;
  }
  return cookies;
}

function sessionCookie(id, maxAge, secure) {
  const parts = [
    `${SESSION_COOKIE}=${id}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

async function loadSession(env, request) {
  const cookies = parseCookies(request.headers.get('Cookie'));
  const candidate = cookies[SESSION_COOKIE];
  const session = { id: null, originalId: null, data: {}, changed: false, destroyed: false };

  if (candidate && /^[a-f0-9]{64}$/.test(candidate)) {
    const row = await env.DB.prepare('SELECT data, expires_at FROM sessions WHERE id = ?')
      .bind(candidate)
      .first();
    if (row && Number(row.expires_at) > Math.floor(Date.now() / 1000)) {
      try {
        const parsed = JSON.parse(row.data);
        if (parsed && typeof parsed === 'object') {
          session.data = parsed;
          session.id = candidate;
          session.originalId = candidate;
        }
      } catch {
        session.data = {};
      }
    }
  }

  return session;
}

function touchSession(session) {
  session.changed = true;
}

function regenerateSession(session) {
  session.id = randomHex(32);
  session.changed = true;
}

function destroySession(session) {
  session.data = {};
  session.destroyed = true;
  session.changed = true;
}

async function persistSession(env, session, url) {
  const secure = url.protocol === 'https:';

  if (session.destroyed) {
    if (session.originalId) {
      await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(session.originalId).run();
    }
    return sessionCookie('', 0, secure);
  }

  if (!session.changed) return null;

  if (!session.id) session.id = randomHex(32);
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;

  await env.DB.prepare(
    `INSERT INTO sessions (id, data, expires_at) VALUES (?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at`,
  )
    .bind(session.id, JSON.stringify(session.data), expiresAt)
    .run();

  if (session.originalId && session.originalId !== session.id) {
    await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(session.originalId).run();
  }
  session.originalId = session.id;

  if (Math.random() < 0.05) {
    await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?')
      .bind(Math.floor(Date.now() / 1000))
      .run();
  }

  return sessionCookie(session.id, SESSION_TTL_SECONDS, secure);
}

function csrfToken(session) {
  if (typeof session.data.csrfToken !== 'string' || session.data.csrfToken.length !== 64) {
    session.data.csrfToken = randomHex(32);
    touchSession(session);
  }
  return session.data.csrfToken;
}

function validCsrfToken(session, submitted) {
  return (
    typeof submitted === 'string' &&
    typeof session.data.csrfToken === 'string' &&
    submitted.length === session.data.csrfToken.length &&
    timingSafeEqual(submitted, session.data.csrfToken)
  );
}

function timingSafeEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function currentUser(session) {
  if (!session.data.userId) return null;
  return {
    id: Number(session.data.userId),
    name: String(session.data.userName ?? 'User'),
    role: String(session.data.userRole ?? 'user'),
  };
}

/* -------------------------------------------------------------------------- */
/* Responses                                                                  */
/* -------------------------------------------------------------------------- */

function html(body, status = 200) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function redirect(location, status = 303) {
  return new Response(null, { status, headers: { Location: location } });
}

function json(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

function forbiddenPage() {
  return html(
    '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><title>Memora</title><link rel="stylesheet" href="/styles.css" /></head><body><div class="auth-shell"><div class="auth-card"><p class="form-message" role="alert">You do not have permission to view this page.</p><div class="auth-footer"><a href="/">Back to Memora</a></div></div></div></body></html>',
    403,
  );
}

function errorPage(message) {
  return html(
    `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><title>Memora</title><link rel="stylesheet" href="/styles.css" /></head><body><div class="auth-shell"><div class="auth-card"><p class="form-message" role="alert">${escapeHtml(message)}</p><div class="auth-footer"><a href="/">Back to Memora</a></div></div></div></body></html>`,
    500,
  );
}

/* -------------------------------------------------------------------------- */
/* Pages                                                                      */
/* -------------------------------------------------------------------------- */

function layout(title, body, bodyAttributes = '') {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <link rel="stylesheet" href="/styles.css" />
  </head>
  <body${bodyAttributes ? ` ${bodyAttributes}` : ''}>
${body}
  </body>
</html>
`;
}

function landingPage() {
  return layout(
    'Memora | Home',
    `    <header class="container topbar">
      <div class="brand">
        <span class="brand-mark"></span>
        <span class="brand-name">Memora</span>
      </div>

      <nav class="nav" aria-label="Main navigation">
        <a href="/#features">Features</a>
        <a href="/#privacy">Privacy</a>
        <a href="/register">Sign up</a>
        <a href="/login" class="btn btn-secondary">Sign in</a>
      </nav>
    </header>

    <main class="container hero">
      <section>
        <div class="eyebrow">Personal notes • calm workflow</div>
        <h1>Make room for your best ideas.</h1>
        <p>
          Memora is a thoughtful note-taking website for turning quick sparks into
          organized, useful writing.
        </p>

        <div class="hero-actions">
          <a class="btn btn-primary" href="/register">Create your account</a>
          <a class="btn btn-secondary" href="/login">Sign in</a>
        </div>

        <div class="stats">
          <div>
            <div class="stat-value">12k+</div>
            <div class="stat-label">saved notes</div>
          </div>
          <div>
            <div class="stat-value">4.9/5</div>
            <div class="stat-label">happy writers</div>
          </div>
          <div>
            <div class="stat-value">24/7</div>
            <div class="stat-label">private access</div>
          </div>
        </div>
      </section>

      <aside class="preview-card" aria-label="App preview">
        <div class="workspace-window">
          <div class="workspace-header">
            <div class="workspace-title">
              <span class="brand-mark" style="width: 10px; height: 10px;"></span>
              <span>memora.app</span>
            </div>
            <span class="workspace-badge">Live workspace</span>
          </div>

          <div class="workspace-body">
            <div class="focus-panel">
              <div class="label">Today</div>
              <h3>Designing the next chapter</h3>
            </div>

            <div class="task-list">
              <div class="task-item"><span class="task-dot"></span><span>Outline the launch copy</span></div>
              <div class="task-item"><span class="task-dot"></span><span>Book the customer feedback call</span></div>
              <div class="task-item"><span class="task-dot"></span><span>Collect experiments for next week</span></div>
            </div>
          </div>
        </div>
      </aside>
    </main>

    <section class="container features" id="features">
      <div class="section-tag">Why Memora</div>
      <div class="feature-grid">
        <article class="feature-card">
          <div class="feature-icon">✦</div>
          <h3>Clear thinking</h3>
          <p>Write, refine, and return to ideas without losing momentum.</p>
        </article>

        <article class="feature-card">
          <div class="feature-icon">✦</div>
          <h3>Private by default</h3>
          <p>Everything stays focused in one personal workspace.</p>
        </article>

        <article class="feature-card" id="privacy">
          <div class="feature-icon">✦</div>
          <h3>Built for rhythm</h3>
          <p>Capture fresh thoughts and keep your next move in view.</p>
        </article>
      </div>
    </section>
`,
  );
}

/* Password input with a show/hide (eye) toggle so a typo — especially in the
   confirmation field — can be spotted before submitting. public/script.js wires
   the button up; it still works as a normal password field without JavaScript. */
function passwordField({ id, name, label, autocomplete, minlength, maxlength }) {
  const constraints = [
    minlength ? `minlength="${minlength}"` : '',
    maxlength ? `maxlength="${maxlength}"` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return `            <label for="${id}">${label}</label>
            <div class="password-field">
              <input id="${id}" name="${name}" type="password"${constraints ? ` ${constraints}` : ''} autocomplete="${autocomplete}" required />
              <button type="button" class="password-toggle" data-password-toggle aria-controls="${id}" aria-pressed="false" aria-label="Show password" title="Show password">
                <svg class="password-icon password-icon-show" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M1.8 12s4-7 10.2-7 10.2 7 10.2 7-4 7-10.2 7S1.8 12 1.8 12Z" /><circle cx="12" cy="12" r="3.2" /></svg>
                <svg class="password-icon password-icon-hide" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 2l20 20" /><path d="M10 5.3A10.9 10.9 0 0 1 12 5c6.2 0 10.2 7 10.2 7a18 18 0 0 1-3.6 4.2" /><path d="M6.4 6.9A17.6 17.6 0 0 0 1.8 12s4 7 10.2 7a10.7 10.7 0 0 0 4-.8" /><path d="M9.9 9.9a3.2 3.2 0 0 0 4.4 4.4" /></svg>
              </button>
            </div>`;
}

function loginPage({ session, identifier = '', error = '', registered = false, reset = false }) {
  const notices = [];
  if (registered) {
    notices.push('<p class="form-success" role="status">Your account is ready. Sign in to continue.</p>');
  } else if (reset) {
    notices.push(
      '<p class="form-success" role="status">Your password has been reset. Sign in with your new password.</p>',
    );
  }
  if (error !== '') {
    notices.push(`<p class="form-message" role="alert">${escapeHtml(error)}</p>`);
  }

  return layout(
    'Memora | Sign In',
    `    <div class="auth-shell">
      <div class="auth-card">
        <div class="auth-header">
          <div class="auth-brand">
            <span class="brand-mark"></span>
            <span class="brand-name">Memora</span>
          </div>
          <p class="subtitle">Your private space to think clearly.</p>
        </div>

        <form action="/login" method="post">
          <input type="hidden" name="csrf_token" value="${escapeHtml(csrfToken(session))}" />
          <div class="form-field">
            <label for="identifier">Email or username</label>
            <input id="identifier" name="identifier" type="text" autocomplete="username" value="${escapeHtml(identifier)}" required />
          </div>

          <div class="form-field">
${passwordField({ id: 'password', name: 'password', label: 'Password', autocomplete: 'current-password' })}
          </div>

          <div class="auth-links">
            <a href="/forgot-password">Forgot password?</a>
          </div>

          ${notices.join('\n          ')}
          <button type="submit" class="btn btn-primary auth-submit">Sign in</button>
        </form>

        <div class="auth-footer">New to Memora? <a href="/register">Create an account</a></div>
      </div>
    </div>

    <script src="/script.js?v=${ASSET_VERSION}"></script>
`,
  );
}

function registerPage({ session, fullName = '', identifier = '', selectedQuestion = '', error = '' }) {
  const options = SECURITY_QUESTIONS.map(
    (question) =>
      `                <option value="${escapeHtml(question)}" ${selectedQuestion === question ? 'selected' : ''}>${escapeHtml(question)}</option>`,
  ).join('\n');

  return layout(
    'Memora | Sign Up',
    `    <div class="auth-shell">
      <div class="auth-card">
        <div class="auth-header">
          <a class="auth-brand" href="/">
            <span class="brand-mark"></span>
            <span class="brand-name">Memora</span>
          </a>
          <p class="subtitle">Create your private space.</p>
        </div>

        <form action="/register" method="post">
          <input type="hidden" name="csrf_token" value="${escapeHtml(csrfToken(session))}" />
          <div class="form-field">
            <label for="full-name">Full name</label>
            <input id="full-name" name="full_name" type="text" maxlength="120" autocomplete="name" value="${escapeHtml(fullName)}" required />
          </div>
          <div class="form-field">
            <label for="identifier">Email address or username</label>
            <input id="identifier" name="identifier" type="text" maxlength="254" autocomplete="username" value="${escapeHtml(identifier)}" required />
          </div>
          <div class="form-field">
${passwordField({ id: 'password', name: 'password', label: 'Password', autocomplete: 'new-password', minlength: 10, maxlength: 72 })}
          </div>
          <div class="form-field">
${passwordField({ id: 'confirm-password', name: 'confirm_password', label: 'Confirm password', autocomplete: 'new-password', minlength: 10, maxlength: 72 })}
          </div>
          <div class="auth-section-label">Security question</div>
          <div class="form-field">
            <label for="security-question">Choose a question</label>
            <select id="security-question" name="security_question" required>
              <option value="" disabled ${selectedQuestion === '' ? 'selected' : ''}>Select a security question</option>
${options}
            </select>
          </div>
          <div class="form-field">
            <label for="security-answer">Your answer</label>
            <input id="security-answer" name="security_answer" type="text" maxlength="72" autocomplete="off" required />
          </div>

          ${error !== '' ? `<p class="form-message" role="alert">${escapeHtml(error)}</p>` : ''}
          <button type="submit" class="btn btn-primary auth-submit">Create account</button>
        </form>

        <div class="auth-footer">
          Already have an account? <a href="/login">Sign in</a>
          <p class="security-note">Security answers are hashed. Choose an answer you can remember and enter it the same way during recovery.</p>
        </div>
      </div>
    </div>

    <script src="/script.js?v=${ASSET_VERSION}"></script>
`,
  );
}

function forgotPasswordPage({ session, stage, error = '', identifier = '', question = '' }) {
  let form;

  if (stage === 'identifier') {
    form = `          <form action="/forgot-password" method="post">
            <input type="hidden" name="csrf_token" value="${escapeHtml(csrfToken(session))}" />
            <input type="hidden" name="action" value="lookup" />
            <div class="form-field">
              <label for="identifier">Email address or username</label>
              <input id="identifier" name="identifier" type="text" autocomplete="username" value="${escapeHtml(identifier)}" required />
            </div>
            ${error !== '' ? `<p class="form-message" role="alert">${escapeHtml(error)}</p>` : ''}
            <button type="submit" class="btn btn-primary auth-submit">Find my account</button>
          </form>`;
  } else if (stage === 'answer') {
    form = `          <div class="recovery-question">${escapeHtml(question)}</div>
          <form action="/forgot-password" method="post">
            <input type="hidden" name="csrf_token" value="${escapeHtml(csrfToken(session))}" />
            <input type="hidden" name="action" value="verify" />
            <div class="form-field">
              <label for="security-answer">Your answer</label>
              <input id="security-answer" name="security_answer" type="text" maxlength="72" autocomplete="off" required />
            </div>
            ${error !== '' ? `<p class="form-message" role="alert">${escapeHtml(error)}</p>` : ''}
            <button type="submit" class="btn btn-primary auth-submit">Verify answer</button>
          </form>`;
  } else {
    form = `          <form action="/forgot-password" method="post">
            <input type="hidden" name="csrf_token" value="${escapeHtml(csrfToken(session))}" />
            <input type="hidden" name="action" value="reset" />
            <div class="form-field">
${passwordField({ id: 'password', name: 'password', label: 'New password', autocomplete: 'new-password', minlength: 10, maxlength: 72 })}
            </div>
            <div class="form-field">
${passwordField({ id: 'confirm-password', name: 'confirm_password', label: 'Confirm new password', autocomplete: 'new-password', minlength: 10, maxlength: 72 })}
            </div>
            ${error !== '' ? `<p class="form-message" role="alert">${escapeHtml(error)}</p>` : ''}
            <button type="submit" class="btn btn-primary auth-submit">Reset password</button>
          </form>`;
  }

  return layout(
    'Memora | Password Recovery',
    `    <div class="auth-shell">
      <div class="auth-card">
        <div class="auth-header">
          <a class="auth-brand" href="/">
            <span class="brand-mark"></span>
            <span class="brand-name">Memora</span>
          </a>
          <p class="subtitle">Recover access to your account.</p>
        </div>

${form}

        <div class="auth-footer"><a href="/login">Back to sign in</a></div>
      </div>
    </div>

    <script src="/script.js?v=${ASSET_VERSION}"></script>
`,
  );
}

function notesDashboardPage({ session, user }) {
  return layout(
    'Memora | Notes',
    `    <div class="dashboard-shell">
      <aside class="sidebar">
        <div class="sidebar-header">
          <div class="row">
            <div class="brand" style="gap: 8px;">
              <span class="brand-mark"></span>
              <span class="brand-name" style="font-size: 1.6rem;">Memora</span>
            </div>
            <span class="user-tag">0</span>
          </div>
          <div style="margin-top: 14px;">
            <button class="btn btn-primary new-note-btn" style="width: 100%;" type="button" disabled>+ New note</button>
          </div>
        </div>

        <div class="note-list">
        </div>

        <div class="profile-box">
          <div>
            <div class="profile-name">${escapeHtml(user.name)}</div>
            <div class="profile-status">Signed in</div>
          </div>
          <a href="/logout" class="small-btn logout-btn">Logout</a>
        </div>
      </aside>

      <main class="content-area">
        <div class="note-editor">
          <div class="note-editor-header">
            <div class="note-date">No note selected</div>
            <button class="small-btn delete-note-btn" style="margin-top: 10px;" type="button" disabled>Delete</button>
          </div>

          <input id="note-title" class="note-title-input" type="text" value="" disabled />
          <div class="note-divider"></div>
          <textarea id="note-body" class="note-body" disabled></textarea>
          <p id="notes-message" class="form-message" role="alert" hidden></p>
        </div>
      </main>
    </div>

    <script src="/script.js?v=${ASSET_VERSION}"></script>
`,
    `data-page="notes" data-auth-role="user" data-user-id="${escapeHtml(String(user.id))}" data-user-name="${escapeHtml(user.name)}" data-csrf-token="${escapeHtml(csrfToken(session))}"`,
  );
}

function adminDashboardPage({ session, user, users, totalNoteCount, loadError = '' }) {
  let list;
  if (loadError !== '') {
    list = `              <p class="panel-empty" role="alert">${escapeHtml(loadError)}</p>`;
  } else if (users.length === 0) {
    list = '              <p class="panel-empty">No registered users found.</p>';
  } else {
    list = users
      .map((entry) => {
        const noteCount = Number(entry.note_count);
        return `                <div class="user-item user-summary" data-user-id="${escapeHtml(String(entry.id))}">
                  <div>
                    <div class="user-name">${escapeHtml(entry.full_name)}</div>
                    <div class="user-mail">${escapeHtml(entry.login_identifier)}</div>
                  </div>
                  <div>
                    <span class="user-tag">${escapeHtml(entry.role)}</span>
                    <span class="user-tag">${noteCount} ${noteCount === 1 ? 'note' : 'notes'}</span>
                  </div>
                </div>`;
      })
      .join('\n');
  }

  return layout(
    'Memora | Admin Dashboard',
    `    <div class="admin-layout">
      <header class="admin-topbar">
        <div class="brand" style="gap: 8px;">
          <span class="brand-mark" style="background: var(--admin);"></span>
          <span class="brand-name" style="font-size: 1.5rem;">Memora</span>
        </div>

        <div class="admin-pill">Admin</div>

        <div class="admin-stats">
          <div class="stat-box">
            <strong>${users.length}</strong>
            <span>Users</span>
          </div>
          <div class="stat-box">
            <strong>${totalNoteCount}</strong>
            <span>Notes</span>
          </div>
          <a href="/logout" class="small-btn logout-btn">Logout</a>
        </div>
      </header>

      <div class="admin-body">
        <main class="user-panel admin-user-panel">
          <div class="panel-title">Registered users</div>
          <p id="admin-note-error" class="panel-empty" role="alert" hidden></p>
          <div class="user-list">
${list}
          </div>
        </main>
      </div>
    </div>

    <script src="/script.js?v=${ASSET_VERSION}"></script>
`,
    `data-page="admin" data-auth-role="admin" data-user-id="${escapeHtml(String(user.id))}" data-csrf-token="${escapeHtml(csrfToken(session))}"`,
  );
}

/* -------------------------------------------------------------------------- */
/* Page handlers                                                              */
/* -------------------------------------------------------------------------- */

async function handleLogin(context) {
  const { env, session, request, url } = context;
  const form = await request.formData();

  if (!validCsrfToken(session, String(form.get('csrf_token') ?? ''))) {
    return html(loginPage({ session, error: 'Your session has expired. Please submit the form again.' }));
  }

  const identifier = String(form.get('identifier') ?? '').trim();
  const password = String(form.get('password') ?? '');

  if (!isValidIdentifier(identifier) || password === '' || byteLength(password) > 72) {
    return html(
      loginPage({
        session,
        identifier,
        error: 'Enter your registered email/username and password.',
      }),
    );
  }

  const user = await env.DB.prepare(
    'SELECT id, full_name, password_hash, role FROM users WHERE login_identifier = ? LIMIT 1',
  )
    .bind(normalizeIdentifier(identifier))
    .first();

  if (!user || !(await verifySecret(password, user.password_hash))) {
    return html(
      loginPage({ session, identifier, error: 'The email/username or password is incorrect.' }),
      401,
    );
  }

  regenerateSession(session);
  session.data.userId = Number(user.id);
  session.data.userName = user.full_name;
  session.data.userRole = user.role;
  delete session.data.recoveryUserId;
  delete session.data.recoveryVerifiedUserId;
  touchSession(session);

  return redirect(user.role === 'admin' ? '/admin' : '/notes', 303);
}

async function handleRegister(context) {
  const { env, session, request } = context;
  const form = await request.formData();

  const fullName = String(form.get('full_name') ?? '').trim();
  const identifier = String(form.get('identifier') ?? '').trim();
  const selectedQuestion = String(form.get('security_question') ?? '');
  const password = String(form.get('password') ?? '');
  const confirmPassword = String(form.get('confirm_password') ?? '');
  const answer = normalizeSecurityAnswer(form.get('security_answer') ?? '');

  const rerender = (error) =>
    html(registerPage({ session, fullName, identifier, selectedQuestion, error }), 422);

  if (!validCsrfToken(session, String(form.get('csrf_token') ?? ''))) {
    return rerender('Your session has expired. Please submit the form again.');
  }
  if (fullName === '' || byteLength(fullName) > 120) {
    return rerender('Enter your name (up to 120 characters).');
  }
  if (!isValidIdentifier(identifier)) {
    return rerender(
      'Enter a valid email address or a username (3–32 letters, numbers, dots, underscores, or hyphens).',
    );
  }
  if (byteLength(password) < 10 || byteLength(password) > 72) {
    return rerender('Choose a password between 10 and 72 bytes long.');
  }
  if (password !== confirmPassword) {
    return rerender('The passwords do not match.');
  }
  if (!SECURITY_QUESTIONS.includes(selectedQuestion)) {
    return rerender('Choose a security question from the list.');
  }
  if (answer === '' || byteLength(answer) > 72) {
    return rerender('Enter a security answer of no more than 72 bytes.');
  }

  const loginIdentifier = normalizeIdentifier(identifier);

  try {
    await env.DB.prepare(
      `INSERT INTO users (full_name, login_identifier, password_hash, security_question, security_answer_hash)
       VALUES (?, ?, ?, ?, ?)`,
    )
      .bind(
        fullName,
        loginIdentifier,
        await hashSecret(password),
        selectedQuestion,
        await hashSecret(answer),
      )
      .run();
  } catch (error) {
    if (String(error?.message ?? '').toUpperCase().includes('UNIQUE')) {
      return html(
        registerPage({
          session,
          fullName,
          identifier,
          selectedQuestion,
          error: 'That email address or username is already registered.',
        }),
        409,
      );
    }
    throw error;
  }

  return redirect('/login?registered=1', 303);
}

async function handleForgotPassword(context) {
  const { env, session, request } = context;
  let error = '';
  let stage = 'identifier';
  let identifier = '';
  let question = '';

  let recoveryUserId = session.data.recoveryUserId ?? null;
  let verifiedUserId = session.data.recoveryVerifiedUserId ?? null;

  if (request.method === 'POST') {
    const form = await request.formData();

    if (!validCsrfToken(session, String(form.get('csrf_token') ?? ''))) {
      return html(
        forgotPasswordPage({
          session,
          stage: verifiedUserId ? 'reset' : recoveryUserId ? 'answer' : 'identifier',
          error: 'Your session has expired. Please submit the form again.',
        }),
      );
    }

    const action = String(form.get('action') ?? '');

    if (action === 'lookup') {
      delete session.data.recoveryUserId;
      delete session.data.recoveryVerifiedUserId;
      touchSession(session);
      recoveryUserId = null;
      verifiedUserId = null;
      identifier = String(form.get('identifier') ?? '').trim();

      if (!isValidIdentifier(identifier)) {
        error = 'Enter the email address or username for your account.';
      } else {
        const user = await env.DB.prepare(
          'SELECT id, security_question FROM users WHERE login_identifier = ? LIMIT 1',
        )
          .bind(normalizeIdentifier(identifier))
          .first();

        if (!user) {
          error = 'We could not find an account with that email address or username.';
        } else {
          session.data.recoveryUserId = Number(user.id);
          touchSession(session);
          recoveryUserId = Number(user.id);
          question = user.security_question;
          stage = 'answer';
        }
      }
    } else if (action === 'verify' && recoveryUserId !== null) {
      const user = await env.DB.prepare(
        `SELECT security_question, security_answer_hash, recovery_attempts, recovery_locked_until
         FROM users WHERE id = ? LIMIT 1`,
      )
        .bind(recoveryUserId)
        .first();

      if (!user) {
        delete session.data.recoveryUserId;
        touchSession(session);
        recoveryUserId = null;
        error = 'We could not verify this account. Start again.';
      } else {
        question = user.security_question;
        const lockedUntil = user.recovery_locked_until;
        const isLocked = lockedUntil !== null && Date.parse(lockedUntil) > Date.now();
        const submittedAnswer = normalizeSecurityAnswer(form.get('security_answer') ?? '');

        if (isLocked) {
          delete session.data.recoveryUserId;
          touchSession(session);
          recoveryUserId = null;
          error = 'Too many incorrect answers. Please try again in 15 minutes.';
        } else if (
          submittedAnswer !== '' &&
          byteLength(submittedAnswer) <= 72 &&
          (await verifySecret(submittedAnswer, user.security_answer_hash))
        ) {
          await env.DB.prepare(
            'UPDATE users SET recovery_attempts = 0, recovery_locked_until = NULL WHERE id = ?',
          )
            .bind(recoveryUserId)
            .run();

          regenerateSession(session);
          session.data.recoveryVerifiedUserId = recoveryUserId;
          delete session.data.recoveryUserId;
          touchSession(session);
          verifiedUserId = recoveryUserId;
          recoveryUserId = null;
          stage = 'reset';
        } else {
          const attempts = lockedUntil !== null ? 1 : Number(user.recovery_attempts) + 1;
          if (attempts >= 5) {
            const lockUntil = new Date(Date.now() + 15 * 60 * 1000).toISOString();
            await env.DB.prepare(
              'UPDATE users SET recovery_attempts = ?, recovery_locked_until = ? WHERE id = ?',
            )
              .bind(attempts, lockUntil, recoveryUserId)
              .run();
            delete session.data.recoveryUserId;
            touchSession(session);
            recoveryUserId = null;
            error = 'Too many incorrect answers. Please try again in 15 minutes.';
          } else {
            await env.DB.prepare(
              'UPDATE users SET recovery_attempts = ?, recovery_locked_until = NULL WHERE id = ?',
            )
              .bind(attempts, recoveryUserId)
              .run();
            error = 'That answer is incorrect. Please try again.';
            stage = 'answer';
          }
        }
      }
    } else if (action === 'reset' && verifiedUserId !== null) {
      const password = String(form.get('password') ?? '');
      const confirmPassword = String(form.get('confirm_password') ?? '');

      if (byteLength(password) < 10 || byteLength(password) > 72) {
        error = 'Choose a password between 10 and 72 bytes long.';
        stage = 'reset';
      } else if (password !== confirmPassword) {
        error = 'The passwords do not match.';
        stage = 'reset';
      } else {
        await env.DB.prepare(
          `UPDATE users
           SET password_hash = ?, recovery_attempts = 0, recovery_locked_until = NULL
           WHERE id = ?`,
        )
          .bind(await hashSecret(password), verifiedUserId)
          .run();

        delete session.data.recoveryUserId;
        delete session.data.recoveryVerifiedUserId;
        delete session.data.userId;
        delete session.data.userName;
        delete session.data.userRole;
        regenerateSession(session);
        touchSession(session);

        return redirect('/login?reset=1', 303);
      }
    }
  }

  if (verifiedUserId !== null) {
    stage = 'reset';
  } else if (recoveryUserId !== null && stage === 'identifier') {
    const user = await env.DB.prepare('SELECT security_question FROM users WHERE id = ? LIMIT 1')
      .bind(recoveryUserId)
      .first();
    question = user?.security_question ?? '';
    if (question !== '') {
      stage = 'answer';
    } else {
      delete session.data.recoveryUserId;
      touchSession(session);
      recoveryUserId = null;
    }
  }

  return html(forgotPasswordPage({ session, stage, error, identifier, question }));
}

async function handleNotesDashboard(context) {
  const { session } = context;
  const user = currentUser(session);

  if (!user) return redirect('/login', 303);
  if (user.role !== 'user') return forbiddenPage();

  return html(notesDashboardPage({ session, user }));
}

async function handleAdminDashboard(context) {
  const { env, session } = context;
  const user = currentUser(session);

  if (!user) return redirect('/login', 303);
  if (user.role !== 'admin') return forbiddenPage();

  let users = [];
  let totalNoteCount = 0;
  let loadError = '';

  try {
    const result = await env.DB.prepare(
      `SELECT u.id, u.full_name, u.login_identifier, u.role, COUNT(n.id) AS note_count
       FROM users u
       LEFT JOIN notes n ON n.user_id = u.id
       GROUP BY u.id, u.full_name, u.login_identifier, u.role
       ORDER BY u.id DESC`,
    ).all();
    users = result.results ?? [];
    for (const entry of users) totalNoteCount += Number(entry.note_count);
  } catch (error) {
    console.error('Memora admin user list failed:', error);
    loadError = 'We could not load the user list right now. Please try again.';
  }

  return html(
    adminDashboardPage({ session, user, users, totalNoteCount, loadError }),
    loadError === '' ? 200 : 500,
  );
}

/* -------------------------------------------------------------------------- */
/* Notes API (was notes-api.php)                                              */
/* -------------------------------------------------------------------------- */

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function notePayloadString(payload, key, maxBytes) {
  const value = payload[key];
  if (typeof value !== 'string' || byteLength(value) > maxBytes) {
    throw new ApiError(422, 'The note data is invalid or too long.');
  }
  return value;
}

function notePayloadId(value) {
  const id = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isInteger(id) || id < 1) {
    throw new ApiError(422, 'The note ID is invalid.');
  }
  return id;
}

function formatNote(note) {
  const updatedAt = new Date(note.updated_at);
  return {
    id: Number(note.id),
    title: String(note.title ?? ''),
    body: String(note.body ?? ''),
    updatedAt: Number.isNaN(updatedAt.getTime())
      ? String(note.updated_at)
      : updatedAt.toISOString(),
  };
}

async function handleNotesApi(context) {
  const { env, session, request, url } = context;
  const user = currentUser(session);

  if (!user) throw new ApiError(401, 'Please sign in again to continue.');
  if (user.role !== 'user' && user.role !== 'admin') {
    throw new ApiError(403, 'You do not have permission to manage these notes.');
  }

  const method = request.method;
  let payload = {};

  if (method === 'POST') {
    if (!validCsrfToken(session, request.headers.get('X-CSRF-Token') ?? '')) {
      throw new ApiError(403, 'Your session has expired. Refresh the page and try again.');
    }
    try {
      payload = await request.json();
    } catch {
      throw new ApiError(400, 'The request data is invalid.');
    }
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new ApiError(400, 'The request data is invalid.');
    }
  } else if (method !== 'GET') {
    throw new ApiError(405, 'This request method is not supported.');
  }

  const action = method === 'GET' ? (url.searchParams.get('action') ?? '') : String(payload.action ?? '');

  if (user.role === 'admin' && !(method === 'POST' && action === 'import')) {
    throw new ApiError(403, 'You do not have permission to manage these notes.');
  }

  if (method === 'GET' && action === 'list') {
    const result = await env.DB.prepare(
      'SELECT id, title, body, updated_at FROM notes WHERE user_id = ? ORDER BY updated_at DESC, id DESC',
    )
      .bind(user.id)
      .all();
    return json({ notes: (result.results ?? []).map(formatNote) });
  }

  if (method === 'POST' && action === 'create') {
    const note = await env.DB.prepare(
      `INSERT INTO notes (user_id, title, body, updated_at) VALUES (?, 'New note', '', ${NOW_SQL})
       RETURNING id, title, body, updated_at`,
    )
      .bind(user.id)
      .first();
    return json({ note: formatNote(note) }, 201);
  }

  if (method === 'POST' && action === 'update') {
    const noteId = notePayloadId(payload.id);
    const title = notePayloadString(payload, 'title', 255);
    const body = notePayloadString(payload, 'body', MAX_NOTE_BODY_BYTES);

    await env.DB.prepare(
      `UPDATE notes SET title = ?, body = ?, updated_at = ${NOW_SQL} WHERE id = ? AND user_id = ?`,
    )
      .bind(title, body, noteId, user.id)
      .run();

    const note = await env.DB.prepare(
      'SELECT id, title, body, updated_at FROM notes WHERE id = ? AND user_id = ?',
    )
      .bind(noteId, user.id)
      .first();

    if (!note) throw new ApiError(404, 'That note could not be found.');
    return json({ note: formatNote(note) });
  }

  if (method === 'POST' && action === 'delete') {
    const noteId = notePayloadId(payload.id);
    const result = await env.DB.prepare('DELETE FROM notes WHERE id = ? AND user_id = ?')
      .bind(noteId, user.id)
      .run();

    if (!result.meta || result.meta.changes === 0) {
      throw new ApiError(404, 'That note could not be found.');
    }
    return json({ success: true });
  }

  if (method === 'POST' && action === 'import') {
    const legacyNotes = payload.notes;
    if (!Array.isArray(legacyNotes) || legacyNotes.length > 100) {
      throw new ApiError(422, 'The legacy note batch is invalid.');
    }

    const statements = legacyNotes.map((legacyNote) => {
      if (!legacyNote || typeof legacyNote !== 'object' || Array.isArray(legacyNote)) {
        throw new ApiError(422, 'A saved note has an invalid format.');
      }
      const legacyId = legacyNote.id;
      if (typeof legacyId !== 'string' || legacyId === '' || byteLength(legacyId) > 128) {
        throw new ApiError(422, 'A saved note has an invalid ID.');
      }
      return env.DB.prepare(
        `INSERT INTO notes (user_id, legacy_id, title, body, created_at, updated_at)
         VALUES (?, ?, ?, ?, ${NOW_SQL}, ${NOW_SQL})
         ON CONFLICT (user_id, legacy_id) DO NOTHING`,
      ).bind(
        user.id,
        legacyId,
        notePayloadString(legacyNote, 'title', 255),
        notePayloadString(legacyNote, 'body', MAX_NOTE_BODY_BYTES),
      );
    });

    if (statements.length > 0) await env.DB.batch(statements);
    return json({ success: true });
  }

  throw new ApiError(400, 'The requested note action is invalid.');
}

/* -------------------------------------------------------------------------- */
/* Router                                                                     */
/* -------------------------------------------------------------------------- */

const LEGACY_PAGE_REDIRECTS = {
  '/index.php': '/',
  '/login.php': '/login',
  '/register.php': '/register',
  '/forgot-password.php': '/forgot-password',
  '/logout.php': '/logout',
  '/notes-dashboard.php': '/notes',
  '/admin-dashboard.php': '/admin',
  '/notes-api.php': '/api/notes',
};

async function route(context) {
  const { request, env, url, session } = context;

  const legacyTarget = LEGACY_PAGE_REDIRECTS[url.pathname];
  if (legacyTarget) {
    return redirect(`${legacyTarget}${url.search}`, 301);
  }

  switch (url.pathname) {
    case '/':
      return html(landingPage());

    case '/login':
      if (request.method === 'POST') return handleLogin(context);
      return html(
        loginPage({
          session,
          registered: url.searchParams.get('registered') === '1',
          reset: url.searchParams.get('reset') === '1',
        }),
      );

    case '/register':
      if (request.method === 'POST') return handleRegister(context);
      return html(registerPage({ session }));

    case '/forgot-password':
      return handleForgotPassword(context);

    case '/logout':
      destroySession(session);
      return redirect('/login', 303);

    case '/notes':
      return handleNotesDashboard(context);

    case '/admin':
      return handleAdminDashboard(context);

    case '/api/notes':
      return handleNotesApi(context);

    default: {
      // Freebuff Sites routes every request to the Worker, so static files in
      // public/ are served by forwarding to the ASSETS binding. (wrangler dev
      // serves them before the Worker, which is why this only shows up live.)
      if (env.ASSETS) {
        const assetResponse = await env.ASSETS.fetch(request);
        if (assetResponse.status !== 404) return assetResponse;
      }
      return html(
        `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><title>Memora</title><link rel="stylesheet" href="/styles.css" /></head><body><div class="auth-shell"><div class="auth-card"><p class="form-message" role="alert">That page could not be found.</p><div class="auth-footer"><a href="/">Back to Memora</a></div></div></div></body></html>`,
        404,
      );
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    try {
      await ensureDatabase(env);
    } catch (error) {
      console.error('Memora database bootstrap failed:', error);
      return errorPage('Database unavailable. Check the Memora database setup.');
    }

    const session = await loadSession(env, request);
    let response;

    try {
      response = await route({ request, env, url, session });
    } catch (error) {
      if (error instanceof ApiError) {
        response = json({ error: error.message }, error.status, {
          ...(error.status === 405 ? { Allow: 'GET, POST' } : {}),
        });
      } else {
        console.error('Memora request failed:', error);
        response = url.pathname.startsWith('/api/')
          ? json({ error: 'We could not complete that request right now. Please try again.' }, 500)
          : errorPage('We could not complete that request right now. Please try again.');
      }
    }

    try {
      const cookie = await persistSession(env, session, url);
      if (cookie) response.headers.append('Set-Cookie', cookie);
    } catch (error) {
      console.error('Memora session save failed:', error);
    }

    return response;
  },
};
