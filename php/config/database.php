<?php
/**
 * PlacePrep - Database Connection & Core Helpers (PDO MySQL)
 * Configure DB_* values via environment variables or .env file.
 */

declare(strict_types=1);

function load_env_file(string $path): void {
    if (!is_file($path)) {
        return;
    }
    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return;
    }
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) {
            continue;
        }
        $parts = explode('=', $line, 2);
        if (count($parts) === 2) {
            $key = trim($parts[0]);
            $value = trim($parts[1], " \t\n\r\0\x0B\"'");
            if (getenv($key) === false) {
                putenv("{$key}={$value}");
            }
        }
    }
}

load_env_file(dirname(__DIR__, 2) . '/.env');

function get_pdo(): PDO {
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $host = getenv('DB_HOST') ?: '127.0.0.1';
    $port = getenv('DB_PORT') ?: '3306';
    $dbName = getenv('DB_NAME') ?: 'placeprep_db';
    $user = getenv('DB_USER') ?: 'root';
    $pass = getenv('DB_PASS') !== false ? getenv('DB_PASS') : '';

    $dsn = "mysql:host={$host};port={$port};dbname={$dbName};charset=utf8mb4";
    $options = [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ];

    $pdo = new PDO($dsn, $user, $pass, $options);
    return $pdo;
}

