import { calculateAvailableBalance, calculateMonthlyGoalContributions, calculateMonthTotals, classifyBudgetSpending, getCalendarDayDifference, getMonthSelectorOptions, getUrgentBill, sortBillsByDueDate } from './finance-utils.js';
import { beginButtonLoading, showOperationStatus } from './operation-status.js';

window.FinanceFlowOnReady(() => {
  if (!window.FinanceFlowAuth || !window.FinanceFlowStore) {
    return;
  }

  const auth = window.FinanceFlowAuth;
  const store = window.FinanceFlowStore;

  auth.checkAuthGuard();
  const user = auth.getActiveUser();
  if (!user) {
    return;
  }

  const summaryEls = {
    income: document.querySelector('.stat-card.income .stat-value'),
    incomeDetails: document.querySelector('.stat-card.income .stat-change'),
    expense: document.querySelector('.stat-card.expense .stat-value'),
    expenseDetails: document.querySelector('.stat-card.expense .stat-change'),
    savings: document.querySelector('.stat-card.savings .stat-value'),
    savingsDetails: document.querySelector('.stat-card.savings .stat-change'),
    balance: document.querySelector('.stat-card.balance .stat-value')
  };

  const chartCanvas = document.getElementById('expenseChart');
  const monthSelector = document.getElementById('monthSelector');
  const monthSelect = document.getElementById('monthSelect');
  const yearSelect = document.getElementById('yearSelect');
  const urgentAlert = document.getElementById('urgentAlert');
  const chartRangeButtons = document.querySelectorAll('.time-filter button');
  let chartRange = 6;
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));

  function normalizeCategory(category) {
    return String(category || '').trim().toLowerCase();
  }

  function getBudgetLimits() {
    const limits = {};
    Object.entries(store.getBudgets(user.id)).forEach(([category, amount]) => {
      limits[normalizeCategory(category)] = Number(amount);
    });
    document.querySelectorAll('.budget-item').forEach((item) => {
      const category = normalizeCategory(item.dataset.category);
      const defaultLimit = Number(item.dataset.value || 0);
      if (!Object.prototype.hasOwnProperty.call(limits, category) && defaultLimit > 0) {
        limits[category] = defaultLimit;
      }
    });
    return limits;
  }

  function renderBudgetCharts(monthKey) {
    const spend = {};
    getSelectedMonthTransactions(monthKey).filter((item) => item.type === 'expense').forEach((item) => {
      const category = normalizeCategory(item.category);
      spend[category] = (spend[category] || 0) + Number(item.amount || 0);
    });
    const { within, over } = classifyBudgetSpending(getBudgetLimits(), spend);
    const colors = ['#29be7e', '#3276a0', '#7fa3a0', '#b9c5d3', '#8dd3c7'];
    const render = (chartId, legendId, values, emptyMessage) => {
      const chart = document.getElementById(chartId);
      const legend = document.getElementById(legendId);
      const total = values.reduce((sum, item) => sum + item.amount, 0);
      if (!chart || !legend) return;
      if (!values.length) {
        chart.style.background = 'conic-gradient(#31525a 0deg 360deg)';
        legend.innerHTML = `<p class="muted">${emptyMessage}</p>`;
        return;
      }
      if (!total) {
        chart.style.background = 'conic-gradient(#31525a 0deg 360deg)';
        legend.innerHTML = values.map((item, index) => {
          const label = item.category.charAt(0).toUpperCase() + item.category.slice(1);
          return `<div class="legend-item"><div class="legend-color" style="background:${colors[index % colors.length]}"></div><span class="legend-text">${escapeHtml(label)}</span><span class="legend-value">0%</span></div>`;
        }).join('');
        return;
      }
      let angle = 0;
      const stops = values.map((item, index) => {
        const end = angle + (item.amount / total) * 360;
        const stop = `${colors[index % colors.length]} ${angle}deg ${end}deg`;
        angle = end;
        return stop;
      });
      chart.style.background = `conic-gradient(${stops.join(',')})`;
      legend.innerHTML = values.map((item, index) => {
        const label = item.category.charAt(0).toUpperCase() + item.category.slice(1);
        return `<div class="legend-item"><div class="legend-color" style="background:${colors[index % colors.length]}"></div><span class="legend-text">${escapeHtml(label)}</span><span class="legend-value">${Math.round((item.amount / total) * 100)}%</span></div>`;
      }).join('');
    };
    render('withinBudgetChart', 'withinBudgetLegend', within, 'No budget categories are configured.');
    render('overBudgetChart', 'overBudgetLegend', over, 'No categories are over budget this month.');
  }

  function generateMonthOptions() {
    if (!monthSelector || !monthSelect || !yearSelect) return;
    const today = new Date();
    const { months, years } = getMonthSelectorOptions(today);
    monthSelect.innerHTML = months.map((month) => `<option value="${month.value}">${month.label}</option>`).join('');
    yearSelect.innerHTML = years.map((year) => `<option value="${year}">${year}</option>`).join('');
    monthSelect.value = String(today.getMonth());
    yearSelect.value = String(today.getFullYear());
    monthSelector.value = getMonthKey(today);
  }

  function selectMonthFromControls() {
    const month = Number(monthSelect?.value);
    const year = Number(yearSelect?.value);
    if (!Number.isInteger(month) || month < 0 || month > 11 || !Number.isInteger(year)) return;
    const monthKey = getMonthKey(new Date(year, month, 1));
    monthSelector.value = monthKey;
    renderDashboard(monthKey);
  }

  function getMonthKey(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  }

  function formatMonthLabel(monthKey) {
    if (!monthKey) return 'Overview';
    const [year, month] = monthKey.split('-').map(Number);
    const monthName = new Date(year, month - 1, 1).toLocaleString('en-US', { month: 'long' });
    return `${monthName} ${year} Overview`;
  }

  function getSelectedMonthTransactions(monthKey) {
    return calculateMonthTotals(store.getTransactions(user.id), monthKey).transactions;
  }

  function renderDashboard(monthKey = monthSelector ? monthSelector.value : getMonthKey()) {
    const monthTotals = calculateMonthTotals(store.getTransactions(user.id), monthKey);
    const { transactions: monthTransactions, income, expenses } = monthTotals;
    const metrics = store.getMetrics(user.id);
    const availableBalance = calculateAvailableBalance(metrics.netBalance, store.getGoals(user.id));
    const monthlySavings = calculateMonthlyGoalContributions(store.getGoalContributions(user.id), monthKey);
    const budgets = getBudgetLimits();

    if (summaryEls.income) summaryEls.income.textContent = `₹${Number(income).toLocaleString('en-IN')}`;
    if (summaryEls.incomeDetails) summaryEls.incomeDetails.textContent = `${monthTotals.incomeCount} income transaction${monthTotals.incomeCount === 1 ? '' : 's'} this month`;
    if (summaryEls.expense) summaryEls.expense.textContent = `₹${Number(expenses).toLocaleString('en-IN')}`;
    if (summaryEls.expenseDetails) summaryEls.expenseDetails.textContent = `${monthTotals.expenseCount} expense transaction${monthTotals.expenseCount === 1 ? '' : 's'} this month`;
    if (summaryEls.savings) summaryEls.savings.textContent = `₹${Number(monthlySavings).toLocaleString('en-IN')}`;
    if (summaryEls.savingsDetails) summaryEls.savingsDetails.textContent = 'Transferred to savings goals this month';
    if (summaryEls.balance) summaryEls.balance.textContent = `₹${Number(availableBalance).toLocaleString('en-IN')}`;

    const categorySpend = {};
    monthTransactions.filter((item) => item.type === 'expense').forEach((item) => {
      const category = item.category.toLowerCase();
      categorySpend[category] = (categorySpend[category] || 0) + Number(item.amount || 0);
    });
    document.querySelectorAll('.budget-item').forEach((item) => {
      const category = normalizeCategory(item.dataset.category);
      const cap = Number(budgets[category] ?? item.dataset.value ?? 0);
      const spent = categorySpend[category] || 0;
      let status = item.querySelector('.category-budget-status');
      if (!status) {
        status = document.createElement('span');
        status.className = 'category-budget-status';
        item.querySelector('.budget-header')?.append(status);
      }
      const ratio = cap ? spent / cap : 0;
      status.textContent = cap
        ? (spent > cap ? `Over budget by ₹${(spent - cap).toLocaleString('en-IN')}` : `${ratio >= 0.7 ? 'Watch' : 'Safe'} · ₹${spent.toLocaleString('en-IN')} spent`)
        : 'Set a budget';
      status.classList.toggle('over', spent > cap && cap > 0);
      status.classList.toggle('medium', spent >= cap * 0.7 && spent <= cap && cap > 0);
    });

    const trend = store.getTrendData(user.id, chartRange);
    const savingsSeries = trend.income.map((incomeValue, index) => incomeValue - trend.expenses[index]);

    if (chartCanvas && window.Chart) {
      const existingChart = chartCanvas.__financeChart;
      if (existingChart) {
        existingChart.destroy();
      }
      chartCanvas.__financeChart = new Chart(chartCanvas, {
        type: 'line',
        data: {
          labels: trend.labels,
          datasets: [{
            label: 'Income',
            data: trend.income,
            borderColor: '#10b981',
            backgroundColor: 'rgba(16,185,129,0.18)',
            borderWidth: 3,
            tension: 0.35,
            pointRadius: 4,
            pointBackgroundColor: '#10b981'
          }, {
            label: 'Expenses',
            data: trend.expenses,
            borderColor: '#ef4444',
            backgroundColor: 'rgba(239,68,68,0.12)',
            borderWidth: 3,
            tension: 0.35,
            pointRadius: 4,
            pointBackgroundColor: '#ef4444'
          }, {
            label: 'Savings',
            data: savingsSeries,
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59,130,246,0.12)',
            borderWidth: 3,
            tension: 0.35,
            pointRadius: 4,
            pointBackgroundColor: '#3b82f6'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { ticks: { color: '#aab7c4' }, grid: { color: 'rgba(255,255,255,0.08)' } },
            y: {
              ticks: {
                color: '#aab7c4',
                callback(value) {
                  return `₹${Number(value).toLocaleString('en-IN')}`;
                }
              },
              grid: { color: 'rgba(255,255,255,0.08)' }
            }
          }
        }
      });
    }

    if (monthSelector) {
      const monthLabel = document.querySelector('.month-badge');
      if (monthLabel && monthLabel.querySelector('select')) {
        monthLabel.setAttribute('data-selected-month', monthKey);
      }
    }
    renderBudgetCharts(monthKey);
  }

  const nameTarget = document.getElementById('userName');
  const dashboardNameTarget = document.getElementById('dashboardUserName');
  if (dashboardNameTarget) {
    dashboardNameTarget.textContent = user.name;
  }

  if (monthSelector) {
    generateMonthOptions();
    monthSelect?.addEventListener('change', selectMonthFromControls);
    yearSelect?.addEventListener('change', selectMonthFromControls);
  }

  renderDashboard();

  chartRangeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      chartRange = Number(button.dataset.range) || 6;
      chartRangeButtons.forEach((item) => item.classList.remove('active'));
      button.classList.add('active');
      renderDashboard();
    });
  });

  function renderBills() {
    const list = document.getElementById('billsList');
    if (!list) return;
    const bills = sortBillsByDueDate(store.getBills(user.id)).slice(0, 4);
    list.innerHTML = bills.map((bill) => `
      <div class="bill-item">
        <div class="bill-info"><div class="bill-name">${escapeHtml(bill.name)}</div><div class="bill-date">Due: ${new Date(`${bill.dueDate}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div></div>
        <div class="bill-actions"><span class="transaction-amount ${bill.paid ? 'amount-positive' : 'amount-negative'}">₹${Number(bill.amount).toLocaleString('en-IN')}</span><button class="paid-btn" data-pay-bill-id="${bill.id}" type="button">${bill.paid ? 'Paid' : 'Unpaid'}</button><button class="delete-inline" data-bill-id="${bill.id}" type="button">×</button></div>
      </div>`).join('') || '<p class="muted">No upcoming bills.</p>';
    renderUrgentAlert();
  }

  function renderUrgentAlert() {
    if (!urgentAlert) return;
    const bill = getUrgentBill(store.getBills(user.id), new Date(), 4);
    if (!bill) {
      urgentAlert.classList.add('is-dismissed');
      urgentAlert.removeAttribute('data-bill-id');
      sessionStorage.removeItem('ff_alert_dismissed');
      return;
    }

    const daysUntilDue = getCalendarDayDifference(bill.dueDate);
    const dueDateLabel = new Date(`${bill.dueDate}T00:00:00`).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
    const message = daysUntilDue < 0
      ? `${bill.name} is overdue (due ${dueDateLabel}).`
      : daysUntilDue === 0
        ? `${bill.name} is due today.`
        : `${bill.name} is due in ${daysUntilDue} day${daysUntilDue === 1 ? '' : 's'} (${dueDateLabel}).`;

    document.getElementById('urgentAlertMessage').textContent = message;
    document.getElementById('urgentAlertAmount').textContent = `₹${Number(bill.amount).toLocaleString('en-IN')}`;
    urgentAlert.dataset.billId = bill.id;
    urgentAlert.classList.toggle('is-dismissed', sessionStorage.getItem('ff_alert_dismissed') === bill.id);
  }

  function renderGoals() {
    const list = document.getElementById('goalsList');
    if (!list) return;
    const goals = store.getGoals(user.id).slice(-4).reverse();
    list.innerHTML = goals.map((goal) => {
      const percent = Math.min(Math.round((Number(goal.saved) / Number(goal.target)) * 100), 100);
      return `<div class="savings-item"><div class="savings-info"><div class="savings-name">${escapeHtml(goal.name)}</div><div class="savings-progress-bar"><div class="savings-progress-fill" style="width:${percent}%"></div></div><div class="goal-meta">₹${Number(goal.saved).toLocaleString('en-IN')} of ₹${Number(goal.target).toLocaleString('en-IN')} ${percent >= 100 ? '• Target reached' : ''}</div></div><div class="goal-actions"><span class="transaction-amount amount-positive">${percent}%</span><button class="contribute-btn" data-goal-id="${goal.id}" type="button">Add savings</button><button class="delete-inline" data-delete-goal-id="${goal.id}" type="button">×</button></div></div>`;
    }).join('') || '<p class="muted">No savings goals yet.</p>';
  }

  const openModal = (id) => document.getElementById(id)?.classList.add('show');
  const closeModal = (modal) => { modal.classList.remove('show'); modal.querySelector('form')?.reset(); };
  document.getElementById('addBillBtn')?.addEventListener('click', () => openModal('billModal'));
  document.getElementById('addGoalBtn')?.addEventListener('click', () => openModal('goalModal'));
  document.querySelectorAll('.modal-close').forEach((button) => button.addEventListener('click', () => closeModal(button.closest('.modal'))));
  document.querySelectorAll('.modal').forEach((modal) => modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(modal); }));

  document.getElementById('billForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const bills = store.getBills(user.id);
    bills.push({ id: store.createId('bill'), name: data.get('name').trim(), amount: Number(data.get('amount')), dueDate: data.get('dueDate'), paid: false });
    const restoreButton = beginButtonLoading(event.currentTarget.querySelector('button[type="submit"]'), 'Saving...');
    try {
      await store.saveBills(user.id, bills);
      closeModal(document.getElementById('billModal'));
      renderBills();
      showOperationStatus('Bill saved.');
    } catch (error) {
      showOperationStatus(error.message || 'Could not save bill.', 'error');
    } finally {
      restoreButton();
    }
  });

  document.getElementById('goalForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(event.target);
    const goals = store.getGoals(user.id);
    const goal = {
      id: store.createId('goal'),
      name: data.get('name').trim(),
      target: Number(data.get('target')),
      saved: Number(data.get('saved'))
    };
    const availableBalance = calculateAvailableBalance(store.getMetrics(user.id).netBalance, goals);
    if (goal.saved > Math.max(availableBalance, 0)) {
      alert(`Only ₹${Math.max(availableBalance, 0).toLocaleString('en-IN')} is available to allocate to this goal.`);
      return;
    }
    goals.push(goal);
    const restoreButton = beginButtonLoading(event.currentTarget.querySelector('button[type="submit"]'), 'Saving...');
    try {
      await store.saveGoals(user.id, goals);
      closeModal(document.getElementById('goalModal'));
      renderGoals();
      renderDashboard();
      showOperationStatus('Savings goal created.');
    } catch (error) {
      showOperationStatus(error.message || 'Could not save savings goal.', 'error');
    } finally {
      restoreButton();
    }
  });

  let contributionGoalId = null;
  document.getElementById('contributionForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const amount = Number(new FormData(event.target).get('amount'));
    if (!Number.isFinite(amount) || amount < 1 || !contributionGoalId) {
      alert('Enter a valid contribution amount.');
      return;
    }
    const goals = store.getGoals(user.id);
    const goal = goals.find((item) => item.id === contributionGoalId);
    if (!goal) {
      alert('Could not find this savings goal. Please close it and try again.');
      return;
    }
    const remaining = Number(goal.target) - Number(goal.saved);
    if (amount > remaining) {
      alert(`This goal has only ₹${remaining.toLocaleString('en-IN')} remaining.`);
      return;
    }
    const availableBalance = calculateAvailableBalance(store.getMetrics(user.id).netBalance, goals);
    if (amount > availableBalance) {
      alert(`Only ₹${Math.max(availableBalance, 0).toLocaleString('en-IN')} is available to save.`);
      return;
    }
    const restoreButton = beginButtonLoading(event.currentTarget.querySelector('button[type="submit"]'), 'Saving...');
    try {
      await store.contributeToGoal(user.id, goal.id, amount);
      closeModal(document.getElementById('contributionModal'));
      renderGoals();
      renderDashboard();
      showOperationStatus('Savings added to your goal.');
    } catch (error) {
      showOperationStatus(error.message || 'Could not save savings goal.', 'error');
    } finally {
      restoreButton();
    }
  });

  function renderCollection(type) {
    const title = document.getElementById('collectionModalTitle');
    const list = document.getElementById('collectionModalList');
    if (!title || !list) return;
    if (type === 'bills') {
      title.textContent = 'All upcoming bills';
      list.innerHTML = sortBillsByDueDate(store.getBills(user.id)).map((bill) => `<div class="bill-item"><div class="bill-info"><div class="bill-name">${escapeHtml(bill.name)}</div><div class="bill-date">Due: ${escapeHtml(bill.dueDate)}</div></div><div class="bill-actions"><span class="transaction-amount ${bill.paid ? 'amount-positive' : 'amount-negative'}">₹${Number(bill.amount).toLocaleString('en-IN')}</span><span class="goal-meta">${bill.paid ? 'Paid' : 'Unpaid'}</span></div></div>`).join('') || '<p class="muted">No bills added.</p>';
    } else {
      title.textContent = 'All savings goals';
      list.innerHTML = store.getGoals(user.id).map((goal) => { const percent = Math.min(Math.round((Number(goal.saved) / Number(goal.target)) * 100), 100); return `<div class="savings-item"><div class="savings-info"><div class="savings-name">${escapeHtml(goal.name)}</div><div class="savings-progress-bar"><div class="savings-progress-fill" style="width:${percent}%"></div></div><div class="goal-meta">₹${Number(goal.saved).toLocaleString('en-IN')} of ₹${Number(goal.target).toLocaleString('en-IN')}</div></div><strong class="amount-positive">${percent}%</strong></div>`; }).join('') || '<p class="muted">No savings goals added.</p>';
    }
    openModal('collectionModal');
  }

  document.getElementById('seeAllBillsBtn')?.addEventListener('click', () => renderCollection('bills'));
  document.getElementById('seeAllGoalsBtn')?.addEventListener('click', () => renderCollection('goals'));

  document.getElementById('billsList')?.addEventListener('click', async (event) => {
    const payButton = event.target.closest('[data-pay-bill-id]');
    if (payButton) {
      const bills = store.getBills(user.id);
      const bill = bills.find((item) => item.id === payButton.dataset.payBillId);
      if (bill) bill.paid = !bill.paid;
      const restoreButton = beginButtonLoading(payButton, 'Updating...');
      try {
        await store.saveBills(user.id, bills);
      } catch (error) {
        showOperationStatus(error.message || 'Could not update bill.', 'error');
        restoreButton();
        return;
      }
      renderBills();
      showOperationStatus('Bill status updated.');
      restoreButton();
      return;
    }
    const button = event.target.closest('[data-bill-id]');
    if (!button) return;
    const restoreButton = beginButtonLoading(button, '...');
    try {
      await store.saveBills(user.id, store.getBills(user.id).filter((bill) => bill.id !== button.dataset.billId));
      renderBills();
      showOperationStatus('Bill deleted.');
    } catch (error) {
      showOperationStatus(error.message || 'Could not delete bill.', 'error');
    } finally {
      restoreButton();
    }
  });

  document.getElementById('goalsList')?.addEventListener('click', async (event) => {
    const contribute = event.target.closest('.contribute-btn');
    if (contribute) {
      contributionGoalId = contribute.dataset.goalId;
      const goal = store.getGoals(user.id).find((item) => item.id === contributionGoalId);
      const goalName = document.getElementById('contributionGoalName');
      if (goalName) goalName.textContent = `Adding savings to: ${goal?.name || 'goal'}`;
      openModal('contributionModal');
      return;
    }
    const button = event.target.closest('[data-delete-goal-id]');
    if (!button) return;
    const goals = store.getGoals(user.id);
    const goal = goals.find((item) => item.id === button.dataset.deleteGoalId);
    if (goal?.saved > 0 && !window.confirm(`Delete "${goal.name}" and return ₹${Number(goal.saved).toLocaleString('en-IN')} to your available balance?`)) return;
    const restoreButton = beginButtonLoading(button, '...');
    try {
      await store.saveGoals(user.id, goals.filter((item) => item.id !== button.dataset.deleteGoalId));
      renderGoals();
      renderDashboard();
      showOperationStatus('Savings goal deleted.');
    } catch (error) {
      showOperationStatus(error.message || 'Could not delete savings goal.', 'error');
    } finally {
      restoreButton();
    }
  });

  document.getElementById('closeAlertBtn')?.addEventListener('click', () => {
    const billId = urgentAlert?.dataset.billId;
    if (!billId) return;
    urgentAlert?.classList.add('is-dismissed');
    sessionStorage.setItem('ff_alert_dismissed', billId);
  });

  renderBills();
  renderGoals();

  let refreshPromise = null;
  function refreshDashboardData() {
    if (refreshPromise) return refreshPromise;
    refreshPromise = store.refresh(user.id)
      .then(() => {
        renderDashboard();
        renderBills();
        renderGoals();
      })
      .catch((error) => {
        console.error('Could not refresh dashboard data:', error);
        alert(error.message || 'Could not refresh dashboard data.');
      })
      .finally(() => {
        refreshPromise = null;
      });
    return refreshPromise;
  }

  window.addEventListener('pageshow', (event) => {
    if (event.persisted) refreshDashboardData();
  });

  let wasHidden = false;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      wasHidden = true;
    } else if (wasHidden) {
      wasHidden = false;
      refreshDashboardData();
    }
  });

  const budgetItems = document.querySelectorAll('.budget-item');
  budgetItems.forEach((item) => {
    const slider = item.querySelector('.budget-slider-container');
    const fill = item.querySelector('.budget-slider-fill');
    const valueNode = item.querySelector('.budget-value');
    const max = Number(item.dataset.max || 10000);
    let dragging = false;
    let pendingBudgetValue = null;
    let savedBudgetValue = Number(getBudgetLimits()[normalizeCategory(item.dataset.category)] ?? item.dataset.value ?? 0);

    const updateValue = (clientX) => {
      if (!slider || !fill || !valueNode) return;
      const rect = slider.getBoundingClientRect();
      const rawPercent = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
      const nextValue = Math.round(rawPercent * max);
      fill.style.width = `${rawPercent * 100}%`;
      valueNode.textContent = `₹${nextValue.toLocaleString('en-IN')}`;
      item.dataset.value = String(nextValue);
      pendingBudgetValue = nextValue;
    };

    async function savePendingBudget() {
      if (pendingBudgetValue === null) return;
      const nextValue = pendingBudgetValue;
      pendingBudgetValue = null;
      item.setAttribute('aria-busy', 'true');
      try {
        await store.saveBudget(user.id, item.dataset.category, nextValue);
        savedBudgetValue = nextValue;
        showOperationStatus('Budget updated.');
      } catch (error) {
        const savedPercent = max ? savedBudgetValue / max * 100 : 0;
        fill.style.width = `${savedPercent}%`;
        valueNode.textContent = `₹${savedBudgetValue.toLocaleString('en-IN')}`;
        item.dataset.value = String(savedBudgetValue);
        showOperationStatus(error.message || 'Could not save budget.', 'error');
      } finally {
        item.removeAttribute('aria-busy');
        renderDashboard();
      }
    }

    slider.addEventListener('pointerdown', (event) => {
      dragging = true;
      slider.setPointerCapture(event.pointerId);
      updateValue(event.clientX);
    });

    slider.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      updateValue(event.clientX);
      renderDashboard();
    });

    slider.addEventListener('pointerup', () => {
      dragging = false;
      void savePendingBudget();
      renderDashboard();
    });

    slider.addEventListener('pointercancel', () => {
      dragging = false;
      void savePendingBudget();
      renderDashboard();
    });

    slider.addEventListener('pointerleave', () => {
      dragging = false;
    });

    const initialValue = savedBudgetValue;
    const initialPercent = (initialValue / max) * 100;
    fill.style.width = `${initialPercent}%`;
    valueNode.textContent = `₹${initialValue.toLocaleString('en-IN')}`;
  });

});
