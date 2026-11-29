<?php
require_once __DIR__ . '/auth_helpers.php';
start_app_session();

$error = '';
$identifier = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $identifier = trim((string) ($_POST['identifier'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');

    if (!valid_csrf_token($_POST['csrf_token'] ?? null)) {
        $error = 'Your session has expired. Please submit the form again.';
    } elseif (!is_valid_identifier($identifier) || $password === '' || strlen($password) > 72) {
        $error = 'Enter your registered email/username and password.';
    } else {
        try {
            $statement = app_database()->prepare(
                'SELECT id, full_name, password_hash, role FROM users WHERE login_identifier = :identifier LIMIT 1'
            );
            $statement->execute(['identifier' => normalize_identifier($identifier)]);
            $user = $statement->fetch();

            if (!$user || !password_verify($password, $user['password_hash'])) {
                $error = 'The email/username or password is incorrect.';
            } else {
                session_regenerate_id(true);
                $_SESSION['user_id'] = (int) $user['id'];
                $_SESSION['user_name'] = $user['full_name'];
                $_SESSION['user_role'] = $user['role'];
                unset(
                    $_SESSION['recovery_user_id'],
                    $_SESSION['recovery_verified_user_id']
                );
                header('Location: ' . ($user['role'] === 'admin' ? 'admin-dashboard.php' : 'notes-dashboard.php'));
                exit;
            }
        } catch (PDOException $exception) {
            error_log('Memora sign in failed: ' . $exception->getMessage());
            $error = 'We could not sign you in right now. Please try again.';
        } catch (RuntimeException $exception) {
            $error = $exception->getMessage();
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Memora | Sign In</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <div class="auth-shell">
      <div class="auth-card">
        <div class="auth-header">
          <div class="auth-brand">
            <span class="brand-mark"></span>
            <span class="brand-name">Memora</span>
          </div>
          <p class="subtitle">Your private space to think clearly.</p>
        </div>

        <form action="login.php" method="post">
          <input type="hidden" name="csrf_token" value="<?= escape_html(csrf_token()) ?>" />
          <div class="form-field">
            <label for="identifier">Email or username</label>
            <input id="identifier" name="identifier" type="text" autocomplete="username" value="<?= escape_html($identifier) ?>" required />
          </div>

          <div class="form-field">
            <label for="password">Password</label>
            <input id="password" name="password" type="password" autocomplete="current-password" required />
          </div>

          <div class="auth-links">
            <a href="forgot-password.php">Forgot password?</a>
          </div>

          <?php if (isset($_GET['registered'])): ?>
            <p class="form-success" role="status">Your account is ready. Sign in to continue.</p>
          <?php elseif (isset($_GET['reset'])): ?>
            <p class="form-success" role="status">Your password has been reset. Sign in with your new password.</p>
          <?php endif; ?>
          <?php if ($error !== ''): ?>
            <p class="form-message" role="alert"><?= escape_html($error) ?></p>
          <?php endif; ?>
          <button type="submit" class="btn btn-primary auth-submit">Sign in</button>
        </form>

        <div class="auth-footer">New to Memora? <a href="register.php">Create an account</a></div>
      </div>
    </div>

  </body>
</html>
