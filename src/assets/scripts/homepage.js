window.FinanceFlowOnReady(() => {
  document.querySelectorAll('.feature-box, .preview-card').forEach((card) => {
    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'link');
    const openDestination = () => { window.location.href = 'login-page.html'; };
    card.addEventListener('click', openDestination);
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') openDestination();
    });
  });
});
