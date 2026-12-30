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

  // Registration controls
  const regEmail = document.getElementById('regEmail');
  const regName = document.getElementById('regName');
  const sendOtpBtn = document.getElementById('sendOtpBtn');
  const otpVerifyBox = document.getElementById('otpVerifyBox');
  const regOtpCode = document.getElementById('regOtpCode');
  const verifyOtpBtn = document.getElementById('verifyOtpBtn');
  const otpHint = document.getElementById('otpHint');
  const emailVerifiedRow = document.getElementById('emailVerifiedRow');
  const changeEmailBtn = document.getElementById('changeEmailBtn');
  const regPassword = document.getElementById('regPassword');
  const regConfirmPassword = document.getElementById('regConfirmPassword');
  const pwRulesList = document.getElementById('pwRules');
  const pwMatchMsg = document.getElementById('pwMatchMsg');

  let adminConfigured = true;
  let otpTargetEmail = '';
  let verifiedEmail = '';
  let verificationToken = '';
  let cooldownTimer = null;
  let cooldownRemaining = 0;

  function showAlert(msg, kind = 'danger') {
    alertBox.classList.remove('d-none', 'alert-danger', 'alert-success');
    alertBox.classList.add(kind === 'success' ? 'alert-success' : 'alert-danger');
    alertBox.textContent = msg;
  }

  function showError(msg) {
    showAlert(msg, 'danger');
  }

  function showSuccess(msg) {
    showAlert(msg, 'success');
  }

  function clearError() {
    alertBox.classList.add('d-none');
    alertBox.classList.remove('alert-success');
    alertBox.classList.add('alert-danger');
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
      subheading.textContent = 'Verify your email with an OTP and create a strong password to get started.';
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

  // Password show/hide eye icon toggle
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-password');
      const input = document.getElementById(targetId);
      if (!input) return;
      const showing = input.type === 'text';
      input.type = showing ? 'password' : 'text';
      btn.setAttribute('aria-pressed', String(!showing));
      const label = showing ? 'Show password' : 'Hide password';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
      const icon = btn.querySelector('i');
      if (icon) {
        icon.classList.toggle('bi-eye', showing);
        icon.classList.toggle('bi-eye-slash', !showing);
      }
      input.focus({ preventScroll: true });
    });
  });

  // Password rule validation helpers
  function evaluatePasswordRules(pw) {
    return {
      length: pw.length >= 8,
      upper: /[A-Z]/.test(pw),
      lower: /[a-z]/.test(pw),
      number: /[0-9]/.test(pw),
      special: /[^A-Za-z0-9\s]/.test(pw),
      nospace: pw.length > 0 && !/\s/.test(pw),
    };
  }

  function updatePasswordRulesUI() {
    if (!regPassword || !pwRulesList) return false;
    const pw = regPassword.value;
    const results = evaluatePasswordRules(pw);
    const hasInput = pw.length > 0;
    let allValid = true;

    pwRulesList.querySelectorAll('li[data-rule]').forEach((li) => {
      const rule = li.getAttribute('data-rule');
      const ok = Boolean(results[rule]);
      if (!ok) allValid = false;
      li.classList.toggle('is-valid', ok);
      li.classList.toggle('is-invalid', hasInput && !ok);
      const icon = li.querySelector('i');
      if (icon) {
        icon.className = ok
          ? 'bi bi-check-circle-fill'
          : hasInput
            ? 'bi bi-x-circle-fill'
            : 'bi bi-circle';
      }
    });
    return allValid;
  }

  function updatePasswordMatchUI() {
    if (!regPassword || !regConfirmPassword || !pwMatchMsg) return false;
    const pw = regPassword.value;
    const confirm = regConfirmPassword.value;
    if (!confirm) {
      pwMatchMsg.classList.add('d-none');
      pwMatchMsg.classList.remove('is-match', 'is-mismatch');
      pwMatchMsg.textContent = '';
      return false;
    }
    const matched = pw === confirm;
    pwMatchMsg.classList.remove('d-none', 'is-match', 'is-mismatch');
    pwMatchMsg.classList.add(matched ? 'is-match' : 'is-mismatch');
    pwMatchMsg.innerHTML = matched
      ? '<i class="bi bi-check-circle-fill" aria-hidden="true"></i><span>Passwords match</span>'
      : '<i class="bi bi-x-circle-fill" aria-hidden="true"></i><span>Passwords do not match</span>';
    return matched;
  }

  if (regPassword) {
    regPassword.addEventListener('input', () => {
      updatePasswordRulesUI();
      updatePasswordMatchUI();
    });
  }
  if (regConfirmPassword) {
    regConfirmPassword.addEventListener('input', updatePasswordMatchUI);
  }

  // Email OTP state helpers
  function stopCooldown() {
    if (cooldownTimer) {
      clearInterval(cooldownTimer);
      cooldownTimer = null;
    }
    cooldownRemaining = 0;
  }

  function startCooldown(seconds) {
    stopCooldown();
    cooldownRemaining = Math.max(0, Number(seconds) || 60);
    const render = () => {
      if (!sendOtpBtn) return;
      if (cooldownRemaining > 0) {
        sendOtpBtn.disabled = true;
        sendOtpBtn.textContent = `Resend (${cooldownRemaining}s)`;
      } else {
        sendOtpBtn.disabled = false;
        sendOtpBtn.textContent = 'Resend OTP';
        stopCooldown();
      }
    };
    render();
    cooldownTimer = setInterval(() => {
      cooldownRemaining -= 1;
      render();
    }, 1000);
  }

  function resetEmailVerification(clearInput = false) {
    otpTargetEmail = '';
    verifiedEmail = '';
    verificationToken = '';
    stopCooldown();
    if (regEmail) {
      regEmail.readOnly = false;
    }
    if (sendOtpBtn) {
      sendOtpBtn.classList.remove('d-none');
      sendOtpBtn.disabled = false;
      sendOtpBtn.textContent = 'Send OTP';
    }
    if (otpVerifyBox) {
      otpVerifyBox.classList.add('d-none');
    }
    if (emailVerifiedRow) {
      emailVerifiedRow.classList.add('d-none');
    }
    if (clearInput && regOtpCode) {
      regOtpCode.value = '';
    }
  }

  if (regEmail) {
    regEmail.addEventListener('input', () => {
      const current = regEmail.value.trim().toLowerCase();
      if ((verifiedEmail && current !== verifiedEmail) || (otpTargetEmail && current !== otpTargetEmail)) {
        resetEmailVerification(true);
      }
    });
  }

  if (regOtpCode) {
    regOtpCode.addEventListener('input', () => {
      regOtpCode.value = regOtpCode.value.replace(/\D/g, '').slice(0, 6);
    });
    regOtpCode.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        verifyOtpBtn?.click();
      }
    });
  }

  if (sendOtpBtn) {
    sendOtpBtn.addEventListener('click', async () => {
      clearError();
      const email = regEmail.value.trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showError('Please enter a valid email address first.');
        regEmail.focus();
        return;
      }

      const prevText = sendOtpBtn.textContent;
      sendOtpBtn.disabled = true;
      sendOtpBtn.textContent = 'Sending...';
      try {
        const res = await PP.api('../php/api/auth.php?action=send_otp', {
          method: 'POST',
          body: {
            email,
            full_name: regName ? regName.value.trim() : '',
          },
        });
        otpTargetEmail = email;
        verifiedEmail = '';
        verificationToken = '';
        emailVerifiedRow.classList.add('d-none');
        otpVerifyBox.classList.remove('d-none');
        if (otpHint && res.expires_in_seconds) {
          const mins = Math.round(res.expires_in_seconds / 60);
          otpHint.textContent = `Enter the 6-digit code sent to ${email}. Valid for ${mins} minutes.`;
        }
        regOtpCode.value = '';
        regOtpCode.focus();
        startCooldown(res.cooldown_seconds || 60);
        showSuccess(res.message || `Verification OTP sent to ${email}.`);
      } catch (err) {
        sendOtpBtn.disabled = false;
        sendOtpBtn.textContent = prevText === 'Sending...' ? 'Send OTP' : prevText;
        showError(err.message);
      }
    });
  }

  if (verifyOtpBtn) {
    verifyOtpBtn.addEventListener('click', async () => {
      clearError();
      const email = regEmail.value.trim().toLowerCase();
      const otp = regOtpCode.value.trim();
      if (!/^\d{6}$/.test(otp)) {
        showError('Enter the 6-digit numeric OTP sent to your email.');
        regOtpCode.focus();
        return;
      }

      verifyOtpBtn.disabled = true;
      verifyOtpBtn.textContent = 'Verifying...';
      try {
        const res = await PP.api('../php/api/auth.php?action=verify_otp', {
          method: 'POST',
          body: { email, otp },
        });
        verifiedEmail = res.email || email;
        verificationToken = res.verification_token || '';
        stopCooldown();
        regEmail.value = verifiedEmail;
        regEmail.readOnly = true;
        sendOtpBtn.classList.add('d-none');
        otpVerifyBox.classList.add('d-none');
        emailVerifiedRow.classList.remove('d-none');
        showSuccess('Email verified. Finish setting your password to create your account.');
        regPassword?.focus();
      } catch (err) {
        showError(err.message);
      } finally {
        verifyOtpBtn.disabled = false;
        verifyOtpBtn.textContent = 'Verify OTP';
      }
    });
  }

  if (changeEmailBtn) {
    changeEmailBtn.addEventListener('click', () => {
      clearError();
      resetEmailVerification(true);
      regEmail.focus();
    });
  }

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

    const fullName = regName.value.trim();
    const email = regEmail.value.trim().toLowerCase();
    const password = regPassword.value;
    const confirmPassword = regConfirmPassword.value;

    if (!fullName) {
      showError('Please enter your full name.');
      regName.focus();
      return;
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showError('Please enter a valid email address.');
      regEmail.focus();
      return;
    }

    if (!verificationToken || verifiedEmail !== email) {
      showError('Please verify your email address using the OTP before creating your account.');
      (otpVerifyBox.classList.contains('d-none') ? sendOtpBtn : regOtpCode).focus();
      return;
    }

    if (!updatePasswordRulesUI()) {
      showError('Please satisfy all password rules before continuing.');
      regPassword.focus();
      return;
    }

    if (password !== confirmPassword) {
      updatePasswordMatchUI();
      showError('Password and confirm password do not match.');
      regConfirmPassword.focus();
      return;
    }

    const submitBtn = document.getElementById('regSubmitBtn');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Creating account...';
    }

    try {
      await PP.api('../php/api/auth.php?action=register', {
        method: 'POST',
        body: {
          full_name: fullName,
          email,
          roll_number: document.getElementById('regRoll').value.trim(),
          department: document.getElementById('regDept').value.trim(),
          semester: document.getElementById('regSemester').value,
          password,
          confirm_password: confirmPassword,
          verification_token: verificationToken,
        },
      });
      window.location.href = 'student.html';
    } catch (err) {
      showError(err.message);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Student Account';
      }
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
