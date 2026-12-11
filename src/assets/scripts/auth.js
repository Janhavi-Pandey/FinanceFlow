import { beginButtonLoading, showOperationStatus } from './operation-status.js';

(function (global) {
  const protectedPages = ['landing-pg.html', 'transaction.html'];
  let activeUser = null;

  function getClient() {
    if (!global.FinanceFlowSupabase) throw new Error('Supabase has not been configured.');
    return global.FinanceFlowSupabase;
  }

  function mapUser(user) {
    if (!user) return null;
    const metadata = user.user_metadata || {};
    return {
      id: user.id,
      email: user.email || '',
      name: metadata.full_name || user.email || 'User',
      dob: metadata.date_of_birth || '',
      phone: metadata.phone || '',
      address: metadata.address || '',
      city: metadata.city || '',
      state: metadata.state || ''
    };
  }

  function getActiveUser() {
    return activeUser;
  }

  async function initialize() {
    const { data, error } = await getClient().auth.getSession();
    if (error) throw error;
    activeUser = mapUser(data.session?.user);
    getClient().auth.onAuthStateChange((event, session) => {
      activeUser = mapUser(session?.user);
      if (event === 'SIGNED_OUT' && protectedPages.includes(window.location.pathname.split('/').pop())) {
        window.location.href = 'login-page.html';
      }
    });
    checkAuthGuard();
  }

  function checkAuthGuard() {
    const page = window.location.pathname.split('/').pop();
    if (protectedPages.includes(page) && !activeUser) {
      window.location.href = 'login-page.html';
      return false;
    }
    if ((page === 'login-page.html' || page === 'sign-up-page.html') && activeUser) {
      window.location.href = 'landing-pg.html';
      return false;
    }
    return true;
  }

  async function loginUser(email, password) {
    const { data, error } = await getClient().auth.signInWithPassword({
      email: String(email || '').trim().toLowerCase(),
      password: String(password || '')
    });
    if (error) throw error;
    activeUser = mapUser(data.user);
    return activeUser;
  }

  async function registerUser(name, email, password, details = {}) {
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');
    if (!cleanName || !cleanEmail || !cleanPassword) throw new Error('Name, email, and password are required.');
    if (cleanPassword.length < 8) throw new Error('Password must be at least 8 characters long.');

    const { data, error } = await getClient().auth.signUp({
      email: cleanEmail,
      password: cleanPassword,
      options: {
        data: {
          full_name: cleanName,
          date_of_birth: details.dob || '',
          phone: details.phone || '',
          address: details.address || '',
          city: details.city || '',
          state: details.state || ''
        }
      }
    });
    if (error) throw error;
    if (data.session) activeUser = mapUser(data.user);
    return { user: mapUser(data.user), session: data.session };
  }

  async function requestPasswordReset(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) throw new Error('Enter your account email address.');
    const redirectTo = new URL('reset-password.html', window.location.href).href;
    const { error } = await getClient().auth.resetPasswordForEmail(cleanEmail, { redirectTo });
    if (error) throw error;
  }

  async function updatePassword(password) {
    if (String(password || '').length < 8) throw new Error('Password must be at least 8 characters long.');
    const { data, error } = await getClient().auth.updateUser({ password });
    if (error) throw error;
    activeUser = mapUser(data.user);
    return activeUser;
  }

  async function logoutUser() {
    const { error } = await getClient().auth.signOut();
    if (error) throw error;
    activeUser = null;
    window.location.href = 'homepage.html';
  }

  function updateActiveUser(profile) {
    if (activeUser && profile) activeUser = { ...activeUser, ...profile };
    return activeUser;
  }

  global.FinanceFlowOnReady(() => {
    const loginForm = document.getElementById('loginForm');
    const loginSubmitButton = loginForm?.querySelector('button[type="submit"]');
    loginForm?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const email = document.getElementById('email');
      const password = document.getElementById('password');
      if (!email || !password) return;
      const restoreButton = beginButtonLoading(loginSubmitButton, 'Signing in...');
      try {
        await loginUser(email.value, password.value);
        window.location.href = 'landing-pg.html';
      } catch (error) {
        showOperationStatus(error.message || 'Unable to log in. Check your email and password.', 'error');
      } finally {
        restoreButton();
      }
    });
    if (loginSubmitButton) loginSubmitButton.disabled = false;

    document.getElementById('forgotPasswordBtn')?.addEventListener('click', async () => {
      const email = prompt('Enter the email address for your account');
      if (!email) return;
      try {
        await requestPasswordReset(email);
        alert('If an account exists for that email, a password reset link will be sent.');
      } catch (error) {
        alert(error.message || 'Unable to send a password reset email.');
      }
    });

    const signupForm = document.getElementById('signupForm');
    const signupSubmitButton = signupForm?.querySelector('button[type="submit"]');
    signupForm?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const firstName = document.getElementById('firstName');
      const lastName = document.getElementById('lastName');
      const email = document.getElementById('email');
      const password = document.getElementById('password');
      const confirmPassword = document.getElementById('confirmPassword');
      if (!firstName || !lastName || !email || !password || !confirmPassword) return;
      if (!firstName.value.trim() || !lastName.value.trim()) {
        alert('Please enter your full name.');
        return;
      }
      if (password.value !== confirmPassword.value) {
        alert('Passwords do not match.');
        return;
      }

      const restoreButton = beginButtonLoading(signupSubmitButton, 'Creating account...');
      try {
        const result = await registerUser(`${firstName.value.trim()} ${lastName.value.trim()}`, email.value, password.value, {
          dob: document.getElementById('dob')?.value,
          phone: document.getElementById('phone')?.value,
          address: document.getElementById('address')?.value,
          city: document.getElementById('city')?.value,
          state: document.getElementById('state')?.value
        });
        if (result.session) {
          window.location.href = 'landing-pg.html';
        } else {
          alert('Account created. Check your email to confirm your address, then log in.');
          window.location.href = 'login-page.html';
        }
      } catch (error) {
        showOperationStatus(error.message || 'Unable to create your account.', 'error');
      } finally {
        restoreButton();
      }
    });
    if (signupSubmitButton) signupSubmitButton.disabled = false;

    const resetForm = document.getElementById('resetPasswordForm');
    resetForm?.addEventListener('submit', async (event) => {
      event.preventDefault();
      const password = document.getElementById('newPassword');
      const confirmation = document.getElementById('confirmNewPassword');
      if (!password || !confirmation) return;
      if (password.value !== confirmation.value) {
        alert('Passwords do not match.');
        return;
      }
      const restoreButton = beginButtonLoading(resetForm.querySelector('button[type="submit"]'), 'Updating password...');
      try {
        await updatePassword(password.value);
        alert('Password updated. You can now log in.');
        window.location.href = 'landing-pg.html';
      } catch (error) {
        showOperationStatus(error.message || 'Unable to update your password.', 'error');
      } finally {
        restoreButton();
      }
    });
  });

  global.FinanceFlowAuth = {
    initialize,
    getActiveUser,
    checkAuthGuard,
    loginUser,
    registerUser,
    requestPasswordReset,
    updatePassword,
    logoutUser,
    isAuthenticated: () => Boolean(activeUser),
    updateActiveUser
  };
})(window);
