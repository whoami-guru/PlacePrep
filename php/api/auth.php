<?php
/**
 * PlacePrep PHP API - Authentication, Registration, Profile & First-Run Admin Setup
 * Endpoints via ?action=admin_status|setup_admin|login|register|logout|me|update_profile
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/config/auth.php';

start_secure_session();
verify_mutation_origin();

$pdo = get_pdo();
$action = $_GET['action'] ?? '';
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($action === 'admin_status' && $method === 'GET') {
    $envPass = getenv('ADMIN_INITIAL_PASSWORD');
    $stmt = $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'");
    $hasAdmin = ((int) $stmt->fetchColumn()) > 0;
    send_json([
        'configured'  => $hasAdmin || ($envPass !== false && $envPass !== ''),
        'admin_email' => getenv('ADMIN_EMAIL') ?: 'admin@placeprep.edu',
    ]);
}

if ($action === 'setup_admin' && $method === 'POST') {
    $envPass = getenv('ADMIN_INITIAL_PASSWORD');
    $stmt = $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'");
    $hasAdmin = ((int) $stmt->fetchColumn()) > 0;
    if ($hasAdmin || ($envPass !== false && $envPass !== '')) {
        send_json(['error' => 'Admin account is already configured'], 409);
    }

    $body = read_json_body();
    $fullName = trim((string) ($body['full_name'] ?? 'Placement Administrator'));
    $email = strtolower(trim((string) ($body['email'] ?? (getenv('ADMIN_EMAIL') ?: 'admin@placeprep.edu'))));
    $password = (string) ($body['password'] ?? '');

    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 8) {
        send_json(['error' => 'Valid email and password of at least 8 characters are required'], 400);
    }

    $check = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $check->execute([':email' => $email]);
    if ($check->fetch()) {
        send_json(['error' => 'An account with this email already exists'], 409);
    }

    $hash = password_hash($password, PASSWORD_BCRYPT);
    $ins = $pdo->prepare(
        'INSERT INTO users (full_name, email, password_hash, role, status) VALUES (:n, :e, :h, :r, :s)'
    );
    $ins->execute([
        ':n' => $fullName,
        ':e' => $email,
        ':h' => $hash,
        ':r' => 'admin',
        ':s' => 'active',
    ]);

    $adminId = (int) $pdo->lastInsertId();
    session_regenerate_id(true);
    $_SESSION['user_id'] = $adminId;

    send_json([
        'user' => ['id' => $adminId, 'full_name' => $fullName, 'email' => $email, 'role' => 'admin'],
    ], 201);
}

if ($action === 'register' && $method === 'POST') {
    $body = read_json_body();
    $fullName = trim((string) ($body['full_name'] ?? ''));
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $password = (string) ($body['password'] ?? '');
    $roll = trim((string) ($body['roll_number'] ?? ''));
    $dept = trim((string) ($body['department'] ?? 'Computer Science'));
    $semester = trim((string) ($body['semester'] ?? 'Semester 6'));

    if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
        send_json(['error' => 'Provide full name, valid email, and a password (min 6 characters)'], 400);
    }

    $check = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $check->execute([':email' => $email]);
    if ($check->fetch()) {
        send_json(['error' => 'An account with this email already exists'], 409);
    }

    $pdo->beginTransaction();
    try {
        $ins = $pdo->prepare(
            "INSERT INTO users (full_name, email, password_hash, role, status) VALUES (:n, :e, :h, 'student', 'active')"
        );
        $ins->execute([
            ':n' => $fullName,
            ':e' => $email,
            ':h' => password_hash($password, PASSWORD_BCRYPT),
        ]);
        $userId = (int) $pdo->lastInsertId();

        $prof = $pdo->prepare(
            'INSERT INTO student_profiles (user_id, roll_number, department, semester) VALUES (:uid, :roll, :dept, :sem)'
        );
        $prof->execute([
            ':uid'  => $userId,
            ':roll' => $roll,
            ':dept' => $dept,
            ':sem'  => $semester,
        ]);

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        send_json(['error' => 'Unable to create student account'], 500);
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;

    send_json([
        'user' => ['id' => $userId, 'full_name' => $fullName, 'email' => $email, 'role' => 'student'],
    ], 201);
}

if ($action === 'login' && $method === 'POST') {
    $body = read_json_body();
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $password = (string) ($body['password'] ?? '');
    $expectedRole = ($body['role'] ?? '') === 'admin' ? 'admin' : 'student';

    if ($email === '' || $password === '') {
        send_json(['error' => 'Email and password are required'], 400);
    }

    $stmt = $pdo->prepare('SELECT * FROM users WHERE email = :email LIMIT 1');
    $stmt->execute([':email' => $email]);
    $user = $stmt->fetch();

    // Optional .env ADMIN_INITIAL_PASSWORD bootstrap when no admin exists yet in MySQL
    $envPass = getenv('ADMIN_INITIAL_PASSWORD');
    $envAdminEmail = strtolower(trim((string) (getenv('ADMIN_EMAIL') ?: 'admin@placeprep.edu')));
    if (
        !$user
        && $expectedRole === 'admin'
        && $envPass !== false
        && $envPass !== ''
        && $email === $envAdminEmail
        && hash_equals($envPass, $password)
    ) {
        $countAdmins = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn();
        if ($countAdmins === 0) {
            $hash = password_hash($envPass, PASSWORD_BCRYPT);
            $ins = $pdo->prepare(
                "INSERT INTO users (full_name, email, password_hash, role, status)
                 VALUES ('Placement Administrator', :e, :h, 'admin', 'active')"
            );
            $ins->execute([':e' => $email, ':h' => $hash]);
            $stmt->execute([':email' => $email]);
            $user = $stmt->fetch();
        }
    }

    if (!$user || $user['status'] !== 'active' || !password_verify($password, $user['password_hash'])) {
        send_json(['error' => 'Invalid email or password'], 401);
    }

    if ($expectedRole === 'admin' && $user['role'] !== 'admin') {
        send_json(['error' => 'This account does not have administrator access'], 403);
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int) $user['id'];

    send_json([
        'user' => [
            'id'        => (int) $user['id'],
            'full_name' => $user['full_name'],
            'email'     => $user['email'],
            'role'      => $user['role'],
        ],
    ]);
}

if ($action === 'logout' && $method === 'POST') {
    $_SESSION = [];
    session_destroy();
    send_json(['ok' => true]);
}

if ($action === 'me' && $method === 'GET') {
    $user = require_auth();
    $profile = null;
    $subjects = [];

    if ($user['role'] === 'student') {
        $pStmt = $pdo->prepare(
            'SELECT sp.*, c.name AS career_name, c.code AS career_code, c.target_readiness_score
             FROM student_profiles sp
             LEFT JOIN careers c ON c.id = sp.career_id
             WHERE sp.user_id = :uid LIMIT 1'
        );
        $pStmt->execute([':uid' => (int) $user['id']]);
        $profile = $pStmt->fetch() ?: null;

        $sStmt = $pdo->prepare(
            'SELECT s.id, s.name, s.code, s.category
             FROM student_subjects ss
             JOIN subjects s ON s.id = ss.subject_id
             WHERE ss.user_id = :uid
             ORDER BY s.name ASC'
        );
        $sStmt->execute([':uid' => (int) $user['id']]);
        $subjects = $sStmt->fetchAll();
    }

    send_json(['user' => $user, 'profile' => $profile, 'subjects' => $subjects]);
}

if ($action === 'update_profile' && $method === 'PUT') {
    $user = require_auth('student');
    $body = read_json_body();
    $fullName = trim((string) ($body['full_name'] ?? $user['full_name']));
    $roll = trim((string) ($body['roll_number'] ?? ''));
    $dept = trim((string) ($body['department'] ?? ''));
    $sem = trim((string) ($body['semester'] ?? ''));
    $phone = trim((string) ($body['phone'] ?? ''));
    $cgpa = isset($body['cgpa']) && $body['cgpa'] !== '' ? min(10.0, max(0.0, (float) $body['cgpa'])) : null;
    $bio = trim((string) ($body['bio'] ?? ''));

    $pdo->prepare('UPDATE users SET full_name = :n WHERE id = :id')
        ->execute([':n' => $fullName, ':id' => (int) $user['id']]);

    $pdo->prepare(
        'UPDATE student_profiles
         SET roll_number = :roll, department = :dept, semester = :sem, phone = :phone, cgpa = :cgpa, bio = :bio
         WHERE user_id = :uid'
    )->execute([
        ':roll'  => $roll,
        ':dept'  => $dept,
        ':sem'   => $sem,
        ':phone' => $phone,
        ':cgpa'  => $cgpa,
        ':bio'   => $bio,
        ':uid'   => (int) $user['id'],
    ]);

    send_json(['ok' => true]);
}

send_json(['error' => 'Invalid auth action'], 404);
