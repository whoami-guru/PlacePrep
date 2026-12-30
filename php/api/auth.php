<?php
/**
 * PlacePrep PHP API - Authentication, Registration, Profile & First-Run Admin Setup
 * Endpoints via ?action=admin_status|setup_admin|send_otp|verify_otp|login|register|logout|me|update_profile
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

if ($action === 'send_otp' && $method === 'POST') {
    ensure_email_otps_table($pdo);
    $body = read_json_body();
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $fullName = trim((string) ($body['full_name'] ?? ''));

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        send_json(['error' => 'Enter a valid email address before requesting an OTP'], 400);
    }

    $check = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $check->execute([':email' => $email]);
    if ($check->fetch()) {
        send_json(['error' => 'An account with this email already exists'], 409);
    }

    // Rate limit: 60-second resend cooldown
    $lastStmt = $pdo->prepare(
        'SELECT TIMESTAMPDIFF(SECOND, created_at, NOW()) AS elapsed
         FROM email_otps
         WHERE email = :email
         ORDER BY id DESC
         LIMIT 1'
    );
    $lastStmt->execute([':email' => $email]);
    $lastRow = $lastStmt->fetch();
    if ($lastRow && $lastRow['elapsed'] !== null && (int) $lastRow['elapsed'] < 60) {
        $wait = 60 - (int) $lastRow['elapsed'];
        send_json(['error' => "Please wait {$wait} seconds before requesting another OTP"], 429);
    }

    // Rate limit: max 5 OTPs per hour per email
    $hourStmt = $pdo->prepare(
        'SELECT COUNT(*) FROM email_otps WHERE email = :email AND created_at >= (NOW() - INTERVAL 1 HOUR)'
    );
    $hourStmt->execute([':email' => $email]);
    if ((int) $hourStmt->fetchColumn() >= 5) {
        send_json(['error' => 'Too many OTP requests for this email. Please try again after an hour.'], 429);
    }

    $expiryMinutes = max(3, min(30, (int) (getenv('OTP_EXPIRY_MINUTES') ?: 10)));
    $otp = (string) random_int(100000, 999999);
    $otpHash = password_hash($otp, PASSWORD_BCRYPT);

    $greetingName = $fullName !== '' ? $fullName : 'Student';
    $safeNameHtml = htmlspecialchars($greetingName, ENT_QUOTES, 'UTF-8');
    $subject = 'Your PlacePrep Email Verification Code';
    $textBody = "Hello {$greetingName},\n\n"
        . "Your PlacePrep verification OTP is: {$otp}\n\n"
        . "This code will expire in {$expiryMinutes} minutes. "
        . "If you did not request this code, you can safely ignore this email.\n\n"
        . "— PlacePrep";
    $htmlBody = '<div style="font-family:Public Sans,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #E2E6EC;border-radius:10px;background:#FFFFFF;color:#0F172A;">'
        . '<h2 style="margin:0 0 8px;font-size:20px;color:#1E40AF;">PlacePrep</h2>'
        . '<p style="margin:0 0 16px;font-size:14px;color:#475569;">Hello ' . $safeNameHtml . ',</p>'
        . '<p style="margin:0 0 16px;font-size:14px;color:#0F172A;">Use the one-time verification code below to verify your email address for student registration:</p>'
        . '<div style="margin:20px 0;padding:16px;text-align:center;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;font-family:JetBrains Mono,monospace;font-size:28px;font-weight:700;letter-spacing:6px;color:#1E40AF;">'
        . $otp
        . '</div>'
        . '<p style="margin:0 0 8px;font-size:13px;color:#64748B;">This code expires in ' . $expiryMinutes . ' minutes. Never share this code with anyone.</p>'
        . '<p style="margin:0;font-size:12px;color:#94A3B8;">If you did not request this email, you can safely ignore it.</p>'
        . '</div>';

    $mailResult = send_gmail_smtp_email($email, $greetingName, $subject, $textBody, $htmlBody);
    if (!$mailResult['ok']) {
        send_json(['error' => $mailResult['error']], (int) ($mailResult['status'] ?? 502));
    }

    // Invalidate older unconsumed OTPs for this email before storing the new one
    $pdo->prepare('UPDATE email_otps SET consumed_at = NOW() WHERE email = :email AND consumed_at IS NULL')
        ->execute([':email' => $email]);

    $insOtp = $pdo->prepare(
        "INSERT INTO email_otps (email, otp_hash, expires_at)
         VALUES (:email, :hash, DATE_ADD(NOW(), INTERVAL {$expiryMinutes} MINUTE))"
    );
    $insOtp->execute([
        ':email' => $email,
        ':hash'  => $otpHash,
    ]);

    // Reset any prior session verification state for a different/new OTP
    unset($_SESSION['verified_email'], $_SESSION['verified_otp_id']);

    send_json([
        'ok'                 => true,
        'message'            => "Verification code sent to {$email}. Please check your inbox (and spam folder).",
        'expires_in_seconds' => $expiryMinutes * 60,
        'cooldown_seconds'   => 60,
    ]);
}

if ($action === 'verify_otp' && $method === 'POST') {
    ensure_email_otps_table($pdo);
    $body = read_json_body();
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $otp = trim((string) ($body['otp'] ?? ''));

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        send_json(['error' => 'Enter a valid email address'], 400);
    }
    if (!preg_match('/^\d{6}$/', $otp)) {
        send_json(['error' => 'Enter the 6-digit numeric OTP sent to your email'], 400);
    }

    $stmt = $pdo->prepare(
        'SELECT *, (expires_at < NOW()) AS is_expired
         FROM email_otps
         WHERE email = :email AND consumed_at IS NULL
         ORDER BY id DESC
         LIMIT 1'
    );
    $stmt->execute([':email' => $email]);
    $row = $stmt->fetch();

    if (!$row) {
        send_json(['error' => 'No active OTP found for this email. Please request a new code.'], 400);
    }

    if ((int) $row['is_expired'] === 1) {
        $pdo->prepare('UPDATE email_otps SET consumed_at = NOW() WHERE id = :id')
            ->execute([':id' => (int) $row['id']]);
        send_json(['error' => 'This OTP has expired. Please request a new verification code.'], 400);
    }

    if ((int) $row['attempts'] >= (int) $row['max_attempts']) {
        $pdo->prepare('UPDATE email_otps SET consumed_at = NOW() WHERE id = :id')
            ->execute([':id' => (int) $row['id']]);
        send_json(['error' => 'Too many incorrect attempts. Please request a new OTP.'], 429);
    }

    if (!password_verify($otp, (string) $row['otp_hash'])) {
        $newAttempts = (int) $row['attempts'] + 1;
        $remaining = max(0, (int) $row['max_attempts'] - $newAttempts);
        $pdo->prepare('UPDATE email_otps SET attempts = :a WHERE id = :id')
            ->execute([':a' => $newAttempts, ':id' => (int) $row['id']]);
        $msg = $remaining > 0
            ? "Incorrect OTP. {$remaining} attempt(s) remaining."
            : 'Incorrect OTP. Maximum attempts reached; please request a new code.';
        send_json(['error' => $msg], 400);
    }

    $verificationToken = bin2hex(random_bytes(32));
    $tokenHash = password_hash($verificationToken, PASSWORD_BCRYPT);

    $pdo->prepare(
        'UPDATE email_otps
         SET verified_at = NOW(), verification_token_hash = :th
         WHERE id = :id'
    )->execute([
        ':th' => $tokenHash,
        ':id' => (int) $row['id'],
    ]);

    $_SESSION['verified_email'] = $email;
    $_SESSION['verified_otp_id'] = (int) $row['id'];

    send_json([
        'ok'                 => true,
        'email'              => $email,
        'verification_token' => $verificationToken,
        'message'            => 'Email verified successfully.',
    ]);
}

if ($action === 'register' && $method === 'POST') {
    ensure_email_otps_table($pdo);
    $body = read_json_body();
    $fullName = trim((string) ($body['full_name'] ?? ''));
    $email = strtolower(trim((string) ($body['email'] ?? '')));
    $password = (string) ($body['password'] ?? '');
    $confirmPassword = (string) ($body['confirm_password'] ?? '');
    $verificationToken = trim((string) ($body['verification_token'] ?? ''));
    $roll = trim((string) ($body['roll_number'] ?? ''));
    $dept = trim((string) ($body['department'] ?? 'Computer Science'));
    $semester = trim((string) ($body['semester'] ?? 'Semester 6'));

    if ($fullName === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        send_json(['error' => 'Provide your full name and a valid email address'], 400);
    }

    $pwErrors = validate_password_rules($password);
    if (!empty($pwErrors)) {
        send_json(['error' => 'Password must contain: ' . implode(', ', $pwErrors)], 400);
    }

    if (!hash_equals($password, $confirmPassword)) {
        send_json(['error' => 'Password and confirm password do not match'], 400);
    }

    if ($verificationToken === '') {
        send_json(['error' => 'Please verify your email address with the OTP before registering'], 403);
    }

    // Confirm OTP was verified for this exact email, not consumed, and within 30 minutes of verification
    $otpStmt = $pdo->prepare(
        'SELECT id, verification_token_hash
         FROM email_otps
         WHERE email = :email
           AND verified_at IS NOT NULL
           AND consumed_at IS NULL
           AND verified_at >= (NOW() - INTERVAL 30 MINUTE)
         ORDER BY id DESC
         LIMIT 1'
    );
    $otpStmt->execute([':email' => $email]);
    $otpRow = $otpStmt->fetch();

    if (
        !$otpRow
        || empty($otpRow['verification_token_hash'])
        || !password_verify($verificationToken, (string) $otpRow['verification_token_hash'])
    ) {
        send_json(['error' => 'Email verification is missing or expired. Please verify your email with a new OTP.'], 403);
    }

    $check = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $check->execute([':email' => $email]);
    if ($check->fetch()) {
        send_json(['error' => 'An account with this email already exists'], 409);
    }

    $hasVerifiedCols = users_has_email_verified_columns($pdo);

    $pdo->beginTransaction();
    try {
        // Atomically consume the verified OTP row to prevent replay
        $consume = $pdo->prepare(
            'UPDATE email_otps SET consumed_at = NOW() WHERE id = :id AND consumed_at IS NULL'
        );
        $consume->execute([':id' => (int) $otpRow['id']]);
        if ($consume->rowCount() !== 1) {
            $pdo->rollBack();
            send_json(['error' => 'Email verification token has already been used. Please verify again.'], 409);
        }

        if ($hasVerifiedCols) {
            $ins = $pdo->prepare(
                "INSERT INTO users (full_name, email, password_hash, role, status, email_verified, email_verified_at)
                 VALUES (:n, :e, :h, 'student', 'active', 1, NOW())"
            );
        } else {
            $ins = $pdo->prepare(
                "INSERT INTO users (full_name, email, password_hash, role, status)
                 VALUES (:n, :e, :h, 'student', 'active')"
            );
        }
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

    unset($_SESSION['verified_email'], $_SESSION['verified_otp_id']);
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
