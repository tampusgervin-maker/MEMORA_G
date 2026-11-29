<?php
require_once __DIR__ . '/auth_helpers.php';
start_app_session();
require_authenticated_user('user');
$sessionName = escape_html((string) ($_SESSION['user_name'] ?? 'User'));
$sessionId = escape_html((string) $_SESSION['user_id']);
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Memora | Notes</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body data-auth-role="user" data-user-id="<?= $sessionId ?>" data-user-name="<?= $sessionName ?>" data-csrf-token="<?= escape_html(csrf_token()) ?>">
    <div class="dashboard-shell">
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
            <div class="profile-name"><?= $sessionName ?></div>
            <div class="profile-status">Signed in</div>
          </div>
          <a href="logout.php" class="small-btn logout-btn">Logout</a>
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

    <script src="script.js?v=<?= (int) filemtime(__DIR__ . '/script.js') ?>"></script>
  </body>
</html>