function send_json(array $payload, int $status = 200): never {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function read_json_body(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function sanitize_url(?string $url): string {
    $trimmed = trim((string) $url);
    if ($trimmed === '') {
        return '';
    }
    $parts = parse_url($trimmed);
    if (!$parts || empty($parts['scheme'])) {
        return '';
    }
    $scheme = strtolower($parts['scheme']);
    return in_array($scheme, ['http', 'https'], true) ? $trimmed : '';
}

function classify_proficiency(float $score, float $benchmark = 75.0): string {
    if ($score >= $benchmark) {
        return 'strong';
    }
    if ($score >= 50.0) {
        return 'moderate';
    }
    return 'weak';
}

function ensure_upload_dir(): string {
    $dir = dirname(__DIR__, 2) . '/uploads';
    if (!is_dir($dir)) {
        mkdir($dir, 0750, true);
    }
    return realpath($dir) ?: $dir;
}

/**
 * Validates password against registration policy:
 * min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char, no spaces.
 * Returns an array of error strings (empty if valid).
 */
function validate_password_rules(string $password): array {
    $errors = [];
    if (strlen($password) < 8) {
        $errors[] = 'at least 8 characters';
    }
    if (!preg_match('/[A-Z]/', $password)) {
        $errors[] = 'at least 1 uppercase letter';
    }
    if (!preg_match('/[a-z]/', $password)) {
        $errors[] = 'at least 1 lowercase letter';
    }
    if (!preg_match('/[0-9]/', $password)) {
        $errors[] = 'at least 1 number';
    }
    if (!preg_match('/[^A-Za-z0-9\s]/', $password)) {
        $errors[] = 'at least 1 special character';
    }
    if (preg_match('/\s/', $password)) {
        $errors[] = 'no spaces';
    }
    return $errors;
}

function ensure_email_otps_table(PDO $pdo): void {
    static $ensured = false;
    if ($ensured) {
        return;
    }
    $pdo->exec(
        "CREATE TABLE IF NOT EXISTS email_otps (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            email VARCHAR(160) NOT NULL,
            otp_hash VARCHAR(255) NOT NULL,
            attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
            max_attempts TINYINT UNSIGNED NOT NULL DEFAULT 5,
            expires_at DATETIME NOT NULL,
            verified_at DATETIME NULL DEFAULT NULL,
            verification_token_hash VARCHAR(255) NULL DEFAULT NULL,
            consumed_at DATETIME NULL DEFAULT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_email_otps_email_created (email, created_at),
            INDEX idx_email_otps_email_expires (email, expires_at)
        ) ENGINE=InnoDB"
    );
    $ensured = true;
}

function users_has_email_verified_columns(PDO $pdo): bool {
    static $hasCols = null;
    if ($hasCols !== null) {
        return $hasCols;
    }
    try {
        $stmt = $pdo->query("SHOW COLUMNS FROM users LIKE 'email_verified'");
        $hasCols = (bool) $stmt->fetch();
    } catch (Throwable) {
        $hasCols = false;
    }
    return $hasCols;
}

function smtp_strip_crlf(string $value): string {
    return str_replace(["\r", "\n", "\0"], '', $value);
}

function smtp_encode_header(string $value): string {
    $clean = smtp_strip_crlf($value);
    if ($clean === '' || preg_match('/^[\x20-\x7E]*$/', $clean)) {
        return $clean;
    }
    return '=?UTF-8?B?' . base64_encode($clean) . '?=';
}

/**
 * Reads a complete single-line or multi-line SMTP response.
 */
function smtp_read_response($socket): array {
    $lines = [];
    $code = 0;
    while (!feof($socket)) {
        $line = fgets($socket, 2048);
        if ($line === false) {
            break;
        }
        $lines[] = rtrim($line, "\r\n");
        if (preg_match('/^(\d{3})([ -])/', $line, $m)) {
            $code = (int) $m[1];
            if ($m[2] === ' ') {
                break;
            }
        } else {
            break;
        }
    }
    return ['code' => $code, 'message' => implode("\n", $lines)];
}

/**
 * Sends a command and validates expected SMTP status code(s).
 */
function smtp_command($socket, string $command, array $expectedCodes): array {
    if (fwrite($socket, $command . "\r\n") === false) {
        throw new RuntimeException('Failed writing to SMTP server');
    }
    $res = smtp_read_response($socket);
    if (!in_array($res['code'], $expectedCodes, true)) {
        throw new RuntimeException("SMTP rejected command ({$res['code']})");
    }
    return $res;
}

/**
 * Sends an email via Gmail SMTP (or compatible SMTP server) using .env credentials.
 * Supports port 587 (STARTTLS) and port 465 (implicit SSL) with zero external packages.
 */
function send_gmail_smtp_email(
    string $toEmail,
    string $toName,
    string $subject,
    string $textBody,
    string $htmlBody
): array {
    $host = trim((string) (getenv('SMTP_HOST') ?: 'smtp.gmail.com'));
    $port = (int) (getenv('SMTP_PORT') ?: 587);
    $user = trim((string) (getenv('SMTP_USER') ?: ''));
    $pass = (string) (getenv('SMTP_PASS') !== false ? getenv('SMTP_PASS') : '');
    if (stripos($host, 'gmail.com') !== false) {
        // Google displays 16-char App Passwords in groups separated by spaces
        $pass = preg_replace('/\s+/', '', $pass) ?? $pass;
    }
    $fromEmail = trim((string) (getenv('SMTP_FROM_EMAIL') ?: $user));
    $fromName = trim((string) (getenv('SMTP_FROM_NAME') ?: 'PlacePrep'));

    if ($user === '' || $pass === '') {
        return [
            'ok' => false,
            'error' => 'Email verification is not configured on the server. Set SMTP_USER and SMTP_PASS (Gmail App Password) in .env.',
            'status' => 503,
        ];
    }

    if (!filter_var($toEmail, FILTER_VALIDATE_EMAIL) || !filter_var($fromEmail, FILTER_VALIDATE_EMAIL)) {
        return ['ok' => false, 'error' => 'Invalid email address', 'status' => 400];
    }

    if (!extension_loaded('openssl')) {
        return [
            'ok' => false,
            'error' => 'PHP OpenSSL extension is required to send Gmail OTP emails. Enable extension=openssl in php.ini.',
            'status' => 500,
        ];
    }

    $remote = ($port === 465 ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $ctx = stream_context_create([
        'ssl' => [
            'verify_peer'      => true,
            'verify_peer_name' => true,
            'allow_self_signed'=> false,
        ],
    ]);

    $errno = 0;
    $errstr = '';
    $socket = @stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
    if (!$socket) {
        error_log("PlacePrep SMTP connect error ({$host}:{$port}): {$errstr} ({$errno})");
        return [
            'ok' => false,
            'error' => 'Could not connect to the Gmail SMTP server. Check your internet connection and SMTP settings.',
            'status' => 502,
        ];
    }

    stream_set_timeout($socket, 15);

    try {
        $greeting = smtp_read_response($socket);
        if ($greeting['code'] !== 220) {
            throw new RuntimeException("Unexpected SMTP greeting ({$greeting['code']})");
        }

        $ehloHost = preg_replace('/[^A-Za-z0-9.\-]/', '', (string) ($_SERVER['SERVER_NAME'] ?? 'localhost')) ?: 'localhost';
        smtp_command($socket, "EHLO {$ehloHost}", [250]);

        if ($port !== 465) {
            smtp_command($socket, 'STARTTLS', [220]);
            $crypto = @stream_socket_enable_crypto(
                $socket,
                true,
                STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT
            );
            if ($crypto !== true) {
                throw new RuntimeException('Failed to establish TLS encryption with SMTP server');
            }
            smtp_command($socket, "EHLO {$ehloHost}", [250]);
        }

        smtp_command($socket, 'AUTH LOGIN', [334]);
        smtp_command($socket, base64_encode($user), [334]);
        smtp_command($socket, base64_encode($pass), [235]);

        $cleanFrom = smtp_strip_crlf($fromEmail);
        $cleanTo = smtp_strip_crlf($toEmail);
        smtp_command($socket, "MAIL FROM:<{$cleanFrom}>", [250]);
        smtp_command($socket, "RCPT TO:<{$cleanTo}>", [250, 251]);
        smtp_command($socket, 'DATA', [354]);

        $boundary = 'pp_' . bin2hex(random_bytes(12));
        $domain = substr(strrchr($cleanFrom, '@') ?: '@localhost', 1);
        $messageId = '<' . bin2hex(random_bytes(12)) . '@' . $domain . '>';
        $safeFromName = smtp_encode_header($fromName);
        $safeToName = smtp_encode_header($toName !== '' ? $toName : $cleanTo);
        $safeSubject = smtp_encode_header($subject);

        $headers = [
            "Date: " . date(DATE_RFC2822),
            "Message-ID: {$messageId}",
            "From: {$safeFromName} <{$cleanFrom}>",
            "To: {$safeToName} <{$cleanTo}>",
            "Subject: {$safeSubject}",
            "MIME-Version: 1.0",
            "Content-Type: multipart/alternative; boundary=\"{$boundary}\"",
        ];

        $normText = str_replace(["\r\n", "\r"], "\n", $textBody);
        $normHtml = str_replace(["\r\n", "\r"], "\n", $htmlBody);

        $payload = implode("\r\n", $headers) . "\r\n\r\n"
            . "--{$boundary}\r\n"
            . "Content-Type: text/plain; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($normText), 76, "\r\n")
            . "--{$boundary}\r\n"
            . "Content-Type: text/html; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($normHtml), 76, "\r\n")
            . "--{$boundary}--\r\n";

        // Dot-stuffing per RFC 5321
        $payload = preg_replace('/^\./m', '..', $payload) ?? $payload;

        if (fwrite($socket, $payload . "\r\n.\r\n") === false) {
            throw new RuntimeException('Failed sending email body');
        }
        $dataRes = smtp_read_response($socket);
        if ($dataRes['code'] !== 250) {
            throw new RuntimeException("SMTP rejected message data ({$dataRes['code']})");
        }

        @fwrite($socket, "QUIT\r\n");
        fclose($socket);
        return ['ok' => true];
    } catch (Throwable $e) {
        @fwrite($socket, "QUIT\r\n");
        fclose($socket);
        error_log('PlacePrep SMTP send error: ' . $e->getMessage());
        return [
            'ok' => false,
            'error' => 'Failed to send verification email via Gmail SMTP. Check SMTP_USER and your Gmail App Password in .env.',
            'status' => 502,
        ];
    }
}

