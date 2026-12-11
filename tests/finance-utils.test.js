import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateAvailableBalance,
  calculateMetrics,
  calculateMonthlyGoalContributions,
  calculateMonthTotals,
  calculateTrendData,
  classifyBudgetSpending,
  getCalendarDayDifference,
  getMonthSelectorOptions,
  getUrgentBill,
  matchesDateRange,
  matchesMonthSelection,
  matchesTransactionDateFilters,
  sortBillsByDueDate,
  TRANSACTION_CATEGORIES
} from '../src/assets/scripts/finance-utils.js';

test('calculates income, expenses, and monthly category totals', () => {
  const metrics = calculateMetrics([
    { type: 'income', amount: 5000, category: 'Salary', date: '2026-12-01' },
    { type: 'expense', amount: 1200, category: 'Food', date: '2026-12-02' },
    { type: 'expense', amount: 300, category: 'Food', date: '2026-11-30' }
  ], new Date(2026, 11, 10));

  assert.deepEqual(metrics, {
    totalIncome: 5000,
    totalExpenses: 1500,
    netBalance: 3500,
    byCategory: { Food: 1500 },
    monthlyExpense: 1200
  });
});

test('subtracts savings-goal allocations from available balance without changing net balance', () => {
  assert.equal(calculateAvailableBalance(8000, [
    { saved: 1500 },
    { saved: 500 }
  ]), 6000);
});

test('matches Today and This Week against local calendar boundaries', () => {
  const today = new Date(2026, 11, 11, 23, 45);

  assert.equal(matchesDateRange('2026-12-11', 'today', today), true);
  assert.equal(matchesDateRange('2026-12-10', 'today', today), false);
  assert.equal(matchesDateRange('2026-12-07', 'week', today), true);
  assert.equal(matchesDateRange('2026-12-13', 'week', today), true);
  assert.equal(matchesDateRange('2026-12-06', 'week', today), false);
  assert.equal(matchesDateRange('2026-12-14', 'week', today), false);
  assert.equal(matchesDateRange('2026-02-30', 'today', today), false);
});

test('matches This Month by calendar month and year', () => {
  const today = new Date(2026, 11, 11);

  assert.equal(matchesDateRange('2026-12-01', 'month', today), true);
  assert.equal(matchesDateRange('2026-11-30', 'month', today), false);
  assert.equal(matchesDateRange('2025-12-11', 'month', today), false);
});

test('quick date filters take precedence over month and year selectors', () => {
  const today = new Date(2026, 0, 1);
  assert.equal(matchesTransactionDateFilters('2025-12-29', '0', '2026', 'week', today), true);
  assert.equal(matchesTransactionDateFilters('2025-12-29', '0', '2026', 'all', today), false);
});

test('sorts bills by earliest due date without mutating the source list', () => {
  const bills = [
    { name: 'Later', dueDate: '2026-12-20' },
    { name: 'Soon', dueDate: '2026-12-12' },
    { name: 'Middle', dueDate: '2026-12-15' }
  ];

  assert.deepEqual(sortBillsByDueDate(bills).map((bill) => bill.name), ['Soon', 'Middle', 'Later']);
  assert.equal(bills[0].name, 'Later');
});

test('selects the earliest unpaid bill due within four days or already overdue', () => {
  const today = new Date(2026, 11, 11);
  const bills = [
    { id: 'later', dueDate: '2026-12-15', paid: false },
    { id: 'far', dueDate: '2026-12-16', paid: false },
    { id: 'paid', dueDate: '2026-12-10', paid: true },
    { id: 'overdue', dueDate: '2026-12-10', paid: false }
  ];

  assert.equal(getUrgentBill(bills, today)?.id, 'overdue');
  assert.equal(getUrgentBill(bills.filter((bill) => bill.id !== 'overdue'), today)?.id, 'later');
  assert.equal(getUrgentBill([{ id: 'today', dueDate: '2026-12-11', paid: false }], today)?.id, 'today');
  assert.equal(getUrgentBill([{ id: 'far', dueDate: '2026-12-16', paid: false }], today), null);
  assert.equal(getUrgentBill([{ dueDate: 'invalid', paid: false }], today), null);
  assert.equal(getCalendarDayDifference('2026-12-15', today), 4);
});

test('totals only savings-goal contributions made in the selected month', () => {
  assert.equal(calculateMonthlyGoalContributions([
    { amount: 1250, date: '2026-12-01' },
    { amount: 300, date: '2026-12-10' },
    { amount: 900, date: '2026-11-30' }
  ], '2026-12'), 1550);
});

test('groups trend values by both month and year', () => {
  const trend = calculateTrendData([
    { type: 'income', amount: 1000, date: '2025-12-10' },
    { type: 'income', amount: 2000, date: '2026-12-10' },
    { type: 'expense', amount: 250, date: '2026-12-05' }
  ], 2, new Date(2026, 11, 10));

  assert.deepEqual(trend.labels, ['Nov', 'Dec']);
  assert.deepEqual(trend.income, [0, 2000]);
  assert.deepEqual(trend.expenses, [0, 250]);
});

test('provides every month and a year range centered on the current year', () => {
  const options = getMonthSelectorOptions(new Date(2026, 11, 10));

  assert.deepEqual(options.months.map((month) => month.label), [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ]);
  assert.deepEqual(options.years, ['2021', '2022', '2023', '2024', '2025', '2026', '2027', '2028', '2029', '2030', '2031']);
});

test('matches transaction month, all months in the selected year, and the trailing six months', () => {
  const today = new Date(2026, 11, 10);

  assert.equal(matchesMonthSelection('2026-12-01', '11', '2026', today), true);
  assert.equal(matchesMonthSelection('2025-12-01', '11', '2026', today), false);
  assert.equal(matchesMonthSelection('2026-07-01', 'all', '2026', today), true);
  assert.equal(matchesMonthSelection('2025-12-01', 'all', '2026', today), false);
  assert.equal(matchesMonthSelection('2026-07-01', 'last6', '2026', today), true);
  assert.equal(matchesMonthSelection('2026-06-30', 'last6', '2026', today), false);
  assert.equal(matchesMonthSelection('2025-07-01', 'last6', '2025', today), true);
});

test('classifies spending case-insensitively and includes configured categories with no spending', () => {
  const result = classifyBudgetSpending(
    { Food: 500, Shopping: 200, Travel: 100 },
    { food: 300, SHOPPING: 250, transport: 50 }
  );

  assert.deepEqual(result, {
    within: [{ category: 'food', amount: 300 }, { category: 'travel', amount: 0 }],
    over: [{ category: 'shopping', amount: 250 }]
  });
});

test('totals income transactions for the selected month and excludes other months and expenses', () => {
  const totals = calculateMonthTotals([
    { type: 'income', amount: 12500, date: '2026-12-01' },
    { type: 'expense', amount: 300, date: '2026-12-02' },
    { type: 'income', amount: 5000, date: '2026-11-30' }
  ], '2026-12');

  assert.equal(totals.income, 12500);
  assert.equal(totals.expenses, 300);
  assert.equal(totals.incomeCount, 1);
  assert.equal(totals.expenseCount, 1);
});

test('defines budget categories as expense categories and excludes salary', () => {
  const budgetCategories = TRANSACTION_CATEGORIES
    .filter((category) => category.budgetable)
    .map((category) => category.value);

  assert.deepEqual(budgetCategories, [
    'food', 'travel', 'bills', 'rent', 'entertainment', 'shopping', 'subscriptions', 'general'
  ]);
  assert.equal(TRANSACTION_CATEGORIES.find((category) => category.value === 'salary').budgetable, false);
});
