/**
 * PlacePrep - Shared Frontend Utilities (Vanilla JavaScript)
 * Provides safe HTML escaping, API fetch wrapper, URL checks, toasts & formatting.
 */

const PP = {
  esc(value) {
    const div = document.createElement('div');
    div.textContent = value === null || value === undefined ? '' : String(value);
    return div.innerHTML;
  },

  safeUrl(raw) {
    const val = String(raw || '').trim();
    if (!val) return '';
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.toString() : '';
    } catch {
      return '';
    }
  },

  async api(url, options = {}) {
    const headers = {
      'X-Requested-With': 'PlacePrepFetch',
      ...(options.headers || {}),
    };
    const isFormData = options.body instanceof FormData;
    if (!isFormData && options.body && typeof options.body !== 'string') {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }

    const res = await fetch(url, {
      credentials: 'same-origin',
      ...options,
      headers,
    });

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : null;

    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  },

  toast(message, kind = 'default') {
    let wrap = document.getElementById('ppToastWrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'ppToastWrap';
      wrap.className = 'pp-toast-wrap';
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = `pp-toast ${kind}`;
    el.textContent = message;
    wrap.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3400);
  },

  formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  },

  formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (!n) return '';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  },

  stateLabel(state) {
    const key = String(state || '').toLowerCase();
    const map = {
      strong: ['pp-state-strong', 'Strong'],
      moderate: ['pp-state-moderate', 'Moderate'],
      weak: ['pp-state-weak', 'Needs Work'],
      pending: ['pp-state-pending', 'Pending Approval'],
      approved: ['pp-state-approved', 'Approved'],
      rejected: ['pp-state-rejected', 'Rejected'],
      scheduled: ['pp-state-scheduled', 'Scheduled'],
      completed: ['pp-state-completed', 'Completed'],
      submitted: ['pp-state-submitted', 'Submitted'],
      graded: ['pp-state-approved', 'Graded'],
      active: ['pp-state-active', 'Active'],
      inactive: ['pp-state-inactive', 'Inactive'],
    };
    const [cls, label] = map[key] || ['pp-meta', state || '—'];
    return `<span class="${cls}">${this.esc(label)}</span>`;
  },

  async logout() {
    try {
      await this.api('../php/api/auth.php?action=logout', { method: 'POST' });
    } catch { /* ignore */ }
    window.location.href = 'index.html';
  },

  destroyChart(ref) {
    if (ref && typeof ref.destroy === 'function') {
      ref.destroy();
    }
    return null;
  },

  wireMobileSidebar() {
    const toggle = document.getElementById('ppSidebarToggle');
    const sidebar = document.getElementById('ppSidebar');
    if (toggle && sidebar) {
      toggle.addEventListener('click', () => sidebar.classList.toggle('open'));
    }
  },
};

window.PP = PP;
