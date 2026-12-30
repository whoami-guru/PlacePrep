/**
 * PlacePrep - Module 4 Administration & Content Management Controller
 */

(async function () {
  const viewport = document.getElementById('adminViewport');
  const breadcrumb = document.getElementById('topbarBreadcrumb');
  const topbarActions = document.getElementById('topbarActions');
  const navButtons = document.querySelectorAll('.pp-nav-item[data-view]');

  let activeChart = null;
  let allSubjects = [];
  let allCareers = [];

  function setHeader(trail, actions = '') {
    breadcrumb.textContent = trail;
    topbarActions.innerHTML = actions;
  }

  function clearChart() {
    activeChart = PP.destroyChart(activeChart);
  }

  async function ensureAdmin() {
    const me = await PP.api('../php/api/auth.php?action=me');
    if (me.user.role !== 'admin') {
      window.location.href = 'student.html';
      return false;
    }
    document.getElementById('adminName').textContent = me.user.full_name;
    document.getElementById('adminEmail').textContent = me.user.email;
    return true;
  }

  async function loadCatalog() {
    const data = await PP.api('../php/api/careers.php?action=list');
    allCareers = data.careers || [];
    allSubjects = data.subjects || [];
  }

  async function navigate(view) {
    clearChart();
    navButtons.forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    PP.closeMobileSidebar();

    try {
      const ok = await ensureAdmin();
      if (!ok) return;
      switch (view) {
        case 'dashboard': await renderDashboard(); break;
        case 'students': await renderStudents(); break;
        case 'careers': await renderCareers(); break;
        case 'questions': await renderQuestions(); break;
        case 'materials': await renderMaterials(); break;
        case 'interviews': await renderInterviews(); break;
        case 'reports': await renderReports(); break;
        default: await renderDashboard();
      }
    } catch (err) {
      if (err.status === 401) {
        window.location.href = 'index.html';
        return;
      }
      viewport.innerHTML = `<div class="pp-surface text-danger">${PP.esc(err.message)}</div>`;
    }
  }

  // ---------- DASHBOARD ----------
  async function renderDashboard() {
    setHeader(
      'Admin Console / Dashboard',
      `<button class="btn btn-primary btn-sm" id="jumpApprovalsBtn">Review Pending Uploads</button>`
    );
    document.getElementById('jumpApprovalsBtn').onclick = () => navigate('materials');

    const data = await PP.api('../php/api/admin.php?action=dashboard');
    const m = data.metrics;
    const dist = data.career_distribution || [];

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Administration Overview</h1>
        <p class="pp-meta mb-0">Monitor student readiness, manage syllabus content, and approve community study materials.</p>
      </div>

      <div class="pp-kpi-grid mb-4">
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Registered Students</div>
          <div class="pp-kpi-value">${m.students}</div>
          <div class="pp-kpi-sub">Across ${m.careers} career tracks</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Pending Upload Approvals</div>
          <div class="pp-kpi-value" style="color: ${m.pending_uploads > 0 ? 'var(--pp-warning)' : 'var(--pp-success)'};">${m.pending_uploads}</div>
          <div class="pp-kpi-sub">${m.approved_materials} published resources</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Question Bank</div>
          <div class="pp-kpi-value">${m.questions}</div>
          <div class="pp-kpi-sub">Across ${m.subjects} subjects</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Scheduled Mock Interviews</div>
          <div class="pp-kpi-value">${m.scheduled_interviews}</div>
          <div class="pp-kpi-sub">Awaiting mentor feedback</div>
        </div>
      </div>

      <div class="row g-4">
        <div class="col-lg-7">
          <div class="pp-surface h-100">
            <h2 class="h6 fw-bold mb-3">Student Enrollment by Career Track</h2>
            <div style="height: 260px;"><canvas id="adminCareerChart"></canvas></div>
          </div>
        </div>
        <div class="col-lg-5">
          <div class="pp-surface h-100">
            <h2 class="h6 fw-bold mb-3">Quick Management Actions</h2>
            <div class="d-flex flex-column gap-3">
              <div class="d-flex justify-content-between align-items-center pb-3 border-bottom">
                <div>
                  <div class="fw-semibold small">Approve Student Materials</div>
                  <div class="pp-meta">${m.pending_uploads} awaiting moderation</div>
                </div>
                <button class="btn btn-outline-secondary btn-sm" data-go="materials">Open</button>
              </div>
              <div class="d-flex justify-content-between align-items-center pb-3 border-bottom">
                <div>
                  <div class="fw-semibold small">Manage Question Bank</div>
                  <div class="pp-meta">${m.questions} active MCQ items</div>
                </div>
                <button class="btn btn-outline-secondary btn-sm" data-go="questions">Open</button>
              </div>
              <div class="d-flex justify-content-between align-items-center pb-3 border-bottom">
                <div>
                  <div class="fw-semibold small">Score Mock Interviews</div>
                  <div class="pp-meta">${m.scheduled_interviews} upcoming slots</div>
                </div>
                <button class="btn btn-outline-secondary btn-sm" data-go="interviews">Open</button>
              </div>
              <div class="d-flex justify-content-between align-items-center">
                <div>
                  <div class="fw-semibold small">Cohort Performance Summary</div>
                  <div class="pp-meta">Avg assessment ${m.avg_assessment}% · Avg test ${m.avg_test}%</div>
                </div>
                <button class="btn btn-outline-secondary btn-sm" data-go="reports">View</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    viewport.querySelectorAll('[data-go]').forEach((b) => {
      b.onclick = () => navigate(b.dataset.go);
    });

    if (window.Chart && dist.length) {
      const p = PP.chartPalette();
      const ctx = document.getElementById('adminCareerChart').getContext('2d');
      activeChart = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: dist.map((d) => d.code || d.name),
          datasets: [{
            label: 'Students',
            data: dist.map((d) => d.count),
            backgroundColor: p.accent,
            borderRadius: 4,
            maxBarThickness: 40,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, ticks: { stepSize: 1, color: p.tick }, grid: { color: p.grid } },
            x: { ticks: { color: p.tick }, grid: { display: false } },
          },
          plugins: { legend: { display: false } },
        },
      });
    }
  }

  document.addEventListener('pp-theme-change', () => {
    if (!activeChart) return;
    const p = PP.chartPalette();
    activeChart.data.datasets[0].backgroundColor = p.accent;
    activeChart.options.scales.y.ticks.color = p.tick;
    activeChart.options.scales.y.grid.color = p.grid;
    activeChart.options.scales.x.ticks.color = p.tick;
    activeChart.update();
  });

  // ---------- STUDENT MANAGEMENT ----------
  async function renderStudents() {
    setHeader('Admin Console / Student Management');
    const data = await PP.api('../php/api/admin.php?action=students');
    const students = data.students || [];

    viewport.innerHTML = `
      <div class="mb-4 d-flex flex-wrap justify-content-between align-items-end gap-2">
        <div>
          <h1 class="h3 fw-bold mb-1">Student Management</h1>
          <p class="pp-meta mb-0">${students.length} registered students · Search or update account status.</p>
        </div>
        <input type="search" id="studentSearch" class="form-control" style="max-width: 280px;" placeholder="Filter by name, email or career..." />
      </div>

      <div class="pp-surface-flush">
        <div class="table-responsive">
          <table class="table pp-table" id="studentsTable">
            <thead>
              <tr>
                <th>Student</th>
                <th>Department</th>
                <th>Career Track</th>
                <th class="text-end">Subjects</th>
                <th class="text-end">Best Assessment</th>
                <th class="text-end">Avg Test</th>
                <th>Status</th>
                <th class="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              ${students.map((s) => `
                <tr data-search="${PP.esc(`${s.full_name} ${s.email} ${s.career_name} ${s.department}`.toLowerCase())}">
                  <td>
                    <div class="fw-medium">${PP.esc(s.full_name)}</div>
                    <div class="pp-meta">${PP.esc(s.email)} · ${PP.esc(s.roll_number)}</div>
                  </td>
                  <td>${PP.esc(s.department)}<div class="pp-meta">${PP.esc(s.semester)}</div></td>
                  <td>${PP.esc(s.career_name)}</td>
                  <td class="text-end pp-mono">${s.subject_count}/6</td>
                  <td class="text-end pp-mono">${s.best_assessment}%</td>
                  <td class="text-end pp-mono">${s.avg_test}%</td>
                  <td>${PP.stateLabel(s.status)}</td>
                  <td class="text-end">
                    <button class="btn btn-outline-secondary btn-sm toggle-stu-btn" data-id="${s.id}" data-next="${s.status === 'active' ? 'inactive' : 'active'}">
                      ${s.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('studentSearch').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      viewport.querySelectorAll('#studentsTable tbody tr').forEach((tr) => {
        tr.classList.toggle('d-none', q && !tr.dataset.search.includes(q));
      });
    });

    viewport.querySelectorAll('.toggle-stu-btn').forEach((btn) => {
      btn.onclick = async () => {
        await PP.api('../php/api/admin.php?action=toggle_student_status', {
          method: 'POST',
          body: { student_id: Number(btn.dataset.id), status: btn.dataset.next },
        });
        PP.toast(`Student status updated to ${btn.dataset.next}.`, 'success');
        renderStudents();
      };
    });
  }

  // ---------- CAREERS & SUBJECTS ----------
  async function renderCareers() {
    setHeader('Admin Console / Careers & Subjects');
    await loadCatalog();

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Career Tracks &amp; Subject Catalog</h1>
        <p class="pp-meta mb-0">Add career tracks with readiness targets and manage subjects offered to students.</p>
      </div>

      <div class="row g-4">
        <div class="col-lg-6">
          <div class="pp-surface mb-3">
            <h2 class="h6 fw-bold mb-3">Add Career Track</h2>
            <form id="addCareerForm" class="row g-2">
              <div class="col-md-6"><input class="form-control" name="name" placeholder="Career name" required /></div>
              <div class="col-md-3"><input class="form-control" name="code" placeholder="Code (e.g. AI)" required /></div>
              <div class="col-md-3"><input class="form-control" type="number" name="target_readiness_score" min="40" max="100" value="75" required /></div>
              <div class="col-12"><input class="form-control" name="description" placeholder="Short description" required /></div>
              <div class="col-12 text-end"><button class="btn btn-primary btn-sm">Add Career</button></div>
            </form>
          </div>
          <div class="pp-surface-flush">
            <div class="table-responsive">
              <table class="table pp-table">
                <thead><tr><th>Career</th><th class="text-end">Target</th><th class="text-end">Action</th></tr></thead>
                <tbody>
                  ${allCareers.map((c) => `
                    <tr>
                      <td><div class="fw-medium">${PP.esc(c.name)}</div><div class="pp-meta">${PP.esc(c.code)} · ${PP.esc(c.description)}</div></td>
                      <td class="text-end pp-mono">${c.target_readiness_score}%</td>
                      <td class="text-end"><button class="btn btn-outline-secondary btn-sm del-career-btn" data-id="${c.id}">Remove</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="col-lg-6">
          <div class="pp-surface mb-3">
            <h2 class="h6 fw-bold mb-3">Add Subject</h2>
            <form id="addSubjectForm" class="row g-2">
              <div class="col-md-6"><input class="form-control" name="name" placeholder="Subject name" required /></div>
              <div class="col-md-3"><input class="form-control" name="code" placeholder="Code" required /></div>
              <div class="col-md-3">
                <select class="form-select" name="category">
                  <option value="technical">Technical</option>
                  <option value="core">Core CS</option>
                  <option value="aptitude">Aptitude</option>
                  <option value="communication">Communication</option>
                </select>
              </div>
              <div class="col-12"><input class="form-control" name="description" placeholder="Short syllabus overview" required /></div>
              <div class="col-12 text-end"><button class="btn btn-primary btn-sm">Add Subject</button></div>
            </form>
          </div>
          <div class="pp-surface-flush">
            <div class="table-responsive">
              <table class="table pp-table">
                <thead><tr><th>Subject</th><th>Category</th></tr></thead>
                <tbody>
                  ${allSubjects.map((s) => `
                    <tr>
                      <td><div class="fw-medium">${PP.esc(s.name)}</div><div class="pp-meta">${PP.esc(s.code)}</div></td>
                      <td class="pp-meta text-capitalize">${PP.esc(s.category)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('addCareerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await PP.api('../php/api/admin.php?action=save_career', {
          method: 'POST',
          body: Object.fromEntries(new FormData(e.target)),
        });
        PP.toast('Career track added.', 'success');
        renderCareers();
      } catch (err) {
        PP.toast(err.message, 'error');
      }
    });

    document.getElementById('addSubjectForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await PP.api('../php/api/admin.php?action=save_subject', {
          method: 'POST',
          body: Object.fromEntries(new FormData(e.target)),
        });
        PP.toast('Subject added to catalog.', 'success');
        renderCareers();
      } catch (err) {
        PP.toast(err.message, 'error');
      }
    });

    viewport.querySelectorAll('.del-career-btn').forEach((btn) => {
      btn.onclick = async () => {
        await PP.api(`../php/api/admin.php?action=delete_career&id=${btn.dataset.id}`, { method: 'DELETE' });
        PP.toast('Career track removed.', 'success');
        renderCareers();
      };
    });
  }

  // ---------- QUESTION BANK ----------
  async function renderQuestions() {
    setHeader('Admin Console / Question Bank');
    await loadCatalog();
    const data = await PP.api('../php/api/admin.php?action=questions');
    const questions = data.questions || [];

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Assessment &amp; Question Management</h1>
        <p class="pp-meta mb-0">${questions.length} active multiple-choice questions powering assessments, quizzes, and mock tests.</p>
      </div>

      <form class="pp-surface mb-4" id="addQuestionForm">
        <h2 class="h6 fw-bold mb-3">Add New Question</h2>
        <div class="row g-2">
          <div class="col-md-4">
            <select name="subject_id" class="form-select" required>
              ${allSubjects.map((s) => `<option value="${s.id}">${PP.esc(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="col-md-4">
            <select name="question_type" class="form-select">
              <option value="assessment">Skill Assessment</option>
              <option value="quiz">Practice Quiz</option>
              <option value="technical">Technical Test</option>
              <option value="aptitude">Aptitude Test</option>
              <option value="mock">Mock Test</option>
            </select>
          </div>
          <div class="col-md-2">
            <select name="difficulty" class="form-select">
              <option value="easy">Easy</option>
              <option value="medium" selected>Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <div class="col-md-2">
            <select name="correct_option" class="form-select">
              <option value="a">Answer: A</option>
              <option value="b">Answer: B</option>
              <option value="c">Answer: C</option>
              <option value="d">Answer: D</option>
            </select>
          </div>
          <div class="col-12"><input name="question_text" class="form-control" placeholder="Question prompt" required /></div>
          <div class="col-md-6"><input name="option_a" class="form-control" placeholder="Option A" required /></div>
          <div class="col-md-6"><input name="option_b" class="form-control" placeholder="Option B" required /></div>
          <div class="col-md-6"><input name="option_c" class="form-control" placeholder="Option C" required /></div>
          <div class="col-md-6"><input name="option_d" class="form-control" placeholder="Option D" required /></div>
          <div class="col-md-9"><input name="explanation" class="form-control" placeholder="Brief answer explanation (shown during quiz review)" /></div>
          <div class="col-md-3"><button type="submit" class="btn btn-primary w-100">Add Question</button></div>
        </div>
      </form>

      <div class="pp-surface-flush">
        <div class="table-responsive">
          <table class="table pp-table">
            <thead><tr><th>Question</th><th>Subject</th><th>Type</th><th>Key</th><th class="text-end">Action</th></tr></thead>
            <tbody>
              ${questions.map((q) => `
                <tr>
                  <td>
                    <div class="fw-medium">${PP.esc(q.question_text)}</div>
                    <div class="pp-meta">${PP.esc(q.difficulty)}</div>
                  </td>
                  <td>${PP.esc(q.subject_name)}</td>
                  <td class="pp-meta">${PP.esc(q.question_type)}</td>
                  <td class="pp-mono fw-semibold">${PP.esc(q.correct_option.toUpperCase())}</td>
                  <td class="text-end">
                    <button class="btn btn-outline-secondary btn-sm del-q-btn" data-id="${q.id}">Delete</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('addQuestionForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await PP.api('../php/api/admin.php?action=save_question', {
          method: 'POST',
          body: Object.fromEntries(new FormData(e.target)),
        });
        PP.toast('Question added to bank.', 'success');
        renderQuestions();
      } catch (err) {
        PP.toast(err.message, 'error');
      }
    });

    viewport.querySelectorAll('.del-q-btn').forEach((btn) => {
      btn.onclick = async () => {
        await PP.api(`../php/api/admin.php?action=delete_question&id=${btn.dataset.id}`, { method: 'DELETE' });
        PP.toast('Question deleted.', 'success');
        renderQuestions();
      };
    });
  }

  // ---------- STUDY MATERIALS & APPROVALS ----------
  async function renderMaterials() {
    setHeader('Admin Console / Study Materials & Approvals');
    await loadCatalog();
    const data = await PP.api('../php/api/materials.php?action=list');
    const materials = data.materials || [];

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Study Materials &amp; Upload Approvals</h1>
        <p class="pp-meta mb-0">Admin uploads publish immediately. Student uploads stay private until approved here.</p>
      </div>

      <form class="pp-surface mb-4" id="adminUploadForm">
        <h2 class="h6 fw-bold mb-3">Publish Official Study Material</h2>
        <div class="row g-2">
          <div class="col-md-5"><input name="title" class="form-control" placeholder="Resource title" required /></div>
          <div class="col-md-4">
            <select name="subject_id" class="form-select">
              ${allSubjects.map((s) => `<option value="${s.id}">${PP.esc(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="col-md-3">
            <select name="material_type" class="form-select">
              <option value="pdf">PDF Notes</option>
              <option value="notes">Written Notes</option>
              <option value="slides">Slides</option>
              <option value="video">Video</option>
            </select>
          </div>
          <div class="col-md-5"><input type="file" name="file" class="form-control" accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md" /></div>
          <div class="col-md-4"><input type="url" name="external_url" class="form-control" placeholder="Or external URL (https://...)" /></div>
          <div class="col-md-3"><button type="submit" class="btn btn-primary w-100">Publish Now</button></div>
          <div class="col-12"><input name="description" class="form-control" placeholder="Brief summary for students" /></div>
        </div>
      </form>

      <div class="pp-surface-flush">
        <div class="table-responsive">
          <table class="table pp-table">
            <thead><tr><th>Material</th><th>Subject</th><th>Uploader</th><th>Status</th><th class="text-end">Moderation</th></tr></thead>
            <tbody>
              ${materials.map((m) => {
                const safeExt = PP.safeUrl(m.external_url);
                return `
                  <tr>
                    <td>
                      <div class="fw-medium">${PP.esc(m.title)}</div>
                      <div class="pp-meta">${PP.esc(m.material_type.toUpperCase())} · ${PP.formatDate(m.created_at)}</div>
                    </td>
                    <td>${PP.esc(m.subject_name)}</td>
                    <td>${PP.esc(m.uploader_name)}<div class="pp-meta">${PP.esc(m.uploader_role)}</div></td>
                    <td>${PP.stateLabel(m.status)}</td>
                    <td class="text-end text-nowrap">
                      ${m.has_file ? `<a class="btn btn-outline-secondary btn-sm me-1" href="../php/api/materials.php?action=download&id=${m.id}">File</a>` : ''}
                      ${safeExt ? `<a class="btn btn-outline-secondary btn-sm me-1" href="${PP.esc(safeExt)}" target="_blank" rel="noopener noreferrer">Link</a>` : ''}
                      ${m.status !== 'approved' ? `<button class="btn btn-primary btn-sm me-1 review-mat-btn" data-id="${m.id}" data-status="approved">Approve</button>` : ''}
                      ${m.status !== 'rejected' ? `<button class="btn btn-outline-secondary btn-sm me-1 review-mat-btn" data-id="${m.id}" data-status="rejected">Reject</button>` : ''}
                      <button class="btn btn-outline-secondary btn-sm del-mat-btn" data-id="${m.id}">Delete</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('adminUploadForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await PP.api('../php/api/materials.php?action=upload', { method: 'POST', body: new FormData(e.target) });
        PP.toast('Official material published.', 'success');
        renderMaterials();
      } catch (err) {
        PP.toast(err.message, 'error');
      }
    });

    viewport.querySelectorAll('.review-mat-btn').forEach((btn) => {
      btn.onclick = async () => {
        await PP.api('../php/api/admin.php?action=review_material', {
          method: 'POST',
          body: {
            material_id: Number(btn.dataset.id),
            status: btn.dataset.status,
            review_note: btn.dataset.status === 'approved' ? 'Approved by administrator.' : 'Needs revision before publishing.',
          },
        });
        PP.toast(`Material ${btn.dataset.status}.`, 'success');
        renderMaterials();
      };
    });

    viewport.querySelectorAll('.del-mat-btn').forEach((btn) => {
      btn.onclick = async () => {
        await PP.api(`../php/api/admin.php?action=delete_material&id=${btn.dataset.id}`, { method: 'DELETE' });
        PP.toast('Material deleted.', 'success');
        renderMaterials();
      };
    });
  }

  // ---------- MOCK INTERVIEW REVIEWS ----------
  async function renderInterviews() {
    setHeader('Admin Console / Mock Interview Reviews');
    const data = await PP.api('../php/api/admin.php?action=interviews');
    const rows = data.interviews || [];

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Mock Interviews &amp; Feedback</h1>
        <p class="pp-meta mb-0">Submit evaluation scores and feedback for scheduled student mock interviews.</p>
      </div>

      <div class="d-flex flex-column gap-3">
        ${rows.length ? rows.map((i) => `
          <div class="pp-surface">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div>
                <h2 class="h6 fw-bold mb-0">${PP.esc(i.student_name)} — <span class="text-capitalize">${PP.esc(i.interview_type.replace('_', ' '))}</span></h2>
                <div class="pp-meta">${PP.esc(i.student_email)} · ${PP.formatDate(i.preferred_date)} ${PP.esc(i.preferred_time)} · ${PP.esc(i.career_name)}</div>
              </div>
              <div>${PP.stateLabel(i.status)}</div>
            </div>
            <form class="review-int-form row g-2 mt-2" data-id="${i.id}">
              <div class="col-md-4">
                <label class="form-label">Technical (0–100)</label>
                <input type="number" min="0" max="100" name="technical_score" class="form-control" value="${i.technical_score ?? 75}" required />
              </div>
              <div class="col-md-4">
                <label class="form-label">Communication (0–100)</label>
                <input type="number" min="0" max="100" name="communication_score" class="form-control" value="${i.communication_score ?? 78}" required />
              </div>
              <div class="col-md-4">
                <label class="form-label">Problem Solving (0–100)</label>
                <input type="number" min="0" max="100" name="problem_solving_score" class="form-control" value="${i.problem_solving_score ?? 74}" required />
              </div>
              <div class="col-md-6">
                <input name="strengths" class="form-control" placeholder="Key strengths" value="${PP.esc(i.strengths || '')}" />
              </div>
              <div class="col-md-6">
                <input name="improvements" class="form-control" placeholder="Areas to improve" value="${PP.esc(i.improvements || '')}" />
              </div>
              <div class="col-md-9">
                <input name="interviewer_feedback" class="form-control" placeholder="Detailed interviewer feedback" value="${PP.esc(i.interviewer_feedback || '')}" required />
              </div>
              <div class="col-md-3">
                <button type="submit" class="btn btn-primary w-100">Save Feedback</button>
              </div>
            </form>
          </div>
        `).join('') : `<div class="pp-surface pp-empty">No mock interview requests yet.</div>`}
      </div>
    `;

    viewport.querySelectorAll('.review-int-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        await PP.api('../php/api/admin.php?action=review_interview', {
          method: 'POST',
          body: {
            interview_id: Number(form.dataset.id),
            technical_score: Number(form.technical_score.value),
            communication_score: Number(form.communication_score.value),
            problem_solving_score: Number(form.problem_solving_score.value),
            strengths: form.strengths.value.trim(),
            improvements: form.improvements.value.trim(),
            interviewer_feedback: form.interviewer_feedback.value.trim(),
          },
        });
        PP.toast('Interview feedback saved.', 'success');
        renderInterviews();
      });
    });
  }

  // ---------- REPORTS & MONITORING ----------
  async function renderReports() {
    setHeader(
      'Admin Console / Reports & Monitoring',
      `<button class="btn btn-outline-secondary btn-sm" onclick="window.print()"><i class="bi bi-printer me-1"></i>Print Report</button>`
    );
    const dash = await PP.api('../php/api/admin.php?action=dashboard');
    const stu = await PP.api('../php/api/admin.php?action=students');
    const m = dash.metrics;
    const students = stu.students || [];

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Cohort Performance Report</h1>
        <p class="pp-meta mb-0">Institution-wide snapshot of student assessments, placement tests, and study material moderation.</p>
      </div>

      <div class="pp-kpi-grid mb-4">
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Average Assessment Score</div>
          <div class="pp-kpi-value">${m.avg_assessment}%</div>
          <div class="pp-kpi-sub">Initial diagnostic benchmark</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Average Mock Test Score</div>
          <div class="pp-kpi-value">${m.avg_test}%</div>
          <div class="pp-kpi-sub">Timed placement tests</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Published Study Materials</div>
          <div class="pp-kpi-value">${m.approved_materials}</div>
          <div class="pp-kpi-sub">${m.pending_uploads} pending review</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Total Students</div>
          <div class="pp-kpi-value">${m.students}</div>
          <div class="pp-kpi-sub">${m.careers} career tracks active</div>
        </div>
      </div>

      <div class="pp-surface-flush">
        <div class="p-3 border-bottom"><h2 class="h6 fw-bold mb-0">Student Readiness Summary</h2></div>
        <div class="table-responsive">
          <table class="table pp-table">
            <thead><tr><th>Student</th><th>Career Track</th><th class="text-end">Subjects</th><th class="text-end">Assessment</th><th class="text-end">Mock Tests</th><th>Status</th></tr></thead>
            <tbody>
              ${students.map((s) => `
                <tr>
                  <td class="fw-medium">${PP.esc(s.full_name)}</td>
                  <td>${PP.esc(s.career_name)}</td>
                  <td class="text-end pp-mono">${s.subject_count}/6</td>
                  <td class="text-end pp-mono">${s.best_assessment}%</td>
                  <td class="text-end pp-mono">${s.avg_test}%</td>
                  <td>${PP.stateLabel(s.status)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.view));
  });
  document.getElementById('logoutBtn').addEventListener('click', () => PP.logout());
  PP.wireMobileSidebar();

  navigate('dashboard');
})();
