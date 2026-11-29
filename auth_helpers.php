<?php

function start_app_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.cookie_httponly', '1');
    ini_set('session.cookie_samesite', 'Lax');

    session_set_cookie_params([
        'httponly' => true,
        'secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'samesite' => 'Lax',
        'path' => '/',
    ]);

    session_start();
}

function app_database(): PDO
{
    static $connection = null;
    if ($connection instanceof PDO) {
        return $connection;
    }

    $host = getenv('DB_HOST') ?: 'localhost';
    $database = getenv('DB_NAME') ?: 'memora';
    $username = getenv('DB_USER') ?: 'root';
    $password = getenv('DB_PASSWORD') ?: '';

    try {
        $connection = new PDO(
            "mysql:host={$host};dbname={$database};charset=utf8mb4",
            $username,
            $password,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
    } catch (PDOException $exception) {
        error_log('Memora database connection failed: ' . $exception->getMessage());
        throw new RuntimeException('Database unavailable. Check the Memora database setup.');
    }

    return $connection;
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['csrf_token'];
}

function valid_csrf_token($submittedToken): bool
{
    return is_string($submittedToken)
        && isset($_SESSION['csrf_token'])
        && hash_equals($_SESSION['csrf_token'], $submittedToken);
}

function escape_html(string $value): string
{
    return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function normalize_identifier(string $identifier): string
{
    return strtolower(trim($identifier));
}

function is_valid_identifier(string $identifier): bool
{
    if (filter_var($identifier, FILTER_VALIDATE_EMAIL)) {
        return strlen($identifier) <= 254;
    }

    return preg_match('/^[A-Za-z0-9._-]{3,32}$/D', $identifier) === 1;
}

function normalize_security_answer(string $answer): string
{
    $answer = trim($answer);
    $collapsed = preg_replace('/\s+/u', ' ', $answer);
    if ($collapsed !== null) {
        $answer = $collapsed;
    }

    return function_exists('mb_strtolower')
        ? mb_strtolower($answer, 'UTF-8')
        : strtolower($answer);
}

function require_authenticated_user(?string $requiredRole = null): void
{
    if (empty($_SESSION['user_id'])) {
        header('Location: login.php');
        exit;
    }

    if ($requiredRole !== null && ($_SESSION['user_role'] ?? '') !== $requiredRole) {
        http_response_code(403);
        exit('You do not have permission to view this page.');
    }
}
