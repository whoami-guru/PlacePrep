<?php
/**
 * PlacePrep PHP API - Module 3: Technical/Aptitude/Mock Tests, Mock Interviews & Analytics
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/config/auth.php';
verify_mutation_origin();

$pdo = get_pdo();
$user = require_auth('student');
$uid = (int) $user['id'];
$action = $_GET['action'] ?? 'tests';
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($action === 'tests' && $method === 'GET') {
    $tests = $pdo->query('SELECT * FROM placement_tests ORDER BY id ASC')->fetchAll();
    $attStmt = $pdo->prepare(
        'SELECT ta.*, pt.title AS test_title, pt.test_type
         FROM test_attempts ta JOIN placement_tests pt ON pt.id = ta.test_id
         WHERE ta.user_id = :uid ORDER BY ta.taken_at DESC LIMIT 20'
    );
    $attStmt->execute([':uid' => $uid]);
    send_json(['tests' => $tests, 'attempts' => $attStmt->fetchAll()]);
}

if ($action === 'start_test' && $method === 'GET') {
    $testId = (int) ($_GET['test_id'] ?? 0);
    $tStmt = $pdo->prepare('SELECT * FROM placement_tests WHERE id = :id LIMIT 1');
    $tStmt->execute([':id' => $testId]);
    $test = $tStmt->fetch();
    if (!$test) {
        send_json(['error' => 'Placement test not found'], 404);
    }

    $limit = max(4, (int) $test['total_questions']);
    if ($test['test_type'] === 'technical') {
        $qStmt = $pdo->prepare(
            "SELECT q.id, s.name AS subject_name, q.difficulty, q.question_text,
                    q.option_a, q.option_b, q.option_c, q.option_d
             FROM questions q JOIN subjects s ON s.id = q.subject_id
             WHERE s.category IN ('technical', 'core') ORDER BY RAND() LIMIT {$limit}"
        );
        $qStmt->execute();
    } elseif ($test['test_type'] === 'aptitude') {
        $qStmt = $pdo->prepare(
            "SELECT q.id, s.name AS subject_name, q.difficulty, q.question_text,
                    q.option_a, q.option_b, q.option_c, q.option_d
             FROM questions q JOIN subjects s ON s.id = q.subject_id
             WHERE s.category = 'aptitude' OR q.question_type = 'aptitude'
             ORDER BY RAND() LIMIT {$limit}"
        );
        $qStmt->execute();
    } else {
        $qStmt = $pdo->prepare(
            "SELECT q.id, s.name AS subject_name, q.difficulty, q.question_text,
                    q.option_a, q.option_b, q.option_c, q.option_d
             FROM questions q JOIN subjects s ON s.id = q.subject_id
             ORDER BY RAND() LIMIT {$limit}"
        );
        $qStmt->execute();
    }

    send_json(['test' => $test, 'questions' => $qStmt->fetchAll()]);
}

if ($action === 'submit_test' && $method === 'POST') {
    $body = read_json_body();
    $testId = (int) ($body['test_id'] ?? 0);
    $answers = (array) ($body['answers'] ?? []);
    $seconds = max(1, (int) ($body['time_taken_seconds'] ?? 60));

    $tStmt = $pdo->prepare('SELECT * FROM placement_tests WHERE id = :id LIMIT 1');
    $tStmt->execute([':id' => $testId]);
    $test = $tStmt->fetch();
    if (!$test || empty($answers)) {
        send_json(['error' => 'Invalid test submission'], 400);
    }

    $qids = array_values(array_unique(array_map('intval', array_keys($answers))));
    $placeholders = implode(',', array_fill(0, count($qids), '?'));
    $qStmt = $pdo->prepare("SELECT id, correct_option, explanation FROM questions WHERE id IN ({$placeholders})");
    $qStmt->execute($qids);
    $rows = $qStmt->fetchAll();

    $total = count($rows);
    $correct = 0;
    foreach ($rows as $row) {
        $given = strtolower(trim((string) ($answers[(string) $row['id']] ?? '')));
        if ($given === strtolower($row['correct_option'])) {
            $correct++;
        }
    }
    $pct = round(($correct / max(1, $total)) * 100, 2);
    $passed = $pct >= (float) $test['passing_percent'] ? 1 : 0;

    $pdo->prepare(
        'INSERT INTO test_attempts (test_id, user_id, total_questions, correct_answers, score_percent, time_taken_seconds, passed)
         VALUES (:tid, :uid, :tot, :cor, :pct, :sec, :passed)'
    )->execute([
        ':tid'    => $testId,
        ':uid'    => $uid,
        ':tot'    => $total,
        ':cor'    => $correct,
        ':pct'    => $pct,
        ':sec'    => $seconds,
        ':passed' => $passed,
    ]);

    send_json([
        'ok'            => true,
        'total'         => $total,
        'correct'       => $correct,
        'score_percent' => $pct,
        'passed'        => (bool) $passed,
    ]);
}

if ($action === 'interviews' && $method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT mi.*, c.name AS career_name
         FROM mock_interviews mi LEFT JOIN careers c ON c.id = mi.career_id
         WHERE mi.user_id = :uid ORDER BY mi.created_at DESC'
    );
    $stmt->execute([':uid' => $uid]);
    send_json(['interviews' => $stmt->fetchAll()]);
}

if ($action === 'schedule_interview' && $method === 'POST') {
    $body = read_json_body();
    $type = in_array($body['interview_type'] ?? 'technical', ['technical', 'hr', 'behavioral', 'system_design'], true)
        ? $body['interview_type']
        : 'technical';
    $date = trim((string) ($body['preferred_date'] ?? ''));
    $time = trim((string) ($body['preferred_time'] ?? '10:30 AM'));
    $notes = trim((string) ($body['student_notes'] ?? ''));

    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
        send_json(['error' => 'Select a valid interview date'], 400);
    }

    $pStmt = $pdo->prepare('SELECT career_id FROM student_profiles WHERE user_id = :uid LIMIT 1');
    $pStmt->execute([':uid' => $uid]);
    $careerId = $pStmt->fetchColumn() ?: null;

    $pdo->prepare(
        "INSERT INTO mock_interviews (user_id, career_id, interview_type, preferred_date, preferred_time, student_notes, status)
         VALUES (:uid, :cid, :type, :dt, :tm, :notes, 'scheduled')"
    )->execute([
        ':uid'   => $uid,
        ':cid'   => $careerId,
        ':type'  => $type,
        ':dt'    => $date,
        ':tm'    => $time,
        ':notes' => $notes,
    ]);

    send_json(['ok' => true], 201);
}

if ($action === 'analytics' && $method === 'GET') {
    $s1 = $pdo->prepare('SELECT COALESCE(MAX(score_percent),0) FROM assessment_attempts WHERE user_id = :uid');
    $s1->execute([':uid' => $uid]);
    $assessScore = (float) $s1->fetchColumn();

    $s2 = $pdo->prepare('SELECT COALESCE(AVG(score_percent),0) FROM quiz_attempts WHERE user_id = :uid');
    $s2->execute([':uid' => $uid]);
    $quizAvg = (float) $s2->fetchColumn();

    $s3 = $pdo->prepare('SELECT COALESCE(AVG(score_percent),0) FROM test_attempts WHERE user_id = :uid');
    $s3->execute([':uid' => $uid]);
    $testAvg = (float) $s3->fetchColumn();

    $s4 = $pdo->prepare("SELECT COALESCE(AVG(overall_score),0) FROM mock_interviews WHERE user_id = :uid AND status = 'completed'");
    $s4->execute([':uid' => $uid]);
    $interviewAvg = (float) $s4->fetchColumn();

    $s5 = $pdo->prepare(
        'SELECT COUNT(l.id) AS total_lessons, COUNT(slp.lesson_id) AS done_lessons
         FROM student_subjects ss
         JOIN lessons l ON l.subject_id = ss.subject_id
         LEFT JOIN student_lesson_progress slp ON slp.lesson_id = l.id AND slp.user_id = ss.user_id
         WHERE ss.user_id = :uid'
    );
    $s5->execute([':uid' => $uid]);
    $progRow = $s5->fetch() ?: ['total_lessons' => 0, 'done_lessons' => 0];
    $learningPct = ((int) $progRow['total_lessons']) > 0
        ? round(((int) $progRow['done_lessons'] / (int) $progRow['total_lessons']) * 100, 1)
        : 0;

    $readiness = round(($assessScore * 0.25) + ($learningPct * 0.20) + ($quizAvg * 0.15) + ($testAvg * 0.25) + ($interviewAvg * 0.15), 1);

    $cAssess = $pdo->prepare('SELECT COUNT(*) FROM assessment_attempts WHERE user_id = :uid');
    $cAssess->execute([':uid' => $uid]);
    $cQuiz = $pdo->prepare('SELECT COUNT(*) FROM quiz_attempts WHERE user_id = :uid');
    $cQuiz->execute([':uid' => $uid]);
    $cTest = $pdo->prepare('SELECT COUNT(*) FROM test_attempts WHERE user_id = :uid');
    $cTest->execute([':uid' => $uid]);
    $cInt = $pdo->prepare("SELECT COUNT(*) FROM mock_interviews WHERE user_id = :uid AND status = 'completed'");
    $cInt->execute([':uid' => $uid]);

    $subStmt = $pdo->prepare(
        'SELECT s.id, s.name, s.code
         FROM student_subjects ss JOIN subjects s ON s.id = ss.subject_id
         WHERE ss.user_id = :uid ORDER BY s.name ASC'
    );
    $subStmt->execute([':uid' => $uid]);
    $selectedSubs = $subStmt->fetchAll();

    $latestAr = [];
    $arStmt = $pdo->prepare(
        'SELECT ar.subject_id, ar.score_percent, ar.gap_percent
         FROM assessment_results ar
         JOIN (SELECT MAX(id) AS latest_id FROM assessment_attempts WHERE user_id = :uid) la
           ON ar.attempt_id = la.latest_id'
    );
    $arStmt->execute([':uid' => $uid]);
    foreach ($arStmt->fetchAll() as $row) {
        $latestAr[(int) $row['subject_id']] = $row;
    }

    $subjectBreakdown = [];
    foreach ($selectedSubs as $s) {
        $sid = (int) $s['id'];
        $ar = $latestAr[$sid] ?? null;
        $subjectBreakdown[] = [
            'subject_name'     => $s['name'],
            'subject_code'     => $s['code'],
            'assessment_score' => $ar ? round((float) $ar['score_percent'], 1) : 0,
            'gap_percent'      => $ar ? round((float) $ar['gap_percent'], 1) : 0,
        ];
    }

    send_json([
        'assessment_score'  => round($assessScore, 1),
        'learning_progress' => $learningPct,
        'quiz_average'      => round($quizAvg, 1),
        'test_average'      => round($testAvg, 1),
        'interview_average' => round($interviewAvg, 1),
        'readiness_score'   => $readiness,
        'readiness_status'  => $readiness >= 75 ? 'Placement Ready' : ($readiness >= 50 ? 'Developing' : 'Needs Focus'),
        'subject_breakdown' => $subjectBreakdown,
        'counts'            => [
            'assessments'          => (int) $cAssess->fetchColumn(),
            'quizzes'              => (int) $cQuiz->fetchColumn(),
            'tests'                => (int) $cTest->fetchColumn(),
            'interviews_completed' => (int) $cInt->fetchColumn(),
            'lessons_completed'    => (int) $progRow['done_lessons'],
            'lessons_total'        => (int) $progRow['total_lessons'],
        ],
    ]);
}

send_json(['error' => 'Invalid placement action'], 404);
