import { beginButtonLoading, showOperationStatus } from './operation-status.js';

window.FinanceFlowOnReady(() => {
  const auth = window.FinanceFlowAuth;
  const store = window.FinanceFlowStore;
  const user = auth?.getActiveUser();
  const profileTrigger = document.querySelector('.user-profile');
  const modal = document.getElementById('profileModal');
  const closeButton = document.getElementById('closeProfileModal');
  const form = document.getElementById('profileForm');
  if (!user || !profileTrigger || !modal) return;

  const nameInput = document.getElementById('profileName');
  const emailNode = document.getElementById('profileEmail');
  const dobInput = document.getElementById('profileDob');
  if (nameInput) nameInput.value = user.name || '';
  if (dobInput) dobInput.value = user.dob || '';
  if (emailNode) emailNode.textContent = user.email || '';

  const close = () => {
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden', 'true');
  };
  profileTrigger.setAttribute('tabindex', '0');
  profileTrigger.setAttribute('role', 'button');
  profileTrigger.addEventListener('click', () => modal.classList.add('show'));
  profileTrigger.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') modal.classList.add('show');
  });
  closeButton?.addEventListener('click', close);
  document.getElementById('profileLogoutBtn')?.addEventListener('click', async () => {
    try {
      await auth.logoutUser();
    } catch (error) {
      alert(error.message || 'Could not log out.');
    }
  });
  modal.addEventListener('click', (event) => { if (event.target === modal) close(); });
  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const restoreButton = beginButtonLoading(form.querySelector('button[type="submit"]'), 'Saving...');
    try {
      const updated = await store.updateUserProfile(user.id, nameInput.value, dobInput?.value);
      auth.updateActiveUser(updated);
      document.querySelectorAll('#dashboardUserName').forEach((node) => { node.textContent = updated.name; });
      close();
      showOperationStatus('Profile details saved.');
    } catch (error) {
      showOperationStatus(error.message || 'Could not update profile.', 'error');
    } finally {
      restoreButton();
    }
  });
});
