import { createClient } from '@supabase/supabase-js';

const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = import.meta.env;

function showStartupError(message) {
  let notice = document.getElementById('startupError');
  if (!notice) {
    notice = document.createElement('p');
    notice.id = 'startupError';
    notice.setAttribute('role', 'alert');
    notice.style.cssText = 'position:fixed;z-index:9999;inset:1rem 1rem auto;padding:1rem;background:#fff3cd;color:#664d03;border:1px solid #ffecb5;border-radius:.5rem';
    document.body.prepend(notice);
  }
  notice.textContent = message;
}

function enableAuthForms() {
  document.querySelectorAll('#loginForm, #signupForm').forEach((form) => {
    const submitButton = form.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = false;
    form.addEventListener('submit', (event) => {
      if (window.FinanceFlowAuth) return;
      event.preventDefault();
      showStartupError('Authentication is unavailable. Check the Supabase configuration and reload the page.');
    }, { capture: true });
  });
}

window.FinanceFlowOnReady = (callback) => {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', callback, { once: true });
  } else {
    callback();
  }
};

enableAuthForms();

if (!VITE_SUPABASE_URL || !VITE_SUPABASE_ANON_KEY) {
  showStartupError('Supabase is not configured. Copy .env.example to .env, add your Supabase URL and publishable key, then restart the app.');
} else {
  try {
    window.FinanceFlowSupabase = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY);
    await import('./auth.js');
    await import('./store.js');
    await window.FinanceFlowAuth.initialize();

    const user = window.FinanceFlowAuth.getActiveUser();
    if (user) {
      await window.FinanceFlowStore.initialize(user.id);
      window.FinanceFlowAuth.updateActiveUser(window.FinanceFlowStore.getProfile(user.id));
    }

    await import('./profile.js');
    await import('./notification.js');
    await import('./landing-pg.js');
    await import('./transaction.js');
    await import('./homepage.js');
  } catch (error) {
    console.error('FinanceFlow failed to start:', error);
    showStartupError(`FinanceFlow could not start: ${error.message || 'Check your Supabase configuration and database migration.'}`);
  }
}
