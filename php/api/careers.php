<?php
/**
 * PlacePrep PHP API - Module 1: Career & Subject Selection (max 6 subjects)
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/config/auth.php';
verify_mutation_origin();

$pdo = get_pdo();
$action = $_GET['action'] ?? 'list';
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($action === 'list' && $method === 'GET') {
    $user = require_auth();
    $careers = $pdo->query('SELECT * FROM careers ORDER BY name ASC')->fetchAll();
    $subjects = $pdo->query('SELECT * FROM subjects ORDER BY category, name ASC')->fetchAll();
    $mappings = $pdo->query('SELECT * FROM career_subjects')->fetchAll();

    send_json(['careers' => $careers, 'subjects' => $subjects, 'career_subjects' => $mappings]);
}

if ($action === 'select' && $method === 'POST') {
    $user = require_auth('student');
    $body = read_json_body();
    $careerId = (int) ($body['career_id'] ?? 0);
    $subjectIds = array_values(array_unique(array_map('intval', (array) ($body['subject_ids'] ?? []))));

    if ($careerId <= 0) {
        send_json(['error' => 'Please choose a target career path'], 400);
    }
    if (count($subjectIds) === 0 || count($subjectIds) > 6) {
        send_json(['error' => 'Select between 1 and 6 subjects'], 400);
    }

    $careerCheck = $pdo->prepare('SELECT id FROM careers WHERE id = :id LIMIT 1');
    $careerCheck->execute([':id' => $careerId]);
    if (!$careerCheck->fetch()) {
        send_json(['error' => 'Selected career does not exist'], 404);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare('UPDATE student_profiles SET career_id = :cid WHERE user_id = :uid')
            ->execute([':cid' => $careerId, ':uid' => (int) $user['id']]);

        $pdo->prepare('DELETE FROM student_subjects WHERE user_id = :uid')
            ->execute([':uid' => (int) $user['id']]);

        $ins = $pdo->prepare('INSERT INTO student_subjects (user_id, subject_id) VALUES (:uid, :sid)');
        foreach ($subjectIds as $sid) {
            if ($sid > 0) {
                $ins->execute([':uid' => (int) $user['id'], ':sid' => $sid]);
            }
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        send_json(['error' => 'Failed to save career and subject selection'], 500);
    }

    send_json(['ok' => true, 'career_id' => $careerId, 'subject_ids' => $subjectIds]);
}

send_json(['error' => 'Invalid careers action'], 404);
