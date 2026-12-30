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

  closeMobileSidebar() {
    const sidebar = document.getElementById('ppSidebar');
    const backdrop = document.getElementById('ppSidebarBackdrop');
    if (sidebar) sidebar.classList.remove('open');
    if (backdrop) backdrop.classList.remove('show');
    document.body.classList.remove('pp-sidebar-open');
  },

  wireMobileSidebar() {
    const toggle = document.getElementById('ppSidebarToggle');
    const sidebar = document.getElementById('ppSidebar');
    const closeBtn = document.getElementById('ppSidebarClose');
    let backdrop = document.getElementById('ppSidebarBackdrop');
    if (!sidebar) return;

    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'ppSidebarBackdrop';
      backdrop.className = 'pp-sidebar-backdrop';
      backdrop.setAttribute('aria-hidden', 'true');
      sidebar.after(backdrop);
    }

    const openDrawer = () => {
      sidebar.classList.add('open');
      backdrop.classList.add('show');
      document.body.classList.add('pp-sidebar-open');
    };

    if (toggle) {
      toggle.addEventListener('click', () => {
        if (sidebar.classList.contains('open')) {
          this.closeMobileSidebar();
        } else {
          openDrawer();
        }
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', () => this.closeMobileSidebar());
    }
    backdrop.addEventListener('click', () => this.closeMobileSidebar());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sidebar.classList.contains('open')) {
        this.closeMobileSidebar();
      }
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth >= 992 && sidebar.classList.contains('open')) {
        this.closeMobileSidebar();
      }
    });
  },

  THEME_KEY: 'pp-theme',

  getTheme() {
    try {
      return localStorage.getItem(this.THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  },

  setTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-bs-theme', next);
    try {
      localStorage.setItem(this.THEME_KEY, next);
    } catch { /* ignore storage errors */ }
    this.updateThemeButtons(next);
    document.dispatchEvent(new CustomEvent('pp-theme-change', { detail: { theme: next } }));
    return next;
  },

  toggleTheme() {
    return this.setTheme(this.getTheme() === 'dark' ? 'light' : 'dark');
  },

  updateThemeButtons(theme = this.getTheme()) {
    const isDark = theme === 'dark';
    const label = isDark ? 'Switch to light theme' : 'Switch to dark theme';
    document.querySelectorAll('.pp-theme-toggle').forEach((btn) => {
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
      btn.setAttribute('aria-checked', String(isDark));
    });
  },

  chartPalette() {
    const isDark = this.getTheme() === 'dark';
    return {
      isDark,
      accent: isDark ? '#3B82F6' : '#1E40AF',
      accentFill: isDark ? 'rgba(59, 130, 246, 0.22)' : 'rgba(30, 64, 175, 0.14)',
      muted: isDark ? '#334155' : '#E2E6EC',
      mutedStrong: isDark ? '#475569' : '#CBD3DF',
      grid: isDark ? '#1E293B' : '#EEF1F5',
      tick: isDark ? '#94A3B8' : '#64748B',
      legend: isDark ? '#CBD5E1' : '#475569',
      angleLine: isDark ? '#243044' : '#E2E6EC',
    };
  },

  initTheme() {
    const current = this.getTheme();
    document.documentElement.setAttribute('data-bs-theme', current);
    if (!this._themeClickBound) {
      this._themeClickBound = true;
      document.addEventListener('click', (event) => {
        const btn = event.target.closest('.pp-theme-toggle');
        if (btn) {
          event.preventDefault();
          this.toggleTheme();
        }
      });
    }
    const sync = () => this.updateThemeButtons(this.getTheme());
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', sync, { once: true });
    } else {
      sync();
    }
  },
};

window.PP = PP;
PP.initTheme();
