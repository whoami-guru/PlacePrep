<?php
/**
 * PlacePrep PHP API - Module 1: Skill Assessment, Results & Gap Analysis
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/config/auth.php';
verify_mutation_origin();

$pdo = get_pdo();
$user = require_auth('student');
$action = $_GET['action'] ?? 'questions';
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($action === 'questions' && $method === 'GET') {
    $sStmt = $pdo->prepare('SELECT subject_id FROM student_subjects WHERE user_id = :uid');
    $sStmt->execute([':uid' => (int) $user['id']]);
    $subjectIds = array_map('intval', $sStmt->fetchAll(PDO::FETCH_COLUMN));

    if (empty($subjectIds)) {
        send_json(['error' => 'Select your career and subjects before taking the assessment'], 400);
    }

    $placeholders = implode(',', array_fill(0, count($subjectIds), '?'));
    $qStmt = $pdo->prepare(
        "SELECT q.id, q.subject_id, s.name AS subject_name, q.difficulty,
                q.question_text, q.option_a, q.option_b, q.option_c, q.option_d
         FROM questions q
         JOIN subjects s ON s.id = q.subject_id
         WHERE q.subject_id IN ({$placeholders})
         ORDER BY q.subject_id, q.question_type = 'assessment' DESC, q.id ASC"
    );
    $qStmt->execute($subjectIds);
    $all = $qStmt->fetchAll();

    // Limit to up to 3 questions per selected subject for balanced assessment
    $counts = [];
    $selected = [];
    foreach ($all as $row) {
        $sid = (int) $row['subject_id'];
        $counts[$sid] = ($counts[$sid] ?? 0) + 1;
        if ($counts[$sid] <= 3) {
            $selected[] = $row;
        }
    }

    send_json(['questions' => $selected]);
}

if ($action === 'submit' && $method === 'POST') {
    $body = read_json_body();
    $answers = (array) ($body['answers'] ?? []);
    if (empty($answers)) {
        send_json(['error' => 'Submit at least one answer'], 400);
    }

    $questionIds = array_values(array_unique(array_map('intval', array_keys($answers))));
    $placeholders = implode(',', array_fill(0, count($questionIds), '?'));
    $qStmt = $pdo->prepare(
        "SELECT q.id, q.subject_id, q.correct_option, q.explanation, s.name AS subject_name
         FROM questions q JOIN subjects s ON s.id = q.subject_id
         WHERE q.id IN ({$placeholders})"
    );
    $qStmt->execute($questionIds);
    $rows = $qStmt->fetchAll();

    if (empty($rows)) {
        send_json(['error' => 'No valid assessment questions found'], 400);
    }

    $pStmt = $pdo->prepare(
        'SELECT sp.career_id, COALESCE(c.target_readiness_score, 75) AS benchmark
         FROM student_profiles sp LEFT JOIN careers c ON c.id = sp.career_id
         WHERE sp.user_id = :uid LIMIT 1'
    );
    $pStmt->execute([':uid' => (int) $user['id']]);
    $profile = $pStmt->fetch() ?: ['career_id' => null, 'benchmark' => 75];
    $benchmark = (float) $profile['benchmark'];

    $total = count($rows);
    $correct = 0;
    $bySubject = [];

    foreach ($rows as $q) {
        $qid = (string) $q['id'];
        $given = strtolower(trim((string) ($answers[$qid] ?? '')));
        $isRight = ($given === strtolower($q['correct_option']));
        if ($isRight) {
            $correct++;
        }

        $sid = (int) $q['subject_id'];
        if (!isset($bySubject[$sid])) {
            $bySubject[$sid] = ['subject_id' => $sid, 'total' => 0, 'correct' => 0];
        }
        $bySubject[$sid]['total']++;
        if ($isRight) {
            $bySubject[$sid]['correct']++;
        }
    }

    $overall = round(($correct / max(1, $total)) * 100, 2);

    $pdo->beginTransaction();
    try {
        $aIns = $pdo->prepare(
            'INSERT INTO assessment_attempts (user_id, career_id, total_questions, correct_answers, score_percent)
             VALUES (:uid, :cid, :tot, :cor, :pct)'
        );
        $aIns->execute([
            ':uid' => (int) $user['id'],
            ':cid' => $profile['career_id'] ?: null,
            ':tot' => $total,
            ':cor' => $correct,
            ':pct' => $overall,
        ]);
        $attemptId = (int) $pdo->lastInsertId();

        $rIns = $pdo->prepare(
            'INSERT INTO assessment_results
             (attempt_id, user_id, subject_id, total_questions, correct_answers, score_percent, benchmark_percent, gap_percent, proficiency)
             VALUES (:aid, :uid, :sid, :tot, :cor, :pct, :bench, :gap, :prof)'
        );
        foreach ($bySubject as $item) {
            $pct = round(($item['correct'] / max(1, $item['total'])) * 100, 2);
            $gap = round(max(0, $benchmark - $pct), 2);
            $rIns->execute([
                ':aid'   => $attemptId,
                ':uid'   => (int) $user['id'],
                ':sid'   => $item['subject_id'],
                ':tot'   => $item['total'],
                ':cor'   => $item['correct'],
                ':pct'   => $pct,
                ':bench' => $benchmark,
                ':gap'   => $gap,
                ':prof'  => classify_proficiency($pct, $benchmark),
            ]);
        }

        $pdo->prepare('UPDATE student_profiles SET initial_assessment_completed = 1 WHERE user_id = :uid')
            ->execute([':uid' => (int) $user['id']]);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        send_json(['error' => 'Failed to save assessment results'], 500);
    }

    send_json([
        'ok'            => true,
        'attempt_id'    => $attemptId,
        'score_percent' => $overall,
        'correct'       => $correct,
        'total'         => $total,
    ]);
}

if ($action === 'results' && $method === 'GET') {
    $aStmt = $pdo->prepare(
        'SELECT * FROM assessment_attempts WHERE user_id = :uid ORDER BY taken_at DESC LIMIT 10'
    );
    $aStmt->execute([':uid' => (int) $user['id']]);
    $attempts = $aStmt->fetchAll();

    $latestBreakdown = [];
    if (!empty($attempts)) {
        $latestId = (int) $attempts[0]['id'];
        $bStmt = $pdo->prepare(
            'SELECT ar.*, s.name AS subject_name, s.code AS subject_code
             FROM assessment_results ar
             JOIN subjects s ON s.id = ar.subject_id
             WHERE ar.attempt_id = :aid
             ORDER BY ar.gap_percent DESC, ar.score_percent ASC'
        );
        $bStmt->execute([':aid' => $latestId]);
        $latestBreakdown = $bStmt->fetchAll();
    }

    send_json(['attempts' => $attempts, 'latest_breakdown' => $latestBreakdown]);
}

send_json(['error' => 'Invalid assessment action'], 404);
