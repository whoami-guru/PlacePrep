<?php
/**
 * PlacePrep PHP API - Module 4: Administration & Content Management
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/config/auth.php';
verify_mutation_origin();

$pdo = get_pdo();
$admin = require_auth('admin');
$action = $_GET['action'] ?? 'dashboard';
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($action === 'dashboard' && $method === 'GET') {
    $totalStudents = (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'student'")->fetchColumn();
    $totalCareers = (int) $pdo->query('SELECT COUNT(*) FROM careers')->fetchColumn();
    $totalSubjects = (int) $pdo->query('SELECT COUNT(*) FROM subjects')->fetchColumn();
    $totalQuestions = (int) $pdo->query('SELECT COUNT(*) FROM questions')->fetchColumn();
    $pendingUploads = (int) $pdo->query("SELECT COUNT(*) FROM study_materials WHERE status = 'pending'")->fetchColumn();
    $approvedMaterials = (int) $pdo->query("SELECT COUNT(*) FROM study_materials WHERE status = 'approved'")->fetchColumn();
    $scheduledInterviews = (int) $pdo->query("SELECT COUNT(*) FROM mock_interviews WHERE status = 'scheduled'")->fetchColumn();
    $avgAssessment = round((float) $pdo->query('SELECT COALESCE(AVG(score_percent),0) FROM assessment_attempts')->fetchColumn(), 1);
    $avgTest = round((float) $pdo->query('SELECT COALESCE(AVG(score_percent),0) FROM test_attempts')->fetchColumn(), 1);

    $dist = $pdo->query(
        'SELECT c.name, c.code, COUNT(sp.user_id) AS count
         FROM careers c
         LEFT JOIN student_profiles sp ON sp.career_id = c.id
         GROUP BY c.id, c.name, c.code
         ORDER BY c.name ASC'
    )->fetchAll();

    send_json([
        'metrics' => [
            'students'             => $totalStudents,
            'careers'              => $totalCareers,
            'subjects'             => $totalSubjects,
            'questions'            => $totalQuestions,
            'pending_uploads'      => $pendingUploads,
            'approved_materials'   => $approvedMaterials,
            'scheduled_interviews' => $scheduledInterviews,
            'avg_assessment'       => $avgAssessment,
            'avg_test'             => $avgTest,
        ],
        'career_distribution' => $dist,
    ]);
}

if ($action === 'students' && $method === 'GET') {
    $rows = $pdo->query(
        "SELECT u.id, u.full_name, u.email, u.status, u.created_at,
                sp.roll_number, sp.department, sp.semester, sp.cgpa,
                c.name AS career_name,
                (SELECT COUNT(*) FROM student_subjects ss WHERE ss.user_id = u.id) AS subject_count,
                (SELECT COALESCE(MAX(aa.score_percent),0) FROM assessment_attempts aa WHERE aa.user_id = u.id) AS best_assessment,
                (SELECT COALESCE(AVG(ta.score_percent),0) FROM test_attempts ta WHERE ta.user_id = u.id) AS avg_test
         FROM users u
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN careers c ON c.id = sp.career_id
         WHERE u.role = 'student'
         ORDER BY u.created_at DESC"
    )->fetchAll();
    send_json(['students' => $rows]);
}

if ($action === 'toggle_student_status' && $method === 'POST') {
    $body = read_json_body();
    $studentId = (int) ($body['student_id'] ?? 0);
    $status = ($body['status'] ?? 'active') === 'inactive' ? 'inactive' : 'active';
    $pdo->prepare("UPDATE users SET status = :s WHERE id = :id AND role = 'student'")
        ->execute([':s' => $status, ':id' => $studentId]);
    send_json(['ok' => true]);
}

if ($action === 'save_career' && $method === 'POST') {
    $body = read_json_body();
    $name = trim((string) ($body['name'] ?? ''));
    $code = strtoupper(trim((string) ($body['code'] ?? '')));
    $desc = trim((string) ($body['description'] ?? ''));
    $target = min(100, max(40, (int) ($body['target_readiness_score'] ?? 75)));
    if ($name === '' || $code === '') {
        send_json(['error' => 'Career name and code are required'], 400);
    }
    try {
        $pdo->prepare('INSERT INTO careers (name, code, description, target_readiness_score) VALUES (:n, :c, :d, :t)')
            ->execute([':n' => $name, ':c' => $code, ':d' => $desc, ':t' => $target]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            send_json(['error' => 'Career with that name or code already exists'], 409);
        }
        send_json(['error' => 'Unable to save career'], 500);
    }
    send_json(['ok' => true], 201);
}

if ($action === 'delete_career' && $method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $pdo->prepare('DELETE FROM careers WHERE id = :id')->execute([':id' => $id]);
    send_json(['ok' => true]);
}

if ($action === 'save_subject' && $method === 'POST') {
    $body = read_json_body();
    $name = trim((string) ($body['name'] ?? ''));
    $code = strtoupper(trim((string) ($body['code'] ?? '')));
    $cat = in_array($body['category'] ?? 'technical', ['technical', 'aptitude', 'core', 'communication'], true)
        ? $body['category']
        : 'technical';
    $desc = trim((string) ($body['description'] ?? ''));
    if ($name === '' || $code === '') {
        send_json(['error' => 'Subject name and code are required'], 400);
    }
    try {
        $pdo->prepare('INSERT INTO subjects (name, code, category, description) VALUES (:n, :c, :cat, :d)')
            ->execute([':n' => $name, ':c' => $code, ':cat' => $cat, ':d' => $desc]);
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            send_json(['error' => 'Subject with that name or code already exists'], 409);
        }
        send_json(['error' => 'Unable to save subject'], 500);
    }
    send_json(['ok' => true], 201);
}

if ($action === 'questions' && $method === 'GET') {
    $rows = $pdo->query(
        'SELECT q.*, s.name AS subject_name
         FROM questions q JOIN subjects s ON s.id = q.subject_id
         ORDER BY q.id DESC'
    )->fetchAll();
    send_json(['questions' => $rows]);
}

if ($action === 'save_question' && $method === 'POST') {
    $body = read_json_body();
    $subjectId = (int) ($body['subject_id'] ?? 0);
    $type = in_array($body['question_type'] ?? 'assessment', ['assessment', 'quiz', 'technical', 'aptitude', 'mock'], true)
        ? $body['question_type']
        : 'assessment';
    $diff = in_array($body['difficulty'] ?? 'medium', ['easy', 'medium', 'hard'], true) ? $body['difficulty'] : 'medium';
    $qtext = trim((string) ($body['question_text'] ?? ''));
    $a = trim((string) ($body['option_a'] ?? ''));
    $b = trim((string) ($body['option_b'] ?? ''));
    $c = trim((string) ($body['option_c'] ?? ''));
    $d = trim((string) ($body['option_d'] ?? ''));
    $correct = in_array(strtolower((string) ($body['correct_option'] ?? 'a')), ['a', 'b', 'c', 'd'], true)
        ? strtolower((string) $body['correct_option'])
        : 'a';
    $exp = trim((string) ($body['explanation'] ?? ''));

    if ($subjectId <= 0 || $qtext === '' || $a === '' || $b === '' || $c === '' || $d === '') {
        send_json(['error' => 'Complete all question fields'], 400);
    }

    $pdo->prepare(
        'INSERT INTO questions (subject_id, question_type, difficulty, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, created_by)
         VALUES (:sid, :type, :diff, :qt, :a, :b, :c, :d, :cor, :exp, :uid)'
    )->execute([
        ':sid'  => $subjectId,
        ':type' => $type,
        ':diff' => $diff,
        ':qt'   => $qtext,
        ':a'    => $a,
        ':b'    => $b,
        ':c'    => $c,
        ':d'    => $d,
        ':cor'  => $correct,
        ':exp'  => $exp,
        ':uid'  => (int) $admin['id'],
    ]);
    send_json(['ok' => true], 201);
}

if ($action === 'delete_question' && $method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $pdo->prepare('DELETE FROM questions WHERE id = :id')->execute([':id' => $id]);
    send_json(['ok' => true]);
}

if ($action === 'review_material' && $method === 'POST') {
    $body = read_json_body();
    $id = (int) ($body['material_id'] ?? 0);
    $status = in_array($body['status'] ?? '', ['approved', 'rejected'], true) ? $body['status'] : '';
    $note = trim((string) ($body['review_note'] ?? ''));
    if ($id <= 0 || $status === '') {
        send_json(['error' => 'Valid material id and decision required'], 400);
    }

    $pdo->prepare(
        'UPDATE study_materials SET status = :s, review_note = :n, reviewed_by = :r, reviewed_at = CURRENT_TIMESTAMP WHERE id = :id'
    )->execute([
        ':s'  => $status,
        ':n'  => $note,
        ':r'  => (int) $admin['id'],
        ':id' => $id,
    ]);
    send_json(['ok' => true]);
}

if ($action === 'delete_material' && $method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $stmt = $pdo->prepare('SELECT stored_name FROM study_materials WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $id]);
    $stored = (string) $stmt->fetchColumn();
    if ($stored !== '') {
        $uploadDir = ensure_upload_dir();
        $resolved = realpath($uploadDir . DIRECTORY_SEPARATOR . basename($stored));
        if ($resolved && str_starts_with($resolved, $uploadDir . DIRECTORY_SEPARATOR) && is_file($resolved)) {
            unlink($resolved);
        }
    }
    $pdo->prepare('DELETE FROM study_materials WHERE id = :id')->execute([':id' => $id]);
    send_json(['ok' => true]);
}

if ($action === 'interviews' && $method === 'GET') {
    $rows = $pdo->query(
        "SELECT mi.*, u.full_name AS student_name, u.email AS student_email, c.name AS career_name
         FROM mock_interviews mi
         JOIN users u ON u.id = mi.user_id
         LEFT JOIN careers c ON c.id = mi.career_id
         ORDER BY mi.status = 'scheduled' DESC, mi.preferred_date ASC"
    )->fetchAll();
    send_json(['interviews' => $rows]);
}

if ($action === 'review_interview' && $method === 'POST') {
    $body = read_json_body();
    $id = (int) ($body['interview_id'] ?? 0);
    $tech = min(100, max(0, (int) ($body['technical_score'] ?? 0)));
    $comm = min(100, max(0, (int) ($body['communication_score'] ?? 0)));
    $ps = min(100, max(0, (int) ($body['problem_solving_score'] ?? 0)));
    $overall = round(($tech + $comm + $ps) / 3, 2);
    $feedback = trim((string) ($body['interviewer_feedback'] ?? ''));
    $strengths = trim((string) ($body['strengths'] ?? ''));
    $improvements = trim((string) ($body['improvements'] ?? ''));

    $pdo->prepare(
        "UPDATE mock_interviews
         SET status = 'completed', technical_score = :t, communication_score = :c,
             problem_solving_score = :p, overall_score = :o, interviewer_feedback = :f,
             strengths = :s, improvements = :i, reviewed_by = :r
         WHERE id = :id"
    )->execute([
        ':t' => $tech,
        ':c' => $comm,
        ':p' => $ps,
        ':o' => $overall,
        ':f' => $feedback,
        ':s' => $strengths,
        ':i' => $improvements,
        ':r' => (int) $admin['id'],
        ':id' => $id,
    ]);
    send_json(['ok' => true, 'overall_score' => $overall]);
}

send_json(['error' => 'Invalid admin action'], 404);
