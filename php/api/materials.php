<?php
/**
 * PlacePrep PHP API - Module 2: Study Materials Library, Uploads & Approval Visibility
 * Student uploads remain visible only to uploader + admins until status = 'approved'.
 */

declare(strict_types=1);

require_once dirname(__DIR__) . '/config/auth.php';
verify_mutation_origin();

$pdo = get_pdo();
$user = require_auth();
$action = $_GET['action'] ?? 'list';
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($action === 'list' && $method === 'GET') {
    $subjectId = (int) ($_GET['subject_id'] ?? 0);
    $params = [];
    $where = [];

    if ($user['role'] === 'student') {
        $where[] = "(sm.status = 'approved' OR sm.uploaded_by = :uid)";
        $params[':uid'] = (int) $user['id'];
    }
    if ($subjectId > 0) {
        $where[] = 'sm.subject_id = :sid';
        $params[':sid'] = $subjectId;
    }

    $whereSql = $where ? ('WHERE ' . implode(' AND ', $where)) : '';
    $stmt = $pdo->prepare(
        "SELECT sm.id, sm.subject_id, s.name AS subject_name, sm.title, sm.description,
                sm.material_type, sm.external_url, sm.file_name, sm.stored_name, sm.file_size,
                sm.uploaded_by, u.full_name AS uploader_name, sm.uploader_role,
                sm.status, sm.review_note, sm.created_at
         FROM study_materials sm
         JOIN subjects s ON s.id = sm.subject_id
         JOIN users u ON u.id = sm.uploaded_by
         {$whereSql}
         ORDER BY sm.created_at DESC"
    );
    $stmt->execute($params);
    $rows = $stmt->fetchAll();
    foreach ($rows as &$row) {
        $row['has_file'] = !empty($row['stored_name']);
        unset($row['stored_name']);
    }
    send_json(['materials' => $rows]);
}

if ($action === 'upload' && $method === 'POST') {
    $title = trim((string) ($_POST['title'] ?? ''));
    $subjectId = (int) ($_POST['subject_id'] ?? 0);
    $description = trim((string) ($_POST['description'] ?? ''));
    $materialType = in_array($_POST['material_type'] ?? 'pdf', ['pdf', 'notes', 'video', 'slides'], true)
        ? $_POST['material_type']
        : 'pdf';
    $externalUrl = sanitize_url($_POST['external_url'] ?? '');

    if ($title === '' || $subjectId <= 0) {
        send_json(['error' => 'Title and subject are required'], 400);
    }

    $uploaded = handle_uploaded_material_file('file');
    if ($uploaded['stored_name'] === '' && $externalUrl === '') {
        send_json(['error' => 'Attach a document file or provide a valid resource URL'], 400);
    }

    // Admin uploads are published immediately; student uploads require admin approval
    $status = $user['role'] === 'admin' ? 'approved' : 'pending';

    $stmt = $pdo->prepare(
        'INSERT INTO study_materials
         (subject_id, title, description, material_type, external_url, file_name, stored_name, file_size,
          uploaded_by, uploader_role, status)
         VALUES (:sid, :title, :desc, :type, :url, :fname, :sname, :fsize, :uid, :urole, :status)'
    );
    $stmt->execute([
        ':sid'    => $subjectId,
        ':title'  => $title,
        ':desc'   => $description,
        ':type'   => $materialType,
        ':url'    => $externalUrl,
        ':fname'  => $uploaded['file_name'],
        ':sname'  => $uploaded['stored_name'],
        ':fsize'  => $uploaded['file_size'],
        ':uid'    => (int) $user['id'],
        ':urole'  => $user['role'],
        ':status' => $status,
    ]);

    send_json(['ok' => true, 'status' => $status], 201);
}

if ($action === 'download' && $method === 'GET') {
    $id = (int) ($_GET['id'] ?? 0);
    $stmt = $pdo->prepare('SELECT * FROM study_materials WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $id]);
    $mat = $stmt->fetch();

    if (!$mat) {
        send_json(['error' => 'Material not found'], 404);
    }
    if ($user['role'] === 'student' && $mat['status'] !== 'approved' && (int) $mat['uploaded_by'] !== (int) $user['id']) {
        send_json(['error' => 'This material is awaiting admin approval'], 403);
    }
    if (empty($mat['stored_name'])) {
        send_json(['error' => 'No file attached to this material'], 404);
    }

    $uploadDir = ensure_upload_dir();
    $resolved = realpath($uploadDir . DIRECTORY_SEPARATOR . basename($mat['stored_name']));
    if (!$resolved || !str_starts_with($resolved, $uploadDir . DIRECTORY_SEPARATOR) || !is_file($resolved)) {
        send_json(['error' => 'File not found on server'], 404);
    }

    $downloadName = basename($mat['file_name'] ?: $mat['stored_name']);
    header('Content-Type: application/octet-stream');
    header('X-Content-Type-Options: nosniff');
    header('Content-Disposition: attachment; filename="' . str_replace('"', '', $downloadName) . '"');
    header('Content-Length: ' . filesize($resolved));
    readfile($resolved);
    exit;
}

send_json(['error' => 'Invalid materials action'], 404);
