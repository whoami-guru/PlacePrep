/**
 * PlacePrep - Entry Login / Registration / First-Run Admin Setup Logic
 */

(async function () {
  const modeButtons = document.querySelectorAll('.pp-segmented button[data-mode]');
  const sLoginForm = document.getElementById('studentLoginForm');
  const sRegForm = document.getElementById('studentRegisterForm');
  const adminForm = document.getElementById('adminLoginForm');
  const alertBox = document.getElementById('authAlert');
  const heading = document.getElementById('authHeading');
  const subheading = document.getElementById('authSubheading');

  let adminConfigured = true;

  function showError(msg) {
    alertBox.textContent = msg;
    alertBox.classList.remove('d-none');
  }

  function clearError() {
    alertBox.classList.add('d-none');
    alertBox.textContent = '';
  }

  function setMode(mode) {
    clearError();
    modeButtons.forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    sLoginForm.classList.toggle('d-none', mode !== 'student-login');
    sRegForm.classList.toggle('d-none', mode !== 'student-register');
    adminForm.classList.toggle('d-none', mode !== 'admin-login');

    if (mode === 'student-login') {
      heading.textContent = 'Welcome back';
      subheading.textContent = 'Sign in to continue to your placement dashboard.';
    } else if (mode === 'student-register') {
      heading.textContent = 'Student registration';
      subheading.textContent = 'Create your profile to choose a career path and take the skill assessment.';
    } else {
      heading.textContent = adminConfigured ? 'Administrator sign in' : 'Set up administrator account';
      subheading.textContent = adminConfigured
        ? 'Manage students, careers, question bank, and study material approvals.'
        : 'Create the first administrator password for PlacePrep.';
    }
  }

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setMode(btn.dataset.mode));
  });

  // Check if user is already signed in -> redirect straight to respective dashboard
  try {
    const me = await PP.api('../php/api/auth.php?action=me');
    if (me && me.user) {
      window.location.href = me.user.role === 'admin' ? 'admin.html' : 'student.html';
      return;
    }
  } catch {
    // Not signed in yet
  }

  // Check whether admin account has been configured
  try {
    const status = await PP.api('../php/api/auth.php?action=admin_status');
    adminConfigured = Boolean(status.configured);
    document.getElementById('aEmail').value = status.admin_email || 'admin@placeprep.edu';
    if (!adminConfigured) {
      document.getElementById('adminFirstRunBox').classList.remove('d-none');
      document.getElementById('adminNameWrap').classList.remove('d-none');
      document.getElementById('aPasswordLabel').textContent = 'Create admin password (min 8 characters)';
      document.getElementById('adminSubmitBtn').textContent = 'Create Admin Account & Enter Console';
    }
  } catch {
    // Ignore status probe error
  }

  // Student Sign In
  sLoginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();
    try {
      const data = await PP.api('../php/api/auth.php?action=login', {
        method: 'POST',
        body: {
          email: document.getElementById('sLoginEmail').value.trim(),
          password: document.getElementById('sLoginPassword').value,
          role: 'student',
        },
      });
      window.location.href = data.user.role === 'admin' ? 'admin.html' : 'student.html';
    } catch (err) {
      showError(err.message);
    }
  });

  // Student Register
  sRegForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();
    try {
      await PP.api('../php/api/auth.php?action=register', {
        method: 'POST',
        body: {
          full_name: document.getElementById('regName').value.trim(),
          email: document.getElementById('regEmail').value.trim(),
          roll_number: document.getElementById('regRoll').value.trim(),
          department: document.getElementById('regDept').value.trim(),
          semester: document.getElementById('regSemester').value,
          password: document.getElementById('regPassword').value,
        },
      });
      window.location.href = 'student.html';
    } catch (err) {
      showError(err.message);
    }
  });

  // Admin Login or First-Run Setup
  adminForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();
    try {
      if (!adminConfigured) {
        await PP.api('../php/api/auth.php?action=setup_admin', {
          method: 'POST',
          body: {
            full_name: document.getElementById('aFullName').value.trim(),
            email: document.getElementById('aEmail').value.trim(),
            password: document.getElementById('aPassword').value,
          },
        });
      } else {
        await PP.api('../php/api/auth.php?action=login', {
          method: 'POST',
          body: {
            email: document.getElementById('aEmail').value.trim(),
            password: document.getElementById('aPassword').value,
            role: 'admin',
          },
        });
      }
      window.location.href = 'admin.html';
    } catch (err) {
      showError(err.message);
    }
  });
})();
