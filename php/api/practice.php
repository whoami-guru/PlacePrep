<?php
/**
 * PlacePrep PHP API - Module 2: Practice Quizzes & Assignments
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/config/auth.php';
verify_mutation_origin();

$pdo = get_pdo();
$user = require_auth('student');
$action = $_GET['action'] ?? 'quizzes';
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($action === 'quiz_questions' && $method === 'GET') {
    $subjectId = (int) ($_GET['subject_id'] ?? 0);
    if ($subjectId > 0) {
        $stmt = $pdo->prepare(
            'SELECT q.id, q.subject_id, s.name AS subject_name, q.difficulty, q.question_text,
                    q.option_a, q.option_b, q.option_c, q.option_d
             FROM questions q JOIN subjects s ON s.id = q.subject_id
             WHERE q.subject_id = :sid ORDER BY q.id ASC LIMIT 10'
        );
        $stmt->execute([':sid' => $subjectId]);
    } else {
        $stmt = $pdo->query(
            'SELECT q.id, q.subject_id, s.name AS subject_name, q.difficulty, q.question_text,
                    q.option_a, q.option_b, q.option_c, q.option_d
             FROM questions q JOIN subjects s ON s.id = q.subject_id
             ORDER BY RAND() LIMIT 10'
        );
    }
    send_json(['questions' => $stmt->fetchAll()]);
}

if ($action === 'submit_quiz' && $method === 'POST') {
    $body = read_json_body();
    $subjectId = (int) ($body['subject_id'] ?? 0);
    $answers = (array) ($body['answers'] ?? []);
    if (empty($answers)) {
        send_json(['error' => 'Answer at least one question'], 400);
    }

    $qids = array_values(array_unique(array_map('intval', array_keys($answers))));
    $placeholders = implode(',', array_fill(0, count($qids), '?'));
    $stmt = $pdo->prepare(
        "SELECT id, subject_id, correct_option, explanation FROM questions WHERE id IN ({$placeholders})"
    );
    $stmt->execute($qids);
    $rows = $stmt->fetchAll();
    if (empty($rows)) {
        send_json(['error' => 'No valid quiz questions found'], 400);
    }

    $total = count($rows);
    $correct = 0;
    $review = [];
    foreach ($rows as $row) {
        $given = strtolower(trim((string) ($answers[(string) $row['id']] ?? '')));
        $isRight = $given === strtolower($row['correct_option']);
        if ($isRight) {
            $correct++;
        }
        $review[] = [
            'question_id'    => (int) $row['id'],
            'selected'       => $given,
            'correct_option' => $row['correct_option'],
            'is_correct'     => $isRight,
            'explanation'    => $row['explanation'],
        ];
        if ($subjectId <= 0) {
            $subjectId = (int) $row['subject_id'];
        }
    }

    $pct = round(($correct / max(1, $total)) * 100, 2);
    $pdo->prepare(
        'INSERT INTO quiz_attempts (user_id, subject_id, total_questions, correct_answers, score_percent)
         VALUES (:uid, :sid, :tot, :cor, :pct)'
    )->execute([
        ':uid' => (int) $user['id'],
        ':sid' => $subjectId,
        ':tot' => $total,
        ':cor' => $correct,
        ':pct' => $pct,
    ]);

    send_json([
        'ok'            => true,
        'total'         => $total,
        'correct'       => $correct,
        'score_percent' => $pct,
        'review'        => $review,
    ]);
}

if ($action === 'quiz_history' && $method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT qa.*, s.name AS subject_name
         FROM quiz_attempts qa JOIN subjects s ON s.id = qa.subject_id
         WHERE qa.user_id = :uid ORDER BY qa.attempted_at DESC LIMIT 20'
    );
    $stmt->execute([':uid' => (int) $user['id']]);
    send_json(['attempts' => $stmt->fetchAll()]);
}

if ($action === 'assignments' && $method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT a.*, s.name AS subject_name,
                sub.id AS submission_id, sub.submission_text, sub.resource_link,
                sub.status AS submission_status, sub.marks_obtained, sub.feedback, sub.submitted_at
         FROM assignments a
         JOIN subjects s ON s.id = a.subject_id
         LEFT JOIN assignment_submissions sub ON sub.assignment_id = a.id AND sub.user_id = :uid
         ORDER BY a.due_date ASC'
    );
    $stmt->execute([':uid' => (int) $user['id']]);
    send_json(['assignments' => $stmt->fetchAll()]);
}

if ($action === 'submit_assignment' && $method === 'POST') {
    $body = read_json_body();
    $assignmentId = (int) ($body['assignment_id'] ?? 0);
    $text = trim((string) ($body['submission_text'] ?? ''));
    $link = sanitize_url($body['resource_link'] ?? '');

    if ($assignmentId <= 0 || strlen($text) < 10) {
        send_json(['error' => 'Provide an assignment response of at least 10 characters'], 400);
    }

    $stmt = $pdo->prepare(
        "INSERT INTO assignment_submissions (assignment_id, user_id, submission_text, resource_link, status)
         VALUES (:aid, :uid, :txt, :lnk, 'submitted')
         ON DUPLICATE KEY UPDATE submission_text = :txt2, resource_link = :lnk2, submitted_at = CURRENT_TIMESTAMP"
    );
    $stmt->execute([
        ':aid'  => $assignmentId,
        ':uid'  => (int) $user['id'],
        ':txt'  => $text,
        ':lnk'  => $link,
        ':txt2' => $text,
        ':lnk2' => $link,
    ]);

    send_json(['ok' => true]);
}

send_json(['error' => 'Invalid practice action'], 404);
