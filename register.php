<?php
require_once __DIR__ . '/auth_helpers.php';
start_app_session();

$questions = [
    'What is the name of your first pet?',
    "What is your father's middle name?",
    "What is your mother's maiden name?",
    'What is the name of your childhood best friend?',
    'What city were you born in?',
    'What was your childhood nickname?',
];
$error = '';
$fullName = '';
$identifier = '';
$selectedQuestion = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $fullName = trim((string) ($_POST['full_name'] ?? ''));
    $identifier = trim((string) ($_POST['identifier'] ?? ''));
    $selectedQuestion = (string) ($_POST['security_question'] ?? '');
    $password = (string) ($_POST['password'] ?? '');
    $confirmPassword = (string) ($_POST['confirm_password'] ?? '');
    $answer = normalize_security_answer((string) ($_POST['security_answer'] ?? ''));

    if (!valid_csrf_token($_POST['csrf_token'] ?? null)) {
        $error = 'Your session has expired. Please submit the form again.';
    } elseif ($fullName === '' || strlen($fullName) > 120) {
        $error = 'Enter your name (up to 120 characters).';
    } elseif (!is_valid_identifier($identifier)) {
        $error = 'Enter a valid email address or a username (3–32 letters, numbers, dots, underscores, or hyphens).';
    } elseif (strlen($password) < 10 || strlen($password) > 72) {
        $error = 'Choose a password between 10 and 72 bytes long.';
    } elseif ($password !== $confirmPassword) {
        $error = 'The passwords do not match.';
    } elseif (!in_array($selectedQuestion, $questions, true)) {
        $error = 'Choose a security question from the list.';
    } elseif ($answer === '' || strlen($answer) > 72) {
        $error = 'Enter a security answer of no more than 72 bytes.';
    } else {
        try {
            $statement = app_database()->prepare(
                'INSERT INTO users (full_name, login_identifier, password_hash, security_question, security_answer_hash)
                 VALUES (:full_name, :login_identifier, :password_hash, :security_question, :security_answer_hash)'
            );
            $statement->execute([
                'full_name' => $fullName,
                'login_identifier' => normalize_identifier($identifier),
                'password_hash' => password_hash($password, PASSWORD_DEFAULT),
                'security_question' => $selectedQuestion,
                'security_answer_hash' => password_hash($answer, PASSWORD_DEFAULT),
            ]);

            header('Location: login.php?registered=1');
            exit;
        } catch (PDOException $exception) {
            if ($exception->getCode() === '23000') {
                $error = 'That email address or username is already registered.';
            } else {
                error_log('Memora registration failed: ' . $exception->getMessage());
                $error = 'We could not create your account right now. Please try again.';
            }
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
    <title>Memora | Sign Up</title>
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
          <p class="subtitle">Create your private space.</p>
        </div>

        <form action="register.php" method="post">
          <input type="hidden" name="csrf_token" value="<?= escape_html(csrf_token()) ?>" />
          <div class="form-field">
            <label for="full-name">Full name</label>
            <input id="full-name" name="full_name" type="text" maxlength="120" autocomplete="name" value="<?= escape_html($fullName) ?>" required />
          </div>
          <div class="form-field">
            <label for="identifier">Email address or username</label>
            <input id="identifier" name="identifier" type="text" maxlength="254" autocomplete="username" value="<?= escape_html($identifier) ?>" required />
          </div>
          <div class="form-field">
            <label for="password">Password</label>
            <input id="password" name="password" type="password" minlength="10" maxlength="72" autocomplete="new-password" required />
          </div>
          <div class="form-field">
            <label for="confirm-password">Confirm password</label>
            <input id="confirm-password" name="confirm_password" type="password" minlength="10" maxlength="72" autocomplete="new-password" required />
          </div>
          <div class="auth-section-label">Security question</div>
          <div class="form-field">
            <label for="security-question">Choose a question</label>
            <select id="security-question" name="security_question" required>
              <option value="" disabled <?= $selectedQuestion === '' ? 'selected' : '' ?>>Select a security question</option>
              <?php foreach ($questions as $question): ?>
                <option value="<?= escape_html($question) ?>" <?= $selectedQuestion === $question ? 'selected' : '' ?>><?= escape_html($question) ?></option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="form-field">
            <label for="security-answer">Your answer</label>
            <input id="security-answer" name="security_answer" type="text" maxlength="72" autocomplete="off" required />
          </div>

          <?php if ($error !== ''): ?>
            <p class="form-message" role="alert"><?= escape_html($error) ?></p>
          <?php endif; ?>
          <button type="submit" class="btn btn-primary auth-submit">Create account</button>
        </form>

        <div class="auth-footer">
          Already have an account? <a href="login.php">Sign in</a>
          <p class="security-note">Security answers are hashed. Choose an answer you can remember and enter it the same way during recovery.</p>
        </div>
      </div>
    </div>
  </body>
</html>
