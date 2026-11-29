<?php
require_once __DIR__ . '/auth_helpers.php';
start_app_session();

$error = '';
$stage = 'identifier';
$identifier = '';
$question = '';
$recoveryUserId = $_SESSION['recovery_user_id'] ?? null;
$verifiedUserId = $_SESSION['recovery_verified_user_id'] ?? null;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!valid_csrf_token($_POST['csrf_token'] ?? null)) {
        $error = 'Your session has expired. Please submit the form again.';
    } else {
        $action = (string) ($_POST['action'] ?? '');

        if ($action === 'lookup') {
            unset($_SESSION['recovery_user_id'], $_SESSION['recovery_verified_user_id']);
            $recoveryUserId = null;
            $verifiedUserId = null;
            $identifier = trim((string) ($_POST['identifier'] ?? ''));
            if (!is_valid_identifier($identifier)) {
                $error = 'Enter the email address or username for your account.';
            } else {
                try {
                    $statement = app_database()->prepare(
                        'SELECT id, security_question FROM users WHERE login_identifier = :identifier LIMIT 1'
                    );
                    $statement->execute(['identifier' => normalize_identifier($identifier)]);
                    $user = $statement->fetch();
                    if ($user) {
                        $_SESSION['recovery_user_id'] = (int) $user['id'];
                        $recoveryUserId = (int) $user['id'];
                        $question = $user['security_question'];
                        $stage = 'answer';
                    } else {
                        $error = 'We could not find an account with that email address or username.';
                    }
                } catch (PDOException $exception) {
                    error_log('Memora account lookup failed: ' . $exception->getMessage());
                    $error = 'We could not look up your account right now. Please try again.';
                } catch (RuntimeException $exception) {
                    $error = $exception->getMessage();
                }
            }
        } elseif ($action === 'verify' && $recoveryUserId !== null) {
            $connection = null;
            try {
                $connection = app_database();
                $connection->beginTransaction();
                $statement = $connection->prepare(
                    'SELECT security_question, security_answer_hash, recovery_attempts, recovery_locked_until
                     FROM users WHERE id = :id LIMIT 1 FOR UPDATE'
                );
                $statement->execute(['id' => $recoveryUserId]);
                $user = $statement->fetch();
                if (!$user) {
                    $connection->rollBack();
                    unset($_SESSION['recovery_user_id']);
                    $recoveryUserId = null;
                    $error = 'We could not verify this account. Start again.';
                } else {
                    $question = $user['security_question'];
                    $lockedUntil = $user['recovery_locked_until'];
                    if ($lockedUntil !== null && strtotime($lockedUntil . ' UTC') > time()) {
                        $connection->rollBack();
                        $error = 'Too many incorrect answers. Please try again in 15 minutes.';
                        unset($_SESSION['recovery_user_id']);
                        $recoveryUserId = null;
                    } elseif (($submittedAnswer = normalize_security_answer((string) ($_POST['security_answer'] ?? ''))) !== ''
                        && strlen($submittedAnswer) <= 72
                        && password_verify($submittedAnswer, $user['security_answer_hash'])) {
                        $resetAttempts = $connection->prepare(
                            'UPDATE users SET recovery_attempts = 0, recovery_locked_until = NULL WHERE id = :id'
                        );
                        $resetAttempts->execute(['id' => $recoveryUserId]);
                        $connection->commit();
                        session_regenerate_id(true);
                        $_SESSION['recovery_verified_user_id'] = $recoveryUserId;
                        unset($_SESSION['recovery_user_id']);
                        $verifiedUserId = $recoveryUserId;
                        $recoveryUserId = null;
                        $stage = 'reset';
                    } else {
                        $attempts = (int) $user['recovery_attempts'] + 1;
                        if ($lockedUntil !== null) {
                            $attempts = 1;
                        }
                        if ($attempts >= 5) {
                            $updateAttempts = $connection->prepare(
                                'UPDATE users
                                 SET recovery_attempts = :attempts,
                                     recovery_locked_until = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 15 MINUTE)
                                 WHERE id = :id'
                            );
                            $updateAttempts->execute([
                                'attempts' => $attempts,
                                'id' => $recoveryUserId,
                            ]);
                            $connection->commit();
                            $error = 'Too many incorrect answers. Please try again in 15 minutes.';
                            unset($_SESSION['recovery_user_id']);
                            $recoveryUserId = null;
                        } else {
                            $updateAttempts = $connection->prepare(
                                'UPDATE users SET recovery_attempts = :attempts, recovery_locked_until = NULL WHERE id = :id'
                            );
                            $updateAttempts->execute([
                                'attempts' => $attempts,
                                'id' => $recoveryUserId,
                            ]);
                            $connection->commit();
                            $error = 'That answer is incorrect. Please try again.';
                            $stage = 'answer';
                        }
                    }
                }
            } catch (PDOException $exception) {
                if ($connection instanceof PDO && $connection->inTransaction()) {
                    $connection->rollBack();
                }
                error_log('Memora security answer verification failed: ' . $exception->getMessage());
                $error = 'We could not verify your answer right now. Please try again.';
            } catch (RuntimeException $exception) {
                if ($connection instanceof PDO && $connection->inTransaction()) {
                    $connection->rollBack();
                }
                $error = $exception->getMessage();
            }
        } elseif ($action === 'reset' && $verifiedUserId !== null) {
            $password = (string) ($_POST['password'] ?? '');
            $confirmPassword = (string) ($_POST['confirm_password'] ?? '');
            if (strlen($password) < 10 || strlen($password) > 72) {
                $error = 'Choose a password between 10 and 72 bytes long.';
                $stage = 'reset';
            } elseif ($password !== $confirmPassword) {
                $error = 'The passwords do not match.';
                $stage = 'reset';
            } else {
                try {
                    $statement = app_database()->prepare(
                        'UPDATE users
                         SET password_hash = :password_hash,
                             recovery_attempts = 0,
                             recovery_locked_until = NULL
                         WHERE id = :id'
                    );
                    $statement->execute([
                        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
                        'id' => $verifiedUserId,
                    ]);
                    unset(
                        $_SESSION['recovery_user_id'],
                        $_SESSION['recovery_verified_user_id'],
                        $_SESSION['user_id'],
                        $_SESSION['user_name'],
                        $_SESSION['user_role']
                    );
                    session_regenerate_id(true);
                    header('Location: login.php?reset=1');
                    exit;
                } catch (PDOException $exception) {
                    error_log('Memora password reset failed: ' . $exception->getMessage());
                    $error = 'We could not reset your password right now. Please try again.';
                    $stage = 'reset';
                } catch (RuntimeException $exception) {
                    $error = $exception->getMessage();
                    $stage = 'reset';
                }
            }
        }
    }
}

