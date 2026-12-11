 import { getMonthSelectorOptions, matchesTransactionDateFilters, TRANSACTION_CATEGORIES } from './finance-utils.js';
import { beginButtonLoading, showOperationStatus } from './operation-status.js';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
window.FinanceFlowOnReady(() => {
  if (!window.FinanceFlowAuth || !window.FinanceFlowStore) {
    return;
  }

  const auth = window.FinanceFlowAuth;
  const store = window.FinanceFlowStore;
  auth.checkAuthGuard();

  const user = auth.getActiveUser();
  if (!user) return;

  const transactionList = document.getElementById('transactionList');
  const searchInput = document.getElementById('searchInput');
  const categoryFilter = document.getElementById('categoryFilter');
  const typeFilter = document.getElementById('typeFilter');
  const modal = document.getElementById('transactionModal');
  const form = document.getElementById('addTransactionForm');
  const applyFilterBtn = document.getElementById('applyFilterBtn');
  const filterPanel = document.getElementById('filterPanel');
  const datePills = document.querySelectorAll('.pill');
  const monthSelect = document.getElementById('transactionMonthSelect');
  const yearSelect = document.getElementById('transactionYearSelect');
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character]));

  if (categoryFilter) {
    categoryFilter.innerHTML = [
      '<option value="all">All categories</option>',
      ...TRANSACTION_CATEGORIES.map((category) => `<option value="${category.value}">${category.label}</option>`)
    ].join('');
  }
  const transactionCategory = form?.querySelector('select[name="category"]');
  if (transactionCategory) {
    transactionCategory.innerHTML = [
      '<option value="" selected disabled>Choose category</option>',
      ...TRANSACTION_CATEGORIES.map((category) => `<option value="${category.value}">${category.label}</option>`)
    ].join('');
  }
  const openBtn = document.getElementById('openModalBtn');
  const closeBtn = document.getElementById('closeTransactionModal');
  const cancelBtn = document.getElementById('cancelTransactionModal');

  function generateMonthOptions() {
    if (!monthSelect || !yearSelect) return;
    const today = new Date();
    const { months, years } = getMonthSelectorOptions(today);
    monthSelect.innerHTML = [
      '<option value="all">All Months</option>',
      '<option value="last6">Last 6 Months</option>',
      ...months.map((month) => `<option value="${month.value}">${month.label}</option>`)
    ].join('');
    yearSelect.innerHTML = years.map((year) => `<option value="${year}">${year}</option>`).join('');
    monthSelect.value = String(today.getMonth());
    yearSelect.value = String(today.getFullYear());
  }

  const filters = { query: '', category: 'all', type: 'all', range: 'all' };

  function formatCurrency(value) {
    return `₹${Number(value || 0).toLocaleString('en-IN')}`;
  }

  function renderTransactions() {
    if (!transactionList) return;

    const txs = store.getTransactions(user.id).filter((item) => {
      const dateMatch = matchesTransactionDateFilters(item.date, monthSelect?.value, yearSelect?.value, filters.range);
      const queryMatch = !filters.query || item.desc.toLowerCase().includes(filters.query.toLowerCase());
      const categoryMatch = filters.category === 'all' || item.category.toLowerCase() === filters.category.toLowerCase();
      const typeMatch = filters.type === 'all' || item.type === filters.type;
      return dateMatch && queryMatch && categoryMatch && typeMatch;
    });

    if (!txs.length) {
      transactionList.innerHTML = '<div class="empty-state">No transactions match your current filters.</div>';
      return;
    }

    transactionList.innerHTML = txs.map((tx) => {
      const isIncome = tx.type === 'income';
      const sign = isIncome ? '+' : '-';
      return `
        <article class="tx-item">
          <div class="tx-left">
            <div class="tx-emoji">${tx.type === 'income' ? '💼' : '💰'}</div>
            <div>
              <div class="tx-title">${escapeHtml(tx.desc)}</div>
              <div class="tx-meta">${escapeHtml(tx.category)} • ${new Date(`${tx.date}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
            </div>
          </div>
          <div class="tx-right">
            <span class="${isIncome ? 'pos' : 'neg'}">${sign}${formatCurrency(tx.amount)}</span>
            <button class="delete-btn" data-id="${escapeHtml(tx.id)}" type="button" aria-label="Delete ${escapeHtml(tx.desc)}" title="Delete transaction">×</button>
          </div>
        </article>
      `;
    }).join('');
  }

  function openModal() {
    if (modal) modal.classList.add('show');
    const dateInput = form?.elements.namedItem('date');
    if (dateInput && !dateInput.value) {
      const today = new Date();
      dateInput.value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    }
  }

  function closeModal() {
    if (modal) modal.classList.remove('show');
  }

  if (searchInput) {
    searchInput.addEventListener('input', (event) => {
      filters.query = event.target.value.trim();
      renderTransactions();
    });
  }

  if (categoryFilter) {
    categoryFilter.addEventListener('change', (event) => {
      filters.category = event.target.value;
      renderTransactions();
    });
  }

  if (typeFilter) {
    typeFilter.addEventListener('change', (event) => {
      filters.type = event.target.value;
      renderTransactions();
    });
  }

  if (applyFilterBtn && filterPanel) {
    applyFilterBtn.addEventListener('click', () => {
      filterPanel.classList.toggle('show');
    });
  }

  datePills.forEach((pill) => {
    pill.addEventListener('click', () => {
      datePills.forEach((item) => item.classList.remove('active'));
      pill.classList.add('active');
      const label = pill.textContent.trim().toLowerCase();
      if (label.includes('today') || label.includes('week') || label === 'this month') {
        filters.range = label.includes('today') ? 'today' : label.includes('week') ? 'week' : 'month';
        const today = new Date();
        if (monthSelect) monthSelect.value = String(today.getMonth());
        if (yearSelect) yearSelect.value = String(today.getFullYear());
      } else {
        filters.range = 'all';
        if (monthSelect) monthSelect.value = 'all';
      }
      filterPanel?.classList.remove('show');
      renderTransactions();
    });
  });

  if (openBtn) openBtn.addEventListener('click', openModal);
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

  if (modal) {
    modal.addEventListener('click', (event) => {
      if (event.target === modal) closeModal();
    });
  }

  if (form) {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const formData = new FormData(form);
      const payload = {
        userId: user.id,
        desc: String(formData.get('desc') || '').trim(),
        amount: Number(formData.get('amount') || 0),
        type: String(formData.get('type') || 'expense'),
        category: String(formData.get('category') || 'General'),
        date: String(formData.get('date') || new Date().toISOString().slice(0, 10))
      };

      if (!payload.desc || payload.amount <= 0) {
        alert('Please add a valid description and amount.');
        return;
      }

      const restoreButton = beginButtonLoading(form.querySelector('button[type="submit"]'), 'Saving...');
      try {
        await store.addTransaction(payload);
        form.reset();
        closeModal();
        renderTransactions();
        showOperationStatus('Transaction saved.');
      } catch (error) {
        showOperationStatus(error.message || 'Could not save transaction.', 'error');
      } finally {
        restoreButton();
      }
    });
  }

  if (transactionList) {
    transactionList.addEventListener('click', async (event) => {
      const button = event.target.closest('.delete-btn');
      if (!button) return;
      const restoreButton = beginButtonLoading(button, '...');
      try {
        await store.deleteTransaction(button.dataset.id, user.id);
        renderTransactions();
        showOperationStatus('Transaction deleted.');
      } catch (error) {
        showOperationStatus(error.message || 'Could not delete transaction.', 'error');
      } finally {
        restoreButton();
      }
    });
  }

  if (monthSelect && yearSelect) {
    generateMonthOptions();
    const handleMonthYearChange = () => {
      filters.range = 'all';
      datePills.forEach((pill) => pill.classList.remove('active'));
      renderTransactions();
    };
    monthSelect.addEventListener('change', handleMonthYearChange);
    yearSelect.addEventListener('change', handleMonthYearChange);
  }

  document.addEventListener('click', (event) => {
    if (filterPanel && !event.target.closest('#filterPanel') && !event.target.closest('#applyFilterBtn')) {
      filterPanel.classList.remove('show');
    }
  });

  async function generateFinancialAnalysis() {
    const output = document.getElementById('financialAnalysis');
    const button = document.getElementById('generateAnalysisBtn');
    if (!output || !button) return;

    const transactions = store.getTransactions(user.id).slice(0, 500).map((item) => ({
      date: item.date,
      description: item.desc,
      amount: Number(item.amount || 0),
      type: item.type,
      category: item.category
    }));

    button.disabled = true;
    button.textContent = 'Analyzing...';
    output.textContent = 'Generating your financial analysis...';

    try {
      const { data: sessionData, error: sessionError } = await window.FinanceFlowSupabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session) throw new Error('Please log in again to generate an analysis.');
     const response = await fetch(`${API_BASE_URL}/api/analyze-transactions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionData.session.access_token}`
        },
        body: JSON.stringify({ transactions })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Analysis request failed');
      output.innerHTML = formatAnalysisMarkdown(data.insights || 'No analysis returned.');
    } catch (error) {
      console.error('AI analysis failed:', error);
      output.textContent = `Unable to generate analysis: ${error.message}`;
    } finally {
      button.disabled = false;
      button.textContent = 'Generate analysis';
    }
  }

  function formatAnalysisMarkdown(markdown) {
    const escaped = String(markdown)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const lines = escaped.split('\n');
    let html = '';
    let inList = false;
    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) return;
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        if (!inList) { html += '<ul>'; inList = true; }
        html += `<li>${trimmed.slice(2)}</li>`;
      } else {
        if (inList) { html += '</ul>'; inList = false; }
        const heading = trimmed.replace(/^#{1,3}\s*/, '');
        if (heading !== trimmed || trimmed.endsWith(':')) html += `<h3>${heading}</h3>`;
        else html += `<p>${trimmed}</p>`;
      }
    });
    if (inList) html += '</ul>';
    return html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  }

  document.getElementById('generateAnalysisBtn')?.addEventListener('click', generateFinancialAnalysis);
  document.getElementById('printReportBtn')?.addEventListener('click', async () => {
    if (!document.getElementById('financialAnalysis')?.textContent.trim()) await generateFinancialAnalysis();
    window.print();
  });

  renderTransactions();
});
