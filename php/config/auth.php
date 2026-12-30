<?php
/**
 * PlacePrep - Session Authentication, Role Guards & CSRF Origin Check
 */

declare(strict_types=1);

require_once __DIR__ . '/database.php';

function start_secure_session(): void {
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

    session_name('placeprep_sid');
    session_set_cookie_params([
        'lifetime' => 86400,
        'path'     => '/',
        'secure'   => $isHttps,
        'httponly' => true,
        'samesite' => $isHttps ? 'None' : 'Lax',
    ]);
    session_start();
}

function verify_mutation_origin(): void {
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
    if (!in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
        return;
    }

    $customHeader = $_SERVER['HTTP_X_REQUESTED_WITH'] ?? '';
    if ($customHeader === 'PlacePrepFetch') {
        return;
    }

    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $host = $_SERVER['HTTP_X_FORWARDED_HOST'] ?? ($_SERVER['HTTP_HOST'] ?? '');
    if ($origin !== '' && $host !== '') {
        $originHost = parse_url($origin, PHP_URL_HOST);
        $expectedHost = explode(':', $host)[0];
        if ($originHost && strcasecmp($originHost, $expectedHost) === 0) {
            return;
        }
    }

    send_json(['error' => 'Cross-origin mutation rejected'], 403);
}

function current_user(): ?array {
    start_secure_session();
    if (empty($_SESSION['user_id'])) {
        return null;
    }
    $pdo = get_pdo();
    $stmt = $pdo->prepare(
        'SELECT id, full_name, email, role, status, created_at FROM users WHERE id = :id LIMIT 1'
    );
    $stmt->execute([':id' => (int) $_SESSION['user_id']]);
    $user = $stmt->fetch();
    if (!$user || $user['status'] !== 'active') {
        return null;
    }
    return $user;
}

function require_auth(?string $requiredRole = null): array {
    $user = current_user();
    if (!$user) {
        send_json(['error' => 'Authentication required'], 401);
    }
    if ($requiredRole !== null && $user['role'] !== $requiredRole) {
        send_json(['error' => 'Access denied for this role'], 403);
    }
    return $user;
}

function handle_uploaded_material_file(string $fieldName = 'file'): array {
    if (empty($_FILES[$fieldName]) || $_FILES[$fieldName]['error'] === UPLOAD_ERR_NO_FILE) {
        return ['file_name' => '', 'stored_name' => '', 'file_size' => 0];
    }

    $file = $_FILES[$fieldName];
    if ($file['error'] !== UPLOAD_ERR_OK) {
        send_json(['error' => 'File upload failed'], 400);
    }

    $maxBytes = 10 * 1024 * 1024;
    if ($file['size'] > $maxBytes) {
        send_json(['error' => 'File exceeds maximum allowed size of 10 MB'], 400);
    }

    $allowedExt = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'txt', 'md'];
    $origName = basename((string) $file['name']);
    $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    if (!in_array($ext, $allowedExt, true)) {
        send_json(['error' => 'Allowed file types: PDF, DOC, DOCX, PPT, PPTX, TXT, MD'], 400);
    }

    $uploadDir = ensure_upload_dir();
    $storedName = bin2hex(random_bytes(16)) . '.' . $ext;
    $targetPath = $uploadDir . DIRECTORY_SEPARATOR . $storedName;

    if (!move_uploaded_file($file['tmp_name'], $targetPath)) {
        send_json(['error' => 'Could not store uploaded file'], 500);
    }

    return [
        'file_name'   => preg_replace('/[^A-Za-z0-9._ -]/', '_', $origName),
        'stored_name' => $storedName,
        'file_size'   => (int) $file['size'],
    ];
}
