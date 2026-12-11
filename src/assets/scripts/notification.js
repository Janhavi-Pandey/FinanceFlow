window.FinanceFlowOnReady(() => {
  const auth = window.FinanceFlowAuth;
  const store = window.FinanceFlowStore;
  const user = auth?.getActiveUser();
  const trigger = document.querySelector('[aria-label="Notifications"]');
  const panel = document.getElementById('notificationPanel');
  const list = document.getElementById('notificationList');
  const markRead = document.getElementById('markNotificationsRead');
  if (!user || !trigger || !panel || !list) return;

  const readKey = `ff_read_notifications_${user.id}`;
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));
  const getNotifications = () => {
    const notifications = [];
    store.getBills(user.id).filter((bill) => !bill.paid).forEach((bill) => {
      notifications.push({ id: `bill-${bill.id}`, title: 'Bill payment pending', text: `${bill.name} is due on ${bill.dueDate}.` });
    });
    const budgets = store.getBudgets(user.id);
    const nowKey = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;
    const currentTransactions = store.getTransactions(user.id).filter((item) => item.date.startsWith(nowKey) && item.type === 'expense');
    const spent = {};
    currentTransactions.forEach((item) => { spent[item.category.toLowerCase()] = (spent[item.category.toLowerCase()] || 0) + Number(item.amount || 0); });
    Object.entries(budgets).filter(([category, cap]) => (spent[category] || 0) > Number(cap)).forEach(([category]) => {
      notifications.push({ id: `budget-${category}-${nowKey}`, title: 'Budget exceeded', text: `${category} spending is above its monthly limit.` });
    });
    return notifications;
  };

  const render = () => {
    const read = JSON.parse(localStorage.getItem(readKey) || '[]');
    const notifications = getNotifications();
    list.innerHTML = notifications.length ? notifications.map((item) => `<button class="notification-item ${read.includes(item.id) ? 'is-read' : ''}" data-notification-id="${escapeHtml(item.id)}" type="button"><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.text)}</span></button>`).join('') : '<p class="notification-empty">You are all caught up.</p>';
    trigger.querySelector('.notification-dot')?.classList.toggle('is-hidden', notifications.every((item) => read.includes(item.id)) || !notifications.length);
  };

  trigger.addEventListener('click', (event) => {
    event.stopPropagation();
    const open = panel.classList.toggle('show');
    panel.setAttribute('aria-hidden', String(!open));
  });
  list.addEventListener('click', (event) => {
    const item = event.target.closest('[data-notification-id]');
    if (!item) return;
    const read = new Set(JSON.parse(localStorage.getItem(readKey) || '[]'));
    read.add(item.dataset.notificationId);
    localStorage.setItem(readKey, JSON.stringify([...read]));
    render();
  });
  markRead.addEventListener('click', () => {
    localStorage.setItem(readKey, JSON.stringify(getNotifications().map((item) => item.id)));
    render();
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.notification-panel') && !event.target.closest('[aria-label="Notifications"]')) {
      panel.classList.remove('show');
      panel.setAttribute('aria-hidden', 'true');
    }
  });
  render();
});
