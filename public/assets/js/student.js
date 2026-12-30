/**
 * PlacePrep - Student Portal Controller (Pure Vanilla JavaScript)
 * Implements Module 1 (Profile/Career/Assessment/Gap Analysis),
 * Module 2 (Learning Plan/Quizzes/Assignments/Study Materials & Uploads),
 * Module 3 (Technical/Aptitude/Mock Tests/Mock Interviews/Readiness Analytics).
 */

(async function () {
  const viewport = document.getElementById('studentViewport');
  const breadcrumb = document.getElementById('topbarBreadcrumb');
  const topbarActions = document.getElementById('topbarActions');
  const navButtons = document.querySelectorAll('.pp-nav-item[data-view]');

  const state = {
    user: null,
    profile: null,
    subjects: [],
    allCareers: [],
    allSubjects: [],
    careerMappings: [],
    activeView: 'dashboard',
    chart: null,
    testTimer: null,
  };

  function clearChart() {
    state.chart = PP.destroyChart(state.chart);
  }

  function clearTimer() {
    if (state.testTimer) {
      clearInterval(state.testTimer);
      state.testTimer = null;
    }
  }

  function setHeader(trail, actionHtml = '') {
    breadcrumb.textContent = trail;
    topbarActions.innerHTML = actionHtml;
  }

  async function refreshMe() {
    const data = await PP.api('../php/api/auth.php?action=me');
    if (data.user.role !== 'student') {
      window.location.href = 'admin.html';
      return false;
    }
    state.user = data.user;
    state.profile = data.profile || {};
    state.subjects = data.subjects || [];
    document.getElementById('sidebarUserName').textContent = state.user.full_name;
    document.getElementById('sidebarUserEmail').textContent = state.user.email;
    return true;
  }

  async function loadCatalog() {
    const data = await PP.api('../php/api/careers.php?action=list');
    state.allCareers = data.careers || [];
    state.allSubjects = data.subjects || [];
    state.careerMappings = data.career_subjects || [];
  }

  async function navigate(view) {
    clearChart();
    clearTimer();
    state.activeView = view;
    navButtons.forEach((b) => b.classList.toggle('active', b.dataset.view === view));
    PP.closeMobileSidebar();

    try {
      await refreshMe();
      switch (view) {
        case 'dashboard': await renderDashboard(); break;
        case 'career': await renderCareerProfile(); break;
        case 'assessment': await renderAssessment(); break;
        case 'gaps': await renderGapAnalysis(); break;
        case 'plan': await renderLearningPlan(); break;
        case 'quizzes': await renderQuizzes(); break;
        case 'assignments': await renderAssignments(); break;
        case 'materials': await renderMaterials(); break;
        case 'tests': await renderTests(); break;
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
      'Student Portal / Dashboard',
      `<button class="btn btn-primary btn-sm" id="dashStartBtn">Take Assessment</button>`
    );
    document.getElementById('dashStartBtn').onclick = () => navigate('assessment');

    const analytics = await PP.api('../php/api/placement.php?action=analytics');
    const careerName = state.profile.career_name || 'Not selected yet';
    const hasCareer = Boolean(state.profile.career_id && state.subjects.length);
    const hasAssess = Boolean(state.profile.initial_assessment_completed);

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Welcome, ${PP.esc(state.user.full_name.split(' ')[0])}</h1>
        <div class="pp-meta">
          Target career: <strong class="text-dark">${PP.esc(careerName)}</strong>
          <span class="mx-2" aria-hidden="true">·</span>
          Selected subjects: <span class="pp-mono">${state.subjects.length}/6</span>
          <span class="mx-2" aria-hidden="true">·</span>
          Status: <strong class="${analytics.readiness_score >= 75 ? 'text-success' : analytics.readiness_score >= 50 ? 'text-warning' : 'text-danger'}">${PP.esc(analytics.readiness_status)}</strong>
        </div>
      </div>

      <div class="pp-kpi-grid mb-4">
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Placement Readiness</div>
          <div class="pp-kpi-value">${analytics.readiness_score}%</div>
          <div class="pp-kpi-sub">Composite score across all modules</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Learning Plan Progress</div>
          <div class="pp-kpi-value">${analytics.learning_progress}%</div>
          <div class="pp-kpi-sub">${analytics.counts.lessons_completed} of ${analytics.counts.lessons_total} lessons completed</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Skill Assessment Peak</div>
          <div class="pp-kpi-value">${analytics.assessment_score}%</div>
          <div class="pp-kpi-sub">${analytics.counts.assessments} attempt${analytics.counts.assessments === 1 ? '' : 's'} logged</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Mock Test Average</div>
          <div class="pp-kpi-value">${analytics.test_average}%</div>
          <div class="pp-kpi-sub">${analytics.counts.tests} test${analytics.counts.tests === 1 ? '' : 's'} completed</div>
        </div>
      </div>

      <div class="row g-4">
        <div class="col-lg-7">
          <div class="pp-surface h-100">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <h2 class="h6 fw-bold mb-0">Subject Readiness Overview</h2>
              <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none" id="goGapLink">Full gap analysis</button>
            </div>
            ${analytics.subject_breakdown.length ? `<div style="height: 260px;"><canvas id="dashChart"></canvas></div>` : `
              <div class="pp-empty">
                <i class="bi bi-compass"></i>
                <p class="mb-3">Select your target career and up to 6 subjects to unlock your skill chart.</p>
                <button type="button" class="btn btn-primary btn-sm" id="emptyCareerBtn">Choose Career &amp; Subjects</button>
              </div>
            `}
          </div>
        </div>

        <div class="col-lg-5">
          <div class="pp-surface h-100">
            <h2 class="h6 fw-bold mb-3">Preparation Roadmap</h2>
            <div class="d-flex flex-column gap-3">
              <div class="d-flex justify-content-between align-items-start pb-3 border-bottom">
                <div>
                  <div class="fw-semibold small">1. Choose Career &amp; Subjects</div>
                  <div class="pp-meta">${hasCareer ? `${state.subjects.length} subjects configured` : 'Pick 1 career and up to 6 subjects'}</div>
                </div>
                <button class="btn btn-outline-secondary btn-sm" data-jump="career">${hasCareer ? 'Edit' : 'Start'}</button>
              </div>
              <div class="d-flex justify-content-between align-items-start pb-3 border-bottom">
                <div>
                  <div class="fw-semibold small">2. Complete Initial Assessment</div>
                  <div class="pp-meta">${hasAssess ? `Best score ${analytics.assessment_score}%` : 'Measure strengths & weak areas'}</div>
                </div>
                <button class="btn btn-outline-secondary btn-sm" data-jump="assessment">${hasAssess ? 'Retake' : 'Take'}</button>
              </div>
              <div class="d-flex justify-content-between align-items-start pb-3 border-bottom">
                <div>
                  <div class="fw-semibold small">3. Follow Personalized Plan</div>
                  <div class="pp-meta">${analytics.counts.lessons_completed} lessons completed so far</div>
                </div>
                <button class="btn btn-outline-secondary btn-sm" data-jump="plan">Open</button>
              </div>
              <div class="d-flex justify-content-between align-items-start">
                <div>
                  <div class="fw-semibold small">4. Attempt Mock Tests &amp; Interview</div>
                  <div class="pp-meta">${analytics.counts.tests} tests · ${analytics.counts.interviews_completed} interviews reviewed</div>
                </div>
                <button class="btn btn-outline-secondary btn-sm" data-jump="tests">Practice</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('goGapLink').onclick = () => navigate('gaps');
    const emptyBtn = document.getElementById('emptyCareerBtn');
    if (emptyBtn) emptyBtn.onclick = () => navigate('career');
    viewport.querySelectorAll('[data-jump]').forEach((b) => {
      b.onclick = () => navigate(b.dataset.jump);
    });

    if (analytics.subject_breakdown.length && window.Chart) {
      const p = PP.chartPalette();
      const ctx = document.getElementById('dashChart').getContext('2d');
      state.chart = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: analytics.subject_breakdown.map((s) => s.subject_code || s.subject_name),
          datasets: [
            {
              label: 'Assessment %',
              data: analytics.subject_breakdown.map((s) => s.assessment_score),
              backgroundColor: p.accent,
              borderRadius: 4,
              maxBarThickness: 32,
            },
            {
              label: 'Gap to Target %',
              data: analytics.subject_breakdown.map((s) => s.gap_percent),
              backgroundColor: p.muted,
              borderRadius: 4,
              maxBarThickness: 32,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: { beginAtZero: true, max: 100, ticks: { color: p.tick, callback: (v) => `${v}%` }, grid: { color: p.grid } },
            x: { ticks: { color: p.tick }, grid: { display: false } },
          },
          plugins: { legend: { position: 'bottom', labels: { color: p.legend, boxWidth: 10, font: { size: 12 } } } },
        },
      });
    }
  }

  // ---------- MODULE 1: PROFILE, CAREER & SUBJECT SELECTION ----------
  async function renderCareerProfile() {
    setHeader('Module 1 / Profile & Career Selection');
    await loadCatalog();

    let selectedCareer = state.profile.career_id || (state.allCareers[0] ? state.allCareers[0].id : 0);
    let selectedSubs = new Set(state.subjects.map((s) => s.id));

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Student Profile &amp; Career Track</h1>
        <p class="pp-meta mb-0">Keep your academic profile updated, select one target career path, and choose up to 6 subjects.</p>
      </div>

      <div class="row g-4">
        <div class="col-lg-4">
          <form class="pp-surface" id="profileForm">
            <h2 class="h6 fw-bold mb-3">Academic Profile</h2>
            <div class="mb-3">
              <label class="form-label">Full name</label>
              <input class="form-control" id="pfName" value="${PP.esc(state.user.full_name)}" required />
            </div>
            <div class="row g-2 mb-3">
              <div class="col-6">
                <label class="form-label">Roll number</label>
                <input class="form-control" id="pfRoll" value="${PP.esc(state.profile.roll_number || '')}" />
              </div>
              <div class="col-6">
                <label class="form-label">CGPA</label>
                <input type="number" step="0.01" min="0" max="10" class="form-control" id="pfCgpa" value="${state.profile.cgpa ?? ''}" />
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label">Department</label>
              <input class="form-control" id="pfDept" value="${PP.esc(state.profile.department || '')}" />
            </div>
            <div class="row g-2 mb-3">
              <div class="col-6">
                <label class="form-label">Semester</label>
                <input class="form-control" id="pfSem" value="${PP.esc(state.profile.semester || '')}" />
              </div>
              <div class="col-6">
                <label class="form-label">Phone</label>
                <input class="form-control" id="pfPhone" value="${PP.esc(state.profile.phone || '')}" />
              </div>
            </div>
            <div class="mb-3">
              <label class="form-label">Short bio / interests</label>
              <textarea class="form-control" id="pfBio" rows="2">${PP.esc(state.profile.bio || '')}</textarea>
            </div>
            <button type="submit" class="btn btn-outline-secondary w-100">Save Profile Details</button>
          </form>
        </div>

        <div class="col-lg-8">
          <div class="pp-surface">
            <div class="d-flex justify-content-between align-items-center mb-3">
              <div>
                <h2 class="h6 fw-bold mb-0">Step 1: Select One Career Path</h2>
                <div class="pp-meta">Sets your placement readiness benchmark score</div>
              </div>
            </div>
            <div class="row g-2 mb-4" id="careerChoices"></div>

            <div class="d-flex justify-content-between align-items-center mb-2">
              <div>
                <h2 class="h6 fw-bold mb-0">Step 2: Select Subjects (Maximum 6)</h2>
                <div class="pp-meta">Recommended subjects for your chosen career are highlighted</div>
              </div>
              <div class="small fw-semibold pp-mono" id="subjectCounter">0 / 6 selected</div>
            </div>
            <div class="row g-2 mb-4" id="subjectChoices"></div>

            <div class="d-flex justify-content-end gap-2">
              <button type="button" class="btn btn-outline-secondary" id="applyRecommendedBtn">Use Recommended 6</button>
              <button type="button" class="btn btn-primary" id="saveCareerBtn">Save Career &amp; Subjects</button>
            </div>
          </div>
        </div>
      </div>
    `;

    function drawChoices() {
      const recIds = new Set(
        state.careerMappings.filter((m) => m.career_id === selectedCareer).map((m) => m.subject_id)
      );

      document.getElementById('careerChoices').innerHTML = state.allCareers.map((c) => `
        <div class="col-md-6">
          <div class="pp-choice-row ${selectedCareer === c.id ? 'selected' : ''}" data-career="${c.id}">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <strong class="small">${PP.esc(c.name)}</strong>
              <span class="pp-meta pp-mono">Target ${c.target_readiness_score}%</span>
            </div>
            <div class="pp-meta">${PP.esc(c.description)}</div>
          </div>
        </div>
      `).join('');

      document.getElementById('subjectChoices').innerHTML = state.allSubjects.map((s) => `
        <div class="col-md-6">
          <div class="pp-choice-row ${selectedSubs.has(s.id) ? 'selected' : ''}" data-subject="${s.id}">
            <div class="d-flex justify-content-between align-items-center">
              <strong class="small">${PP.esc(s.name)}</strong>
              <span class="pp-meta">${recIds.has(s.id) ? 'Recommended' : PP.esc(s.category)}</span>
            </div>
            <div class="pp-meta text-truncate">${PP.esc(s.description)}</div>
          </div>
        </div>
      `).join('');

      document.getElementById('subjectCounter').textContent = `${selectedSubs.size} / 6 selected`;

      viewport.querySelectorAll('[data-career]').forEach((el) => {
        el.onclick = () => {
          selectedCareer = Number(el.dataset.career);
          drawChoices();
        };
      });
      viewport.querySelectorAll('[data-subject]').forEach((el) => {
        el.onclick = () => {
          const sid = Number(el.dataset.subject);
          if (selectedSubs.has(sid)) {
            selectedSubs.delete(sid);
          } else {
            if (selectedSubs.size >= 6) {
              PP.toast('You can select a maximum of 6 subjects.', 'error');
              return;
            }
            selectedSubs.add(sid);
          }
          drawChoices();
        };
      });
    }

    drawChoices();

    document.getElementById('applyRecommendedBtn').onclick = () => {
      const rec = state.careerMappings
        .filter((m) => m.career_id === selectedCareer)
        .slice(0, 6)
        .map((m) => m.subject_id);
      selectedSubs = new Set(rec);
      drawChoices();
    };

    document.getElementById('saveCareerBtn').onclick = async () => {
      try {
        await PP.api('../php/api/careers.php?action=select', {
          method: 'POST',
          body: { career_id: selectedCareer, subject_ids: [...selectedSubs] },
        });
        PP.toast('Career path and subjects saved.', 'success');
        await refreshMe();
      } catch (err) {
        PP.toast(err.message, 'error');
      }
    };

    document.getElementById('profileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await PP.api('../php/api/auth.php?action=update_profile', {
          method: 'PUT',
          body: {
            full_name: document.getElementById('pfName').value.trim(),
            roll_number: document.getElementById('pfRoll').value.trim(),
            cgpa: document.getElementById('pfCgpa').value,
            department: document.getElementById('pfDept').value.trim(),
            semester: document.getElementById('pfSem').value.trim(),
            phone: document.getElementById('pfPhone').value.trim(),
            bio: document.getElementById('pfBio').value.trim(),
          },
        });
        PP.toast('Profile updated successfully.', 'success');
        await refreshMe();
      } catch (err) {
        PP.toast(err.message, 'error');
      }
    });
  }

  // ---------- MODULE 1: INITIAL SKILL ASSESSMENT ----------
  async function renderAssessment() {
    setHeader('Module 1 / Skill Assessment');
    if (!state.subjects.length) {
      viewport.innerHTML = `
        <div class="pp-surface pp-empty">
          <i class="bi bi-clipboard-x"></i>
          <h2 class="h5 fw-bold mb-2">Select your subjects first</h2>
          <p class="mb-3">Choose a target career and up to 6 subjects so we can generate your skill assessment.</p>
          <button class="btn btn-primary" id="goCareerFirst">Choose Career &amp; Subjects</button>
        </div>
      `;
      document.getElementById('goCareerFirst').onclick = () => navigate('career');
      return;
    }

    const data = await PP.api('../php/api/assessments.php?action=questions');
    const questions = data.questions || [];

    viewport.innerHTML = `
      <div class="mb-4 d-flex flex-wrap justify-content-between align-items-end gap-2">
        <div>
          <h1 class="h3 fw-bold mb-1">Initial Skill Assessment</h1>
          <div class="pp-meta">${questions.length} diagnostic questions across your selected subjects · Used to build your personalized learning plan</div>
        </div>
      </div>

      <form id="assessmentForm" class="d-flex flex-column gap-3">
        ${questions.map((q, idx) => `
          <div class="pp-surface">
            <div class="pp-meta mb-1">${PP.esc(q.subject_name)} · Question ${idx + 1} · ${PP.esc(q.difficulty)}</div>
            <div class="fw-semibold mb-3">${PP.esc(q.question_text)}</div>
            ${['a', 'b', 'c', 'd'].map((opt) => `
              <label class="pp-option-label">
                <input type="radio" class="form-check-input m-0" name="q_${q.id}" value="${opt}" required />
                <span>${PP.esc(q[`option_${opt}`])}</span>
              </label>
            `).join('')}
          </div>
        `).join('')}
        <div class="d-flex justify-content-end">
          <button type="submit" class="btn btn-primary px-4">Submit Assessment &amp; Analyze Gaps</button>
        </div>
      </form>
    `;

    document.getElementById('assessmentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const answers = {};
      questions.forEach((q) => {
        const checked = e.target.querySelector(`input[name="q_${q.id}"]:checked`);
        if (checked) answers[q.id] = checked.value;
      });
      try {
        const res = await PP.api('../php/api/assessments.php?action=submit', { method: 'POST', body: { answers } });
        PP.toast(`Assessment scored ${res.score_percent}% (${res.correct}/${res.total}).`, 'success');
        navigate('gaps');
      } catch (err) {
        PP.toast(err.message, 'error');
      }
    });
  }

  // ---------- MODULE 1: GAP ANALYSIS & STRENGTHS/WEAKNESSES ----------
  async function renderGapAnalysis() {
    setHeader(
      'Module 1 / Skill-Gap Analysis',
      `<button class="btn btn-primary btn-sm" id="retakeBtn">Retake Assessment</button>`
    );
    document.getElementById('retakeBtn').onclick = () => navigate('assessment');

    const data = await PP.api('../php/api/assessments.php?action=results');
    const breakdown = data.latest_breakdown || [];
    const attempts = data.attempts || [];

    if (!breakdown.length) {
      viewport.innerHTML = `
        <div class="pp-surface pp-empty">
          <i class="bi bi-bar-chart"></i>
          <h2 class="h5 fw-bold mb-2">No assessment results yet</h2>
          <p class="mb-3">Complete the initial skill assessment to see your strengths, weaknesses, and gap analysis.</p>
          <button class="btn btn-primary" id="takeFirstBtn">Take Skill Assessment</button>
        </div>
      `;
      document.getElementById('takeFirstBtn').onclick = () => navigate('assessment');
      return;
    }

    const strengths = breakdown.filter((b) => b.proficiency === 'strong');
    const moderate = breakdown.filter((b) => b.proficiency === 'moderate');
    const weak = breakdown.filter((b) => b.proficiency === 'weak');

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Skill-Gap Analysis</h1>
        <div class="pp-meta">Latest score: <strong class="text-dark">${attempts[0].score_percent}%</strong> · Target benchmark: ${breakdown[0].benchmark_percent}% · Taken ${PP.formatDate(attempts[0].taken_at)}</div>
      </div>

      <div class="pp-kpi-grid mb-4">
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Strengths</div>
          <div class="pp-kpi-value" style="color: var(--pp-success);">${strengths.length}</div>
          <div class="pp-kpi-sub">At or above career benchmark</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Moderate</div>
          <div class="pp-kpi-value" style="color: var(--pp-warning);">${moderate.length}</div>
          <div class="pp-kpi-sub">Between 50% and target</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Weak Areas</div>
          <div class="pp-kpi-value" style="color: var(--pp-danger);">${weak.length}</div>
          <div class="pp-kpi-sub">Priority subjects in learning plan</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Assessments Taken</div>
          <div class="pp-kpi-value">${attempts.length}</div>
          <div class="pp-kpi-sub">Progress history stored</div>
        </div>
      </div>

      <div class="row g-4 mb-4">
        <div class="col-lg-6">
          <div class="pp-surface h-100">
            <h2 class="h6 fw-bold mb-3">Score vs. Career Benchmark</h2>
            <div style="height: 280px;"><canvas id="gapChart"></canvas></div>
          </div>
        </div>
        <div class="col-lg-6">
          <div class="pp-surface-flush h-100">
            <div class="p-3 border-bottom"><h2 class="h6 fw-bold mb-0">Subject Breakdown</h2></div>
            <div class="table-responsive">
              <table class="table pp-table">
                <thead>
                  <tr><th>Subject</th><th class="text-end">Score</th><th class="text-end">Gap</th><th>Level</th></tr>
                </thead>
                <tbody>
                  ${breakdown.map((b) => `
                    <tr>
                      <td class="fw-medium">${PP.esc(b.subject_name)}</td>
                      <td class="text-end pp-mono">${b.score_percent}%</td>
                      <td class="text-end pp-mono">${b.gap_percent > 0 ? `-${b.gap_percent}%` : '0%'}</td>
                      <td>${PP.stateLabel(b.proficiency)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      <div class="pp-surface d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <div class="fw-semibold">Your personalized learning plan is ready</div>
          <div class="pp-meta">Subjects with the largest skill gap are automatically placed at the top of Module 2.</div>
        </div>
        <button class="btn btn-primary" id="openPlanBtn">Open Personalized Learning Plan</button>
      </div>
    `;

    document.getElementById('openPlanBtn').onclick = () => navigate('plan');

    if (window.Chart) {
      const p = PP.chartPalette();
      const ctx = document.getElementById('gapChart').getContext('2d');
      state.chart = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: breakdown.map((b) => b.subject_code || b.subject_name),
          datasets: [
            { label: 'Your Score %', data: breakdown.map((b) => b.score_percent), backgroundColor: p.accent, borderRadius: 4 },
            { label: 'Target %', data: breakdown.map((b) => b.benchmark_percent), backgroundColor: p.mutedStrong, borderRadius: 4 },
          ],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { beginAtZero: true, max: 100, ticks: { color: p.tick, callback: (v) => `${v}%` }, grid: { color: p.grid } },
            y: { ticks: { color: p.tick }, grid: { display: false } },
          },
          plugins: { legend: { position: 'bottom', labels: { color: p.legend, boxWidth: 10 } } },
        },
      });
    }
  }

  // ---------- MODULE 2: PERSONALIZED LEARNING PLAN ----------
  async function renderLearningPlan() {
    setHeader('Module 2 / Personalized Learning Plan');
    const data = await PP.api('../php/api/learning.php?action=plan');
    const plan = data.plan || [];

    if (!plan.length) {
      viewport.innerHTML = `
        <div class="pp-surface pp-empty">
          <i class="bi bi-journal"></i>
          <p class="mb-3">Select your career and subjects first to generate a personalized learning plan.</p>
          <button class="btn btn-primary" id="goSelectPlan">Choose Career &amp; Subjects</button>
        </div>
      `;
      document.getElementById('goSelectPlan').onclick = () => navigate('career');
      return;
    }

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Personalized Learning Plan</h1>
        <p class="pp-meta mb-0">Ordered by skill-gap priority so you tackle weak areas first. Check off lessons as you finish them.</p>
      </div>

      <div class="d-flex flex-column gap-4">
        ${plan.map((item) => `
          <div class="pp-surface">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div>
                <h2 class="h5 fw-bold mb-0">${PP.esc(item.subject.name)}</h2>
                <div class="pp-meta">
                  ${PP.stateLabel(item.proficiency)}
                  ${item.score_percent !== null ? `<span class="mx-2">·</span>Last score ${item.score_percent}%` : ''}
                  <span class="mx-2">·</span>${item.completed_lessons}/${item.total_lessons} lessons completed
                </div>
              </div>
              <div class="fw-bold pp-mono">${item.progress_percent}%</div>
            </div>
            <div class="pp-progress mb-3">
              <div class="pp-progress-bar ${item.proficiency === 'strong' ? 'is-strong' : item.proficiency === 'moderate' ? 'is-moderate' : 'is-weak'}" style="width: ${item.progress_percent}%;"></div>
            </div>

            ${item.topics.map((t) => `
              <div class="mt-3">
                <div class="fw-semibold small text-dark mb-1">${PP.esc(t.title)} <span class="pp-meta fw-normal">· ${PP.esc(t.difficulty)}</span></div>
                ${t.lessons.map((l) => {
                  const safeLink = PP.safeUrl(l.resource_url);
                  return `
                    <div class="pp-lesson-row">
                      <div class="form-check">
                        <input class="form-check-input lesson-toggle" type="checkbox" id="les_${l.id}" data-lesson="${l.id}" ${l.completed ? 'checked' : ''} />
                        <label class="form-check-label" for="les_${l.id}">
                          <span class="fw-medium ${l.completed ? 'text-decoration-line-through text-muted' : ''}">${PP.esc(l.title)}</span>
                          <div class="pp-meta">${PP.esc(l.content_type.toUpperCase())} · ${l.duration_minutes} min</div>
                          <div class="small text-secondary mt-1">${PP.esc(l.content_body || '')}</div>
                        </label>
                      </div>
                      ${safeLink ? `<a href="${PP.esc(safeLink)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline-secondary btn-sm shrink-0">Open Resource</a>` : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            `).join('')}
          </div>
        `).join('')}
      </div>
    `;

    viewport.querySelectorAll('.lesson-toggle').forEach((chk) => {
      chk.addEventListener('change', async () => {
        try {
          await PP.api('../php/api/learning.php?action=toggle_lesson', {
            method: 'POST',
            body: { lesson_id: Number(chk.dataset.lesson), completed: chk.checked },
          });
          PP.toast(chk.checked ? 'Lesson marked completed.' : 'Lesson marked incomplete.', 'success');
          renderLearningPlan();
        } catch (err) {
          PP.toast(err.message, 'error');
        }
      });
    });
  }

  // ---------- MODULE 2: QUIZZES & PRACTICE ----------
  async function renderQuizzes() {
    setHeader('Module 2 / Quizzes & Practice');
    await loadCatalog();
    const hist = await PP.api('../php/api/practice.php?action=quiz_history');

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Quizzes &amp; Practice Questions</h1>
        <p class="pp-meta mb-0">Practice topic-wise or mixed placement questions with instant explanations.</p>
      </div>

      <div class="pp-surface mb-4">
        <div class="row g-3 align-items-end">
          <div class="col-md-6">
            <label class="form-label">Select subject</label>
            <select id="quizSubjectSelect" class="form-select">
              <option value="0">Mixed Practice (All Subjects)</option>
              ${state.allSubjects.map((s) => `<option value="${s.id}">${PP.esc(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="col-md-6 d-flex justify-content-md-end">
            <button type="button" class="btn btn-primary" id="startQuizBtn">Start Practice Quiz</button>
          </div>
        </div>
      </div>

      <div id="quizWorkspace"></div>

      <div class="pp-surface-flush">
        <div class="p-3 border-bottom"><h2 class="h6 fw-bold mb-0">Recent Quiz History</h2></div>
        ${(hist.attempts || []).length ? `
          <div class="table-responsive">
            <table class="table pp-table">
              <thead><tr><th>Subject</th><th class="text-end">Correct</th><th class="text-end">Score</th><th>Date</th></tr></thead>
              <tbody>
                ${hist.attempts.map((a) => `
                  <tr>
                    <td>${PP.esc(a.subject_name)}</td>
                    <td class="text-end pp-mono">${a.correct_answers}/${a.total_questions}</td>
                    <td class="text-end pp-mono fw-semibold">${a.score_percent}%</td>
                    <td class="pp-meta">${PP.formatDate(a.attempted_at)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="pp-empty py-4">No quizzes attempted yet.</div>`}
      </div>
    `;

    document.getElementById('startQuizBtn').onclick = async () => {
      const sid = Number(document.getElementById('quizSubjectSelect').value);
      const qData = await PP.api(`../php/api/practice.php?action=quiz_questions&subject_id=${sid}`);
      const qs = qData.questions || [];
      if (!qs.length) {
        PP.toast('No questions found for this subject yet.', 'error');
        return;
      }
      const ws = document.getElementById('quizWorkspace');
      ws.innerHTML = `
        <form id="activeQuizForm" class="d-flex flex-column gap-3 mb-4">
          ${qs.map((q, i) => `
            <div class="pp-surface">
              <div class="pp-meta mb-1">${PP.esc(q.subject_name)} · Question ${i + 1} · ${PP.esc(q.difficulty)}</div>
              <div class="fw-semibold mb-3">${PP.esc(q.question_text)}</div>
              ${['a', 'b', 'c', 'd'].map((o) => `
                <label class="pp-option-label">
                  <input type="radio" class="form-check-input m-0" name="qz_${q.id}" value="${o}" required />
                  <span>${PP.esc(q[`option_${o}`])}</span>
                </label>
              `).join('')}
            </div>
          `).join('')}
          <div class="d-flex justify-content-end"><button type="submit" class="btn btn-primary">Submit Quiz</button></div>
        </form>
      `;

      document.getElementById('activeQuizForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const answers = {};
        qs.forEach((q) => {
          const picked = e.target.querySelector(`input[name="qz_${q.id}"]:checked`);
          if (picked) answers[q.id] = picked.value;
        });
        const res = await PP.api('../php/api/practice.php?action=submit_quiz', {
          method: 'POST',
          body: { subject_id: sid, answers },
        });
        PP.toast(`Quiz completed: ${res.score_percent}% (${res.correct}/${res.total}).`, 'success');
        ws.innerHTML = `
          <div class="pp-surface mb-4">
            <h2 class="h5 fw-bold mb-1">Result: ${res.score_percent}% (${res.correct}/${res.total} correct)</h2>
            <p class="pp-meta mb-3">Review explanations below to reinforce weak concepts.</p>
            ${res.review.map((r, i) => `
              <div class="py-2 border-top small">
                <div class="fw-semibold ${r.is_correct ? 'text-success' : 'text-danger'}">
                  Question ${i + 1}: ${r.is_correct ? 'Correct' : `Incorrect (Your answer: ${r.selected.toUpperCase()} · Correct: ${r.correct_option.toUpperCase()})`}
                </div>
                <div class="text-secondary mt-1">${PP.esc(r.explanation || '')}</div>
              </div>
            `).join('')}
          </div>
        `;
      });
    };
  }

  // ---------- MODULE 2: ASSIGNMENTS ----------
  async function renderAssignments() {
    setHeader('Module 2 / Assignments');
    const data = await PP.api('../php/api/practice.php?action=assignments');
    const rows = data.assignments || [];

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Practice Assignments</h1>
        <p class="pp-meta mb-0">Submit your written solution summary and optional repository or document link.</p>
      </div>
      <div class="d-flex flex-column gap-3">
        ${rows.map((a) => `
          <div class="pp-surface">
            <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
              <div>
                <h2 class="h6 fw-bold mb-1">${PP.esc(a.title)}</h2>
                <div class="pp-meta">${PP.esc(a.subject_name)} · Due ${PP.formatDate(a.due_date)} · Max ${a.max_marks} marks</div>
              </div>
              <div>${a.submission_status ? PP.stateLabel(a.submission_status) : '<span class="pp-meta">Not submitted</span>'}</div>
            </div>
            <p class="small text-secondary mb-3">${PP.esc(a.description)}</p>
            ${a.submission_status === 'graded' ? `
              <div class="p-3 rounded mb-3 small" style="background: var(--pp-canvas); border: 1px solid var(--pp-border);">
                <div class="fw-semibold mb-1">Marks Awarded: ${a.marks_obtained}/${a.max_marks}</div>
                <div class="text-secondary">${PP.esc(a.feedback || '')}</div>
              </div>
            ` : ''}
            <form class="assignment-form" data-id="${a.id}">
              <div class="mb-2">
                <textarea class="form-control" rows="2" name="submission_text" placeholder="Summarize your solution, approach, and key learnings..." required>${PP.esc(a.submission_text || '')}</textarea>
              </div>
              <div class="row g-2 align-items-center">
                <div class="col-md-8">
                  <input type="url" class="form-control" name="resource_link" placeholder="Optional GitHub / Drive URL (https://...)" value="${PP.esc(a.resource_link || '')}" />
                </div>
                <div class="col-md-4 text-md-end">
                  <button type="submit" class="btn btn-primary btn-sm w-100 w-md-auto">${a.submission_id ? 'Update Submission' : 'Submit Assignment'}</button>
                </div>
              </div>
            </form>
          </div>
        `).join('')}
      </div>
    `;

    viewport.querySelectorAll('.assignment-form').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await PP.api('../php/api/practice.php?action=submit_assignment', {
            method: 'POST',
            body: {
              assignment_id: Number(form.dataset.id),
              submission_text: form.submission_text.value.trim(),
              resource_link: form.resource_link.value.trim(),
            },
          });
          PP.toast('Assignment submitted.', 'success');
          renderAssignments();
        } catch (err) {
          PP.toast(err.message, 'error');
        }
      });
    });
  }

  // ---------- MODULE 2: STUDY MATERIALS & UPLOADS ----------
  async function renderMaterials() {
    setHeader('Module 2 / Study Materials & Uploads');
    await loadCatalog();
    const data = await PP.api('../php/api/materials.php?action=list');
    const materials = data.materials || [];

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Study Materials Library</h1>
        <p class="pp-meta mb-0">Browse approved PDFs, notes, and videos. Student uploads become visible to everyone after admin approval.</p>
      </div>

      <form class="pp-surface mb-4" id="uploadMaterialForm">
        <h2 class="h6 fw-bold mb-3">Upload Study Material</h2>
        <div class="row g-3">
          <div class="col-md-6">
            <label class="form-label">Title</label>
            <input type="text" class="form-control" name="title" placeholder="e.g., DBMS Normalization Quick Notes" required />
          </div>
          <div class="col-md-3">
            <label class="form-label">Subject</label>
            <select class="form-select" name="subject_id" required>
              ${state.allSubjects.map((s) => `<option value="${s.id}">${PP.esc(s.name)}</option>`).join('')}
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label">Material type</label>
            <select class="form-select" name="material_type">
              <option value="pdf">PDF Notes</option>
              <option value="notes">Written Notes</option>
              <option value="slides">Slides</option>
              <option value="video">Video Resource</option>
            </select>
          </div>
          <div class="col-md-6">
            <label class="form-label">Attach file (PDF, DOC, PPT, TXT — max 10 MB)</label>
            <input type="file" class="form-control" name="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md" />
          </div>
          <div class="col-md-6">
            <label class="form-label">Or resource link (https://...)</label>
            <input type="url" class="form-control" name="external_url" placeholder="https://..." />
          </div>
          <div class="col-12">
            <label class="form-label">Description</label>
            <input type="text" class="form-control" name="description" placeholder="Brief summary of what this resource covers" />
          </div>
          <div class="col-12 d-flex justify-content-between align-items-center flex-wrap gap-2">
            <span class="pp-meta">Your upload will be reviewed by an administrator before it is shared with other students.</span>
            <button type="submit" class="btn btn-primary">Submit Material for Approval</button>
          </div>
        </div>
      </form>

      <div class="pp-surface-flush">
        <div class="p-3 border-bottom d-flex justify-content-between align-items-center">
          <h2 class="h6 fw-bold mb-0">Available &amp; My Uploaded Materials</h2>
          <span class="pp-meta pp-mono">${materials.length} items</span>
        </div>
        <div class="table-responsive">
          <table class="table pp-table">
            <thead><tr><th>Title</th><th>Subject</th><th>Type</th><th>Uploaded By</th><th>Status</th><th class="text-end">Access</th></tr></thead>
            <tbody>
              ${materials.length ? materials.map((m) => {
                const safeExt = PP.safeUrl(m.external_url);
                return `
                  <tr>
                    <td>
                      <div class="fw-medium">${PP.esc(m.title)}</div>
                      <div class="pp-meta">${PP.esc(m.description || '')}</div>
                    </td>
                    <td>${PP.esc(m.subject_name)}</td>
                    <td class="text-uppercase pp-meta">${PP.esc(m.material_type)}</td>
                    <td>${PP.esc(m.uploader_name)}</td>
                    <td>${PP.stateLabel(m.status)}</td>
                    <td class="text-end text-nowrap">
                      ${m.has_file ? `<a class="btn btn-outline-secondary btn-sm me-1" href="../php/api/materials.php?action=download&id=${m.id}">Download</a>` : ''}
                      ${safeExt ? `<a class="btn btn-outline-secondary btn-sm" href="${PP.esc(safeExt)}" target="_blank" rel="noopener noreferrer">Open</a>` : ''}
                    </td>
                  </tr>
                `;
              }).join('') : `<tr><td colspan="6" class="text-center py-4 pp-meta">No materials available yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>
    `;

    document.getElementById('uploadMaterialForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await PP.api('../php/api/materials.php?action=upload', { method: 'POST', body: fd });
        PP.toast('Material uploaded and submitted for admin approval.', 'success');
        renderMaterials();
      } catch (err) {
        PP.toast(err.message, 'error');
      }
    });
  }

  // ---------- MODULE 3: TECHNICAL, APTITUDE & MOCK TESTS ----------
  async function renderTests() {
    setHeader('Module 3 / Mock Tests');
    const data = await PP.api('../php/api/placement.php?action=tests');
    const tests = data.tests || [];
    const attempts = data.attempts || [];

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Technical, Aptitude &amp; Mock Tests</h1>
        <p class="pp-meta mb-0">Timed placement simulations mirroring campus recruitment rounds.</p>
      </div>

      <div class="row g-3 mb-4">
        ${tests.map((t) => `
          <div class="col-md-4">
            <div class="pp-surface h-100 d-flex flex-column">
              <div class="pp-meta mb-1">${PP.esc(t.test_type.toUpperCase())} · ${t.duration_minutes} min · ${t.total_questions} questions</div>
              <h2 class="h6 fw-bold mb-2">${PP.esc(t.title)}</h2>
              <p class="small text-secondary flex-grow-1">${PP.esc(t.description || '')}</p>
              <div class="d-flex justify-content-between align-items-center mt-2">
                <span class="pp-meta">Pass mark: ${t.passing_percent}%</span>
                <button class="btn btn-primary btn-sm start-test-btn" data-test="${t.id}">Start Test</button>
              </div>
            </div>
          </div>
        `).join('')}
      </div>

      <div id="activeTestZone"></div>

      <div class="pp-surface-flush">
        <div class="p-3 border-bottom"><h2 class="h6 fw-bold mb-0">Test Attempt History</h2></div>
        ${attempts.length ? `
          <div class="table-responsive">
            <table class="table pp-table">
              <thead><tr><th>Test</th><th>Type</th><th class="text-end">Score</th><th class="text-end">Time</th><th>Result</th><th>Date</th></tr></thead>
              <tbody>
                ${attempts.map((a) => `
                  <tr>
                    <td class="fw-medium">${PP.esc(a.test_title)}</td>
                    <td class="pp-meta">${PP.esc(a.test_type)}</td>
                    <td class="text-end pp-mono fw-semibold">${a.score_percent}% (${a.correct_answers}/${a.total_questions})</td>
                    <td class="text-end pp-mono">${Math.floor(a.time_taken_seconds / 60)}m ${a.time_taken_seconds % 60}s</td>
                    <td>${PP.stateLabel(a.passed ? 'passed' : 'failed')}</td>
                    <td class="pp-meta">${PP.formatDate(a.taken_at)}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : `<div class="pp-empty py-4">No mock tests attempted yet.</div>`}
      </div>
    `;

    viewport.querySelectorAll('.start-test-btn').forEach((btn) => {
      btn.onclick = async () => {
        clearTimer();
        const tData = await PP.api(`../php/api/placement.php?action=start_test&test_id=${btn.dataset.test}`);
        const test = tData.test;
        const qs = tData.questions || [];
        const zone = document.getElementById('activeTestZone');
        const startedAt = Date.now();
        let remaining = test.duration_minutes * 60;

        zone.innerHTML = `
          <div class="pp-surface mb-4">
            <div class="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
              <div>
                <h2 class="h5 fw-bold mb-0">${PP.esc(test.title)}</h2>
                <div class="pp-meta">${qs.length} questions · Pass mark ${test.passing_percent}%</div>
              </div>
              <div class="fw-bold pp-mono fs-5" id="testTimerDisplay">${test.duration_minutes}:00</div>
            </div>
            <form id="activeTestForm" class="d-flex flex-column gap-3">
              ${qs.map((q, idx) => `
                <div class="pb-3 border-bottom">
                  <div class="pp-meta mb-1">${PP.esc(q.subject_name)} · Question ${idx + 1}</div>
                  <div class="fw-semibold mb-2">${PP.esc(q.question_text)}</div>
                  ${['a', 'b', 'c', 'd'].map((o) => `
                    <label class="pp-option-label">
                      <input type="radio" class="form-check-input m-0" name="ts_${q.id}" value="${o}" />
                      <span>${PP.esc(q[`option_${o}`])}</span>
                    </label>
                  `).join('')}
                </div>
              `).join('')}
              <div class="d-flex justify-content-end"><button type="submit" class="btn btn-primary">Submit Test</button></div>
            </form>
          </div>
        `;

        const submitCurrent = async () => {
          clearTimer();
          const form = document.getElementById('activeTestForm');
          if (!form) return;
          const answers = {};
          qs.forEach((q) => {
            const c = form.querySelector(`input[name="ts_${q.id}"]:checked`);
            answers[q.id] = c ? c.value : '';
          });
          const elapsed = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
          try {
            const res = await PP.api('../php/api/placement.php?action=submit_test', {
              method: 'POST',
              body: { test_id: test.id, answers, time_taken_seconds: elapsed },
            });
            PP.toast(`Scored ${res.score_percent}% — ${res.passed ? 'Passed!' : 'Keep practicing.'}`, res.passed ? 'success' : 'error');
            renderTests();
          } catch (err) {
            PP.toast(err.message, 'error');
          }
        };

        document.getElementById('activeTestForm').addEventListener('submit', (e) => {
          e.preventDefault();
          submitCurrent();
        });

        state.testTimer = setInterval(() => {
          remaining--;
          const disp = document.getElementById('testTimerDisplay');
          if (disp) {
            const m = String(Math.floor(Math.max(0, remaining) / 60)).padStart(2, '0');
            const s = String(Math.max(0, remaining) % 60).padStart(2, '0');
            disp.textContent = `${m}:${s}`;
          }
          if (remaining <= 0) submitCurrent();
        }, 1000);
        zone.scrollIntoView({ behavior: 'smooth' });
      };
    });
  }

  // ---------- MODULE 3: MOCK INTERVIEWS & FEEDBACK ----------
  async function renderInterviews() {
    setHeader('Module 3 / Mock Interviews & Feedback');
    const data = await PP.api('../php/api/placement.php?action=interviews');
    const rows = data.interviews || [];

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Mock Interviews &amp; Feedback</h1>
        <p class="pp-meta mb-0">Book practice interviews with placement mentors and review detailed evaluation feedback.</p>
      </div>

      <form class="pp-surface mb-4" id="scheduleInterviewForm">
        <h2 class="h6 fw-bold mb-3">Schedule a Mock Interview</h2>
        <div class="row g-3">
          <div class="col-md-3">
            <label class="form-label">Interview round</label>
            <select name="interview_type" class="form-select">
              <option value="technical">Technical</option>
              <option value="hr">HR Round</option>
              <option value="behavioral">Behavioral</option>
              <option value="system_design">System Design</option>
            </select>
          </div>
          <div class="col-md-3">
            <label class="form-label">Preferred date</label>
            <input type="date" name="preferred_date" class="form-control" required value="2027-01-12" />
          </div>
          <div class="col-md-3">
            <label class="form-label">Preferred time</label>
            <select name="preferred_time" class="form-select">
              <option>10:00 AM</option>
              <option selected>11:30 AM</option>
              <option>02:30 PM</option>
              <option>04:00 PM</option>
            </select>
          </div>
          <div class="col-md-3 d-flex align-items-end">
            <button type="submit" class="btn btn-primary w-100">Request Slot</button>
          </div>
          <div class="col-12">
            <input type="text" name="student_notes" class="form-control" placeholder="Topics or projects you want to focus on (optional)" />
          </div>
        </div>
      </form>

      <div class="d-flex flex-column gap-3">
        ${rows.length ? rows.map((i) => `
          <div class="pp-surface">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div>
                <h2 class="h6 fw-bold mb-0 text-capitalize">${PP.esc(i.interview_type.replace('_', ' '))} Interview</h2>
                <div class="pp-meta">${PP.formatDate(i.preferred_date)} · ${PP.esc(i.preferred_time)} · ${PP.esc(i.career_name)}</div>
              </div>
              <div>${PP.stateLabel(i.status)}</div>
            </div>
            ${i.status === 'completed' ? `
              <div class="row g-3 mt-1 pt-2 border-top small">
                <div class="col-md-3">Technical: <strong class="pp-mono">${i.technical_score}%</strong></div>
                <div class="col-md-3">Communication: <strong class="pp-mono">${i.communication_score}%</strong></div>
                <div class="col-md-3">Problem Solving: <strong class="pp-mono">${i.problem_solving_score}%</strong></div>
                <div class="col-md-3">Overall: <strong class="pp-mono">${i.overall_score}%</strong></div>
                <div class="col-12"><span class="fw-semibold">Feedback:</span> ${PP.esc(i.interviewer_feedback || '—')}</div>
                <div class="col-md-6"><span class="fw-semibold text-success">Strengths:</span> ${PP.esc(i.strengths || '—')}</div>
                <div class="col-md-6"><span class="fw-semibold text-warning">Improvements:</span> ${PP.esc(i.improvements || '—')}</div>
              </div>
            ` : `<div class="pp-meta mt-1">Focus notes: ${PP.esc(i.student_notes || 'General interview preparation')}</div>`}
          </div>
        `).join('') : `<div class="pp-surface pp-empty">No mock interviews scheduled yet.</div>`}
      </div>
    `;

    document.getElementById('scheduleInterviewForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await PP.api('../php/api/placement.php?action=schedule_interview', {
          method: 'POST',
          body: {
            interview_type: e.target.interview_type.value,
            preferred_date: e.target.preferred_date.value,
            preferred_time: e.target.preferred_time.value,
            student_notes: e.target.student_notes.value.trim(),
          },
        });
        PP.toast('Mock interview requested.', 'success');
        renderInterviews();
      } catch (err) {
        PP.toast(err.message, 'error');
      }
    });
  }

  // ---------- MODULE 3: PERFORMANCE & READINESS REPORTS ----------
  async function renderReports() {
    setHeader(
      'Module 3 / Placement Readiness Report',
      `<button class="btn btn-outline-secondary btn-sm" onclick="window.print()"><i class="bi bi-printer me-1"></i>Print Report</button>`
    );
    const a = await PP.api('../php/api/placement.php?action=analytics');

    viewport.innerHTML = `
      <div class="mb-4">
        <h1 class="h3 fw-bold mb-1">Placement Readiness Report</h1>
        <div class="pp-meta">${PP.esc(state.user.full_name)} · ${PP.esc(state.profile.career_name || 'No career selected')} · Overall Status: <strong class="text-dark">${PP.esc(a.readiness_status)}</strong></div>
      </div>

      <div class="pp-kpi-grid mb-4">
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Overall Readiness</div>
          <div class="pp-kpi-value">${a.readiness_score}%</div>
          <div class="pp-kpi-sub">${PP.esc(a.readiness_status)}</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Quiz Average (15%)</div>
          <div class="pp-kpi-value">${a.quiz_average}%</div>
          <div class="pp-kpi-sub">${a.counts.quizzes} attempts</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Mock Test Average (25%)</div>
          <div class="pp-kpi-value">${a.test_average}%</div>
          <div class="pp-kpi-sub">${a.counts.tests} attempts</div>
        </div>
        <div class="pp-kpi-cell">
          <div class="pp-kpi-label">Interview Score (15%)</div>
          <div class="pp-kpi-value">${a.interview_average}%</div>
          <div class="pp-kpi-sub">${a.counts.interviews_completed} completed</div>
        </div>
      </div>

      <div class="row g-4">
        <div class="col-lg-6">
          <div class="pp-surface h-100">
            <h2 class="h6 fw-bold mb-3">Readiness Dimension Breakdown</h2>
            <div style="height: 290px;"><canvas id="readinessChart"></canvas></div>
          </div>
        </div>
        <div class="col-lg-6">
          <div class="pp-surface h-100">
            <h2 class="h6 fw-bold mb-3">Weighting Formula</h2>
            <div class="table-responsive">
              <table class="table pp-table">
                <thead><tr><th>Component</th><th class="text-end">Weight</th><th class="text-end">Your Score</th></tr></thead>
                <tbody>
                  <tr><td>Skill Assessment Peak</td><td class="text-end pp-mono">25%</td><td class="text-end pp-mono">${a.assessment_score}%</td></tr>
                  <tr><td>Learning Plan Completion</td><td class="text-end pp-mono">20%</td><td class="text-end pp-mono">${a.learning_progress}%</td></tr>
                  <tr><td>Practice Quiz Average</td><td class="text-end pp-mono">15%</td><td class="text-end pp-mono">${a.quiz_average}%</td></tr>
                  <tr><td>Placement Mock Tests</td><td class="text-end pp-mono">25%</td><td class="text-end pp-mono">${a.test_average}%</td></tr>
                  <tr><td>Mock Interview Feedback</td><td class="text-end pp-mono">15%</td><td class="text-end pp-mono">${a.interview_average}%</td></tr>
                  <tr class="fw-bold"><td>Composite Readiness</td><td class="text-end pp-mono">100%</td><td class="text-end pp-mono">${a.readiness_score}%</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    `;

    if (window.Chart) {
      const p = PP.chartPalette();
      const ctx = document.getElementById('readinessChart').getContext('2d');
      state.chart = new Chart(ctx, {
        type: 'radar',
        data: {
          labels: ['Assessment', 'Learning Plan', 'Quizzes', 'Mock Tests', 'Interviews'],
          datasets: [{
            label: 'Your Readiness %',
            data: [a.assessment_score, a.learning_progress, a.quiz_average, a.test_average, a.interview_average],
            backgroundColor: p.accentFill,
            borderColor: p.accent,
            borderWidth: 2,
            pointBackgroundColor: p.accent,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            r: {
              beginAtZero: true,
              max: 100,
              ticks: { stepSize: 25, color: p.tick, backdropColor: 'transparent' },
              grid: { color: p.angleLine },
              angleLines: { color: p.angleLine },
              pointLabels: { color: p.legend },
            },
          },
          plugins: { legend: { display: false } },
        },
      });
    }
  }

  function applyChartTheme() {
    if (!state.chart) return;
    const p = PP.chartPalette();
    const chart = state.chart;
    if (chart.config.type === 'radar') {
      chart.data.datasets[0].backgroundColor = p.accentFill;
      chart.data.datasets[0].borderColor = p.accent;
      chart.data.datasets[0].pointBackgroundColor = p.accent;
      const r = chart.options.scales.r;
      r.ticks.color = p.tick;
      r.grid.color = p.angleLine;
      r.angleLines.color = p.angleLine;
      r.pointLabels.color = p.legend;
    } else if (chart.options.indexAxis === 'y') {
      chart.data.datasets[0].backgroundColor = p.accent;
      if (chart.data.datasets[1]) chart.data.datasets[1].backgroundColor = p.mutedStrong;
      chart.options.scales.x.ticks.color = p.tick;
      chart.options.scales.x.grid.color = p.grid;
      chart.options.scales.y.ticks.color = p.tick;
      chart.options.plugins.legend.labels.color = p.legend;
    } else {
      chart.data.datasets[0].backgroundColor = p.accent;
      if (chart.data.datasets[1]) chart.data.datasets[1].backgroundColor = p.muted;
      chart.options.scales.y.ticks.color = p.tick;
      chart.options.scales.y.grid.color = p.grid;
      chart.options.scales.x.ticks.color = p.tick;
      chart.options.plugins.legend.labels.color = p.legend;
    }
    chart.update();
  }

  // ---------- Wire Navigation ----------
  navButtons.forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.view));
  });
  document.getElementById('logoutBtn').addEventListener('click', () => PP.logout());
  document.addEventListener('pp-theme-change', applyChartTheme);
  PP.wireMobileSidebar();

  navigate('dashboard');
})();
