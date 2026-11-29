<?php
require_once __DIR__ . '/auth_helpers.php';
start_app_session();
require_authenticated_user('admin');

$users = [];
$totalNoteCount = 0;
$loadError = '';

try {
    $statement = app_database()->query(
        'SELECT u.id, u.full_name, u.login_identifier, u.role, COUNT(n.id) AS note_count
         FROM users u
         LEFT JOIN notes n ON n.user_id = u.id
         GROUP BY u.id, u.full_name, u.login_identifier, u.role
         ORDER BY u.id DESC'
    );
    $users = $statement->fetchAll();
    foreach ($users as $user) {
        $totalNoteCount += (int) $user['note_count'];
    }
} catch (PDOException $exception) {
    error_log('Memora admin user list failed: ' . $exception->getMessage());
    http_response_code(500);
    $loadError = 'We could not load the user list right now. Please try again.';
} catch (RuntimeException $exception) {
    http_response_code(500);
    $loadError = $exception->getMessage();
}
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Memora | Admin Dashboard</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body data-auth-role="admin" data-user-id="<?= escape_html((string) $_SESSION['user_id']) ?>" data-csrf-token="<?= escape_html(csrf_token()) ?>">
    <div class="admin-layout">
      <header class="admin-topbar">
        <div class="brand" style="gap: 8px;">
          <span class="brand-mark" style="background: var(--admin);"></span>
          <span class="brand-name" style="font-size: 1.5rem;">Memora</span>
        </div>

        <div class="admin-pill">Admin</div>

        <div class="admin-stats">
          <div class="stat-box">
            <strong><?= count($users) ?></strong>
            <span>Users</span>
          </div>
          <div class="stat-box">
            <strong><?= $totalNoteCount ?></strong>
            <span>Notes</span>
          </div>
          <a href="logout.php" class="small-btn logout-btn">Logout</a>
        </div>
      </header>

      <div class="admin-body">
        <main class="user-panel admin-user-panel">
          <div class="panel-title">Registered users</div>
          <p id="admin-note-error" class="panel-empty" role="alert" hidden></p>
          <div class="user-list">
            <?php if ($loadError !== ''): ?>
              <p class="panel-empty" role="alert"><?= escape_html($loadError) ?></p>
            <?php elseif ($users === []): ?>
              <p class="panel-empty">No registered users found.</p>
            <?php else: ?>
              <?php foreach ($users as $user): ?>
                <div class="user-item user-summary" data-user-id="<?= escape_html((string) $user['id']) ?>">
                  <div>
                    <div class="user-name"><?= escape_html((string) $user['full_name']) ?></div>
                    <div class="user-mail"><?= escape_html((string) $user['login_identifier']) ?></div>
                  </div>
                  <div>
                    <span class="user-tag"><?= escape_html((string) $user['role']) ?></span>
                    <span class="user-tag"><?= (int) $user['note_count'] ?> <?= (int) $user['note_count'] === 1 ? 'note' : 'notes' ?></span>
                  </div>
                </div>
              <?php endforeach; ?>
            <?php endif; ?>
          </div>
        </main>
      </div>
    </div>

    <script src="script.js?v=<?= (int) filemtime(__DIR__ . '/script.js') ?>"></script>
  </body>
</html>