if ($verifiedUserId !== null) {
    $stage = 'reset';
} elseif ($recoveryUserId !== null && $stage === 'identifier') {
    try {
        $statement = app_database()->prepare('SELECT security_question FROM users WHERE id = :id LIMIT 1');
        $statement->execute(['id' => $recoveryUserId]);
        $question = (string) ($statement->fetchColumn() ?: '');
        if ($question !== '') {
            $stage = 'answer';
        } else {
            unset($_SESSION['recovery_user_id']);
            $recoveryUserId = null;
        }
    } catch (PDOException $exception) {
        error_log('Memora recovery question lookup failed: ' . $exception->getMessage());
        $error = 'We could not retrieve your security question right now. Please try again.';
    } catch (RuntimeException $exception) {
        $error = $exception->getMessage();
    }
}
?>
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Memora | Password Recovery</title>
    <link rel="stylesheet" href="styles.css" />
  </head>
  <body>
    <div class="auth-shell">
      <div class="auth-card">
        <div class="auth-header">
          <a class="auth-brand" href="index.php">
            <span class="brand-mark"></span>
            <span class="brand-name">Memora</span>
          </a>
          <p class="subtitle">Recover access to your account.</p>
        </div>

        <?php if ($stage === 'identifier'): ?>
          <form action="forgot-password.php" method="post">
            <input type="hidden" name="csrf_token" value="<?= escape_html(csrf_token()) ?>" />
            <input type="hidden" name="action" value="lookup" />
            <div class="form-field">
              <label for="identifier">Email address or username</label>
              <input id="identifier" name="identifier" type="text" autocomplete="username" value="<?= escape_html($identifier) ?>" required />
            </div>
            <?php if ($error !== ''): ?><p class="form-message" role="alert"><?= escape_html($error) ?></p><?php endif; ?>
            <button type="submit" class="btn btn-primary auth-submit">Find my account</button>
          </form>
        <?php elseif ($stage === 'answer'): ?>
          <div class="recovery-question"><?= escape_html($question) ?></div>
          <form action="forgot-password.php" method="post">
            <input type="hidden" name="csrf_token" value="<?= escape_html(csrf_token()) ?>" />
            <input type="hidden" name="action" value="verify" />
            <div class="form-field">
              <label for="security-answer">Your answer</label>
              <input id="security-answer" name="security_answer" type="text" maxlength="72" autocomplete="off" required />
            </div>
            <?php if ($error !== ''): ?><p class="form-message" role="alert"><?= escape_html($error) ?></p><?php endif; ?>
            <button type="submit" class="btn btn-primary auth-submit">Verify answer</button>
          </form>
        <?php else: ?>
          <form action="forgot-password.php" method="post">
            <input type="hidden" name="csrf_token" value="<?= escape_html(csrf_token()) ?>" />
            <input type="hidden" name="action" value="reset" />
            <div class="form-field">
              <label for="password">New password</label>
              <input id="password" name="password" type="password" minlength="10" maxlength="72" autocomplete="new-password" required />
            </div>
            <div class="form-field">
              <label for="confirm-password">Confirm new password</label>
              <input id="confirm-password" name="confirm_password" type="password" minlength="10" maxlength="72" autocomplete="new-password" required />
            </div>
            <?php if ($error !== ''): ?><p class="form-message" role="alert"><?= escape_html($error) ?></p><?php endif; ?>
            <button type="submit" class="btn btn-primary auth-submit">Reset password</button>
          </form>
        <?php endif; ?>

        <div class="auth-footer"><a href="login.php">Back to sign in</a></div>
      </div>
    </div>
  </body>
</html>
