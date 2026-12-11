let statusTimeout;

export function beginButtonLoading(button, message) {
  if (!button) return () => {};

  const originalText = button.textContent;
  const wasDisabled = button.disabled;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  button.textContent = message;

  return () => {
    button.disabled = wasDisabled;
    button.removeAttribute('aria-busy');
    button.textContent = originalText;
  };
}

export function showOperationStatus(message, type = 'success') {
  let status = document.getElementById('operationStatus');
  if (!status) {
    status = document.createElement('div');
    status.id = 'operationStatus';
    status.className = 'operation-toast';
    status.setAttribute('aria-live', 'polite');
    document.body.append(status);
  }

  status.textContent = message;
  status.dataset.type = type;
  status.setAttribute('role', type === 'error' ? 'alert' : 'status');
  status.classList.add('is-visible');
  window.clearTimeout(statusTimeout);
  statusTimeout = window.setTimeout(() => status.classList.remove('is-visible'), 4000);
}
