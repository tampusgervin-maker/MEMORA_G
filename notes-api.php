<?php
require_once __DIR__ . '/auth_helpers.php';
start_app_session();

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function notes_api_response(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function notes_api_string(array $payload, string $key, int $maxLength): string
{
    $value = $payload[$key] ?? null;
    if (!is_string($value) || strlen($value) > $maxLength) {
        notes_api_response(422, ['error' => 'The note data is invalid or too long.']);
    }

    return $value;
}

function notes_api_id($value): int
{
    $id = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
    if ($id === false) {
        notes_api_response(422, ['error' => 'The note ID is invalid.']);
    }

    return $id;
}

function notes_api_format(array $note): array
{
    $updatedAt = new DateTimeImmutable((string) $note['updated_at']);

    return [
        'id' => (int) $note['id'],
        'title' => (string) $note['title'],
        'body' => (string) $note['body'],
        'updatedAt' => $updatedAt->format(DateTimeInterface::ATOM),
    ];
}

if (empty($_SESSION['user_id'])) {
    notes_api_response(401, ['error' => 'Please sign in again to continue.']);
}
if (!in_array($_SESSION['user_role'] ?? '', ['user', 'admin'], true)) {
    notes_api_response(403, ['error' => 'You do not have permission to manage these notes.']);
}

$userId = (int) $_SESSION['user_id'];
$method = $_SERVER['REQUEST_METHOD'] ?? '';
$payload = [];

if ($method === 'POST') {
    if (!valid_csrf_token($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null)) {
        notes_api_response(403, ['error' => 'Your session has expired. Refresh the page and try again.']);
    }

    $decodedPayload = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($decodedPayload)) {
        notes_api_response(400, ['error' => 'The request data is invalid.']);
    }
    $payload = $decodedPayload;
} elseif ($method !== 'GET') {
    header('Allow: GET, POST');
    notes_api_response(405, ['error' => 'This request method is not supported.']);
}

try {
    $database = app_database();
    $action = $method === 'GET'
        ? (string) ($_GET['action'] ?? '')
        : (string) ($payload['action'] ?? '');

    if (($_SESSION['user_role'] ?? '') === 'admin'
        && !($method === 'POST' && $action === 'import')) {
        notes_api_response(403, ['error' => 'You do not have permission to manage these notes.']);
    }

    if ($method === 'GET' && $action === 'list') {
        $statement = $database->prepare(
            'SELECT id, title, body, updated_at FROM notes WHERE user_id = :user_id ORDER BY updated_at DESC, id DESC'
        );
        $statement->execute(['user_id' => $userId]);
        $notes = array_map('notes_api_format', $statement->fetchAll());
        notes_api_response(200, ['notes' => $notes]);
    }

    if ($method === 'POST' && $action === 'create') {
        $statement = $database->prepare(
            'INSERT INTO notes (user_id, title, body) VALUES (:user_id, :title, :body)'
        );
        $statement->execute([
            'user_id' => $userId,
            'title' => 'New note',
            'body' => '',
        ]);
        $noteId = (int) $database->lastInsertId();
        $statement = $database->prepare(
            'SELECT id, title, body, updated_at FROM notes WHERE id = :id AND user_id = :user_id'
        );
        $statement->execute(['id' => $noteId, 'user_id' => $userId]);
        $note = $statement->fetch();
        notes_api_response(201, ['note' => notes_api_format($note)]);
    }

    if ($method === 'POST' && $action === 'update') {
        $noteId = notes_api_id($payload['id'] ?? null);
        $title = notes_api_string($payload, 'title', 255);
        $body = notes_api_string($payload, 'body', 1000000);
        $statement = $database->prepare(
            'UPDATE notes SET title = :title, body = :body
             WHERE id = :id AND user_id = :user_id'
        );
        $statement->execute([
            'title' => $title,
            'body' => $body,
            'id' => $noteId,
            'user_id' => $userId,
        ]);
        $statement = $database->prepare(
            'SELECT id, title, body, updated_at FROM notes WHERE id = :id AND user_id = :user_id'
        );
        $statement->execute(['id' => $noteId, 'user_id' => $userId]);
        $note = $statement->fetch();
        if (!$note) {
            notes_api_response(404, ['error' => 'That note could not be found.']);
        }
        notes_api_response(200, ['note' => notes_api_format($note)]);
    }

    if ($method === 'POST' && $action === 'delete') {
        $noteId = notes_api_id($payload['id'] ?? null);
        $statement = $database->prepare(
            'DELETE FROM notes WHERE id = :id AND user_id = :user_id'
        );
        $statement->execute(['id' => $noteId, 'user_id' => $userId]);
        if ($statement->rowCount() === 0) {
            notes_api_response(404, ['error' => 'That note could not be found.']);
        }
        notes_api_response(200, ['success' => true]);
    }

    if ($method === 'POST' && $action === 'import') {
        $legacyNotes = $payload['notes'] ?? null;
        if (!is_array($legacyNotes) || count($legacyNotes) > 100) {
            notes_api_response(422, ['error' => 'The legacy note batch is invalid.']);
        }

        $validatedNotes = [];
        foreach ($legacyNotes as $legacyNote) {
            if (!is_array($legacyNote)) {
                notes_api_response(422, ['error' => 'A saved note has an invalid format.']);
            }
            $legacyId = $legacyNote['id'] ?? null;
            if (!is_string($legacyId) || $legacyId === '' || strlen($legacyId) > 128) {
                notes_api_response(422, ['error' => 'A saved note has an invalid ID.']);
            }
            $validatedNotes[] = [
                'user_id' => $userId,
                'legacy_id' => $legacyId,
                'title' => notes_api_string($legacyNote, 'title', 255),
                'body' => notes_api_string($legacyNote, 'body', 1000000),
            ];
        }

        $database->beginTransaction();
        $statement = $database->prepare(
            'INSERT INTO notes (user_id, legacy_id, title, body)
             VALUES (:user_id, :legacy_id, :title, :body)
             ON DUPLICATE KEY UPDATE legacy_id = VALUES(legacy_id)'
        );
        foreach ($validatedNotes as $legacyNote) {
            $statement->execute($legacyNote);
        }
        $database->commit();
        notes_api_response(200, ['success' => true]);
    }

    notes_api_response(400, ['error' => 'The requested note action is invalid.']);
} catch (PDOException $exception) {
    if (isset($database) && $database->inTransaction()) {
        $database->rollBack();
    }
    error_log('Memora notes API failed: ' . $exception->getMessage());
    notes_api_response(500, ['error' => 'We could not save your notes right now. Please try again.']);
} catch (RuntimeException $exception) {
    if (isset($database) && $database->inTransaction()) {
        $database->rollBack();
    }
    error_log('Memora notes API failed: ' . $exception->getMessage());
    notes_api_response(500, ['error' => $exception->getMessage()]);
}
