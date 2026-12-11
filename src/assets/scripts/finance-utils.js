export const TRANSACTION_CATEGORIES = [
  { value: 'food', label: 'Food', budgetable: true },
  { value: 'travel', label: 'Travel', budgetable: true },
  { value: 'bills', label: 'Bills', budgetable: true },
  { value: 'rent', label: 'Rent', budgetable: true },
  { value: 'entertainment', label: 'Entertainment', budgetable: true },
  { value: 'shopping', label: 'Shopping', budgetable: true },
  { value: 'subscriptions', label: 'Subscriptions', budgetable: true },
  { value: 'salary', label: 'Salary', budgetable: false },
  { value: 'general', label: 'General', budgetable: true }
];

export function calculateMetrics(transactions, now = new Date()) {
  const totalIncome = transactions.filter((item) => item.type === 'income').reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const totalExpenses = transactions.filter((item) => item.type === 'expense').reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const byCategory = {};
  transactions.filter((item) => item.type === 'expense').forEach((item) => {
    byCategory[item.category] = (byCategory[item.category] || 0) + Number(item.amount || 0);
  });
  const monthlyExpense = transactions.filter((item) => {
    const date = new Date(`${item.date}T00:00:00`);
    return item.type === 'expense' && date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  }).reduce((sum, item) => sum + Number(item.amount || 0), 0);
  return { totalIncome, totalExpenses, netBalance: totalIncome - totalExpenses, byCategory, monthlyExpense };
}

export function calculateAvailableBalance(netBalance, goals) {
  const allocatedSavings = goals.reduce((total, goal) => total + Number(goal.saved || 0), 0);
  return Number(netBalance || 0) - allocatedSavings;
}

export function sortBillsByDueDate(bills) {
  return [...bills].sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
}

function isValidCalendarDate(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  return Number.isFinite(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === date;
}

export function getCalendarDayDifference(date, today = new Date()) {
  if (!isValidCalendarDate(date)) return null;
  const [year, month, day] = date.split('-').map(Number);
  const dueDay = Date.UTC(year, month - 1, day);
  const currentDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((dueDay - currentDay) / (24 * 60 * 60 * 1000));
}

export function getUrgentBill(bills, today = new Date(), daysAhead = 4) {
  const leadDays = Number.isInteger(daysAhead) && daysAhead >= 0 ? daysAhead : 0;
  const urgentBills = bills.filter((bill) => {
    if (!bill || bill.paid) return false;
    const daysUntilDue = getCalendarDayDifference(bill.dueDate, today);
    return daysUntilDue !== null && daysUntilDue <= leadDays;
  });
  return sortBillsByDueDate(urgentBills)[0] || null;
}

export function matchesDateRange(transactionDate, range, today = new Date()) {
  if (range === 'all') return true;

  if (!isValidCalendarDate(transactionDate)) return false;
  const parsedDate = new Date(`${transactionDate}T00:00:00.000Z`);

  const transactionDay = parsedDate.getTime();
  const todayDay = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const dayMilliseconds = 24 * 60 * 60 * 1000;

  if (range === 'today') return transactionDay === todayDay;
  if (range === 'week') {
    const daysSinceMonday = (today.getDay() + 6) % 7;
    const weekStart = todayDay - daysSinceMonday * dayMilliseconds;
    return transactionDay >= weekStart && transactionDay < weekStart + 7 * dayMilliseconds;
  }
  if (range === 'month') {
    return transactionDate.slice(0, 7) === `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  }
  return false;
}

export function matchesTransactionDateFilters(transactionDate, monthSelection, yearSelection, range, today = new Date()) {
  if (range !== 'all') return matchesDateRange(transactionDate, range, today);
  return matchesMonthSelection(transactionDate, monthSelection, yearSelection, today);
}

export function calculateMonthlyGoalContributions(contributions, monthKey) {
  return contributions
    .filter((contribution) => typeof contribution.date === 'string' && contribution.date.startsWith(monthKey))
    .reduce((total, contribution) => total + Number(contribution.amount || 0), 0);
}

export function calculateTrendData(transactions, monthCount = 6, today = new Date()) {
  const labels = [];
  const income = [];
  const expenses = [];
  for (let offset = monthCount - 1; offset >= 0; offset -= 1) {
    const month = new Date(today.getFullYear(), today.getMonth() - offset, 1);
    labels.push(month.toLocaleDateString('en-US', { month: 'short' }));
    const totalForType = (type) => transactions.filter((item) => {
      const date = new Date(`${item.date}T00:00:00`);
      return item.type === type && date.getMonth() === month.getMonth() && date.getFullYear() === month.getFullYear();
    }).reduce((sum, item) => sum + Number(item.amount || 0), 0);
    income.push(totalForType('income'));
    expenses.push(totalForType('expense'));
  }
  return { labels, income, expenses };
}

export function getMonthSelectorOptions(today = new Date()) {
  const months = Array.from({ length: 12 }, (_, month) => ({
    value: String(month),
    label: new Date(2000, month, 1).toLocaleString('en-US', { month: 'long' })
  }));
  const currentYear = today.getFullYear();
  const years = Array.from({ length: 11 }, (_, offset) => String(currentYear - 5 + offset));
  return { months, years };
}

export function matchesMonthSelection(transactionDate, monthSelection, yearSelection, today = new Date()) {
  if (typeof transactionDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(transactionDate)) return false;

  const year = Number(yearSelection);
  if (!Number.isInteger(year)) return false;

  const transactionMonth = transactionDate.slice(0, 7);
  if (monthSelection === 'all') return transactionMonth.startsWith(`${year}-`);

  if (monthSelection === 'last6') {
    const formatMonth = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const startMonth = formatMonth(new Date(year, today.getMonth() - 5, 1));
    const endMonth = formatMonth(new Date(year, today.getMonth() + 1, 1));
    return transactionMonth >= startMonth && transactionMonth < endMonth;
  }

  const month = Number(monthSelection);
  if (!Number.isInteger(month) || month < 0 || month > 11) return false;
  return transactionMonth === `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function classifyBudgetSpending(budgetLimits, spendingByCategory) {
  const normalize = (category) => String(category).trim().toLowerCase();
  const budgets = new Map(Object.entries(budgetLimits).map(([category, amount]) => [normalize(category), Number(amount)]));
  const spending = new Map(Object.entries(spendingByCategory).map(([category, amount]) => [normalize(category), Number(amount)]));
  const within = [];
  const over = [];

  budgets.forEach((limit, category) => {
    const amount = spending.get(category) || 0;
    (amount <= limit ? within : over).push({ category, amount });
  });

  return { within, over };
}

export function calculateMonthTotals(transactions, monthKey) {
  const monthTransactions = transactions.filter((item) => typeof item.date === 'string' && item.date.startsWith(monthKey));
  const incomeTransactions = monthTransactions.filter((item) => item.type === 'income');
  const expenseTransactions = monthTransactions.filter((item) => item.type === 'expense');
  const sumAmount = (items) => items.reduce((total, item) => total + Number(item.amount || 0), 0);

  return {
    transactions: monthTransactions,
    income: sumAmount(incomeTransactions),
    expenses: sumAmount(expenseTransactions),
    incomeCount: incomeTransactions.length,
    expenseCount: expenseTransactions.length
  };
}
