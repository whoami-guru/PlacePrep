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
