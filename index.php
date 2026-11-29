<?php
require_once __DIR__ . '/auth_helpers.php';
start_app_session();
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Memora | Home</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <header class="container topbar">
      <div class="brand">
        <span class="brand-mark"></span>
        <span class="brand-name">Memora</span>
      </div>

      <nav class="nav" aria-label="Main navigation">
        <a href="#features">Features</a>
        <a href="#privacy">Privacy</a>
        <a href="register.php">Sign up</a>
        <a href="login.php" class="btn btn-secondary">Sign in</a>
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
          <a class="btn btn-primary" href="register.php">Create your account</a>
          <a class="btn btn-secondary" href="login.php">Sign in</a>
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

  </body>
</html>
