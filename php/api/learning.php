<?php
/**
 * PlacePrep PHP API - Module 2: Personalized Learning Plans, Topics, Lessons & Progress
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/config/auth.php';
verify_mutation_origin();

$pdo = get_pdo();
$user = require_auth('student');
$action = $_GET['action'] ?? 'plan';
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($action === 'plan' && $method === 'GET') {
    $uid = (int) $user['id'];

    $sStmt = $pdo->prepare(
        'SELECT s.id, s.name, s.code, s.category, s.description
         FROM student_subjects ss
         JOIN subjects s ON s.id = ss.subject_id
         WHERE ss.user_id = :uid
         ORDER BY s.name ASC'
    );
    $sStmt->execute([':uid' => $uid]);
    $subjects = $sStmt->fetchAll();

    // Latest assessment proficiency per subject
    $arStmt = $pdo->prepare(
        'SELECT ar.subject_id, ar.score_percent, ar.gap_percent, ar.proficiency
         FROM assessment_results ar
         JOIN (
           SELECT MAX(id) AS latest_id FROM assessment_attempts WHERE user_id = :uid
         ) la ON ar.attempt_id = la.latest_id'
    );
    $arStmt->execute([':uid' => $uid]);
    $profMap = [];
    foreach ($arStmt->fetchAll() as $row) {
        $profMap[(int) $row['subject_id']] = $row;
    }

    $progStmt = $pdo->prepare("SELECT lesson_id FROM student_lesson_progress WHERE user_id = :uid AND status = 'completed'");
    $progStmt->execute([':uid' => $uid]);
    $completedIds = array_map('intval', $progStmt->fetchAll(PDO::FETCH_COLUMN));

    $plan = [];
    foreach ($subjects as $sub) {
        $sid = (int) $sub['id'];
        $tStmt = $pdo->prepare('SELECT * FROM topics WHERE subject_id = :sid ORDER BY display_order, id');
        $tStmt->execute([':sid' => $sid]);
        $topics = $tStmt->fetchAll();

        $totalLessons = 0;
        $doneLessons = 0;
        foreach ($topics as &$topic) {
            $lStmt = $pdo->prepare('SELECT * FROM lessons WHERE topic_id = :tid ORDER BY display_order, id');
            $lStmt->execute([':tid' => (int) $topic['id']]);
            $lessons = $lStmt->fetchAll();
            foreach ($lessons as &$lesson) {
                $done = in_array((int) $lesson['id'], $completedIds, true);
                $lesson['completed'] = $done;
                $totalLessons++;
                if ($done) {
                    $doneLessons++;
                }
            }
            $topic['lessons'] = $lessons;
        }

        $prof = $profMap[$sid] ?? ['score_percent' => null, 'gap_percent' => null, 'proficiency' => 'pending'];
        $priority = $prof['proficiency'] === 'weak' ? 1 : ($prof['proficiency'] === 'moderate' ? 2 : 3);

        $plan[] = [
            'subject'           => $sub,
            'proficiency'       => $prof['proficiency'],
            'score_percent'     => $prof['score_percent'],
            'gap_percent'       => $prof['gap_percent'],
            'priority'          => $priority,
            'total_lessons'     => $totalLessons,
            'completed_lessons' => $doneLessons,
            'progress_percent'  => $totalLessons > 0 ? round(($doneLessons / $totalLessons) * 100, 1) : 0,
            'topics'            => $topics,
        ];
    }

    usort($plan, fn($a, $b) => $a['priority'] <=> $b['priority']);
    send_json(['plan' => $plan]);
}

if ($action === 'toggle_lesson' && $method === 'POST') {
    $body = read_json_body();
    $lessonId = (int) ($body['lesson_id'] ?? 0);
    $completed = !empty($body['completed']);
    if ($lessonId <= 0) {
        send_json(['error' => 'Invalid lesson id'], 400);
    }

    if ($completed) {
        $stmt = $pdo->prepare(
            "INSERT INTO student_lesson_progress (user_id, lesson_id, status)
             VALUES (:uid, :lid, 'completed')
             ON DUPLICATE KEY UPDATE status = 'completed', completed_at = CURRENT_TIMESTAMP"
        );
        $stmt->execute([':uid' => (int) $user['id'], ':lid' => $lessonId]);
    } else {
        $pdo->prepare('DELETE FROM student_lesson_progress WHERE user_id = :uid AND lesson_id = :lid')
            ->execute([':uid' => (int) $user['id'], ':lid' => $lessonId]);
    }

    send_json(['ok' => true, 'lesson_id' => $lessonId, 'completed' => $completed]);
}

send_json(['error' => 'Invalid learning action'], 404);
