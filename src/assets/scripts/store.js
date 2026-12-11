import { calculateMetrics, calculateTrendData } from './finance-utils.js';

(function (global) {
  const supabase = () => {
    if (!global.FinanceFlowSupabase) throw new Error('Supabase has not been configured.');
    return global.FinanceFlowSupabase;
  };

  const cache = {
    userId: null,
    profile: null,
    transactions: [],
    budgets: [],
    bills: [],
    goals: [],
    goalContributions: []
  };

  function throwIfError(error) {
    if (error) throw error;
  }

  function createId() {
    return global.crypto.randomUUID();
  }

  function toTransaction(row) {
    return {
      id: row.id,
      userId: row.user_id,
      desc: row.description,
      amount: Number(row.amount),
      type: row.type,
      category: row.category,
      date: row.transaction_date
    };
  }

  function toBill(row) {
    return { id: row.id, name: row.name, amount: Number(row.amount), dueDate: row.due_date, paid: row.paid };
  }

  function toGoal(row) {
    return {
      id: row.id,
      name: row.name,
      target: Number(row.target_amount),
      saved: Number(row.saved_amount)
    };
  }

  function toGoalContribution(row) {
    return {
      id: row.id,
      userId: row.user_id,
      goalId: row.goal_id,
      amount: Number(row.amount),
      date: row.contribution_date
    };
  }

  function toProfile(row) {
    return {
      id: row.id,
      name: row.full_name,
      dob: row.date_of_birth || '',
      phone: row.phone,
      address: row.address,
      city: row.city,
      state: row.state
    };
  }

  async function initialize(userId, force = false) {
    if (!force && cache.userId === userId) return;
    const client = supabase();
    const [transactions, budgets, bills, goals, goalContributions, profile] = await Promise.all([
      client.from('transactions').select('*').eq('user_id', userId).order('transaction_date', { ascending: false }),
      client.from('budgets').select('*').eq('user_id', userId),
      client.from('bills').select('*').eq('user_id', userId).order('due_date', { ascending: true }),
      client.from('goals').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
      client.from('goal_contributions').select('*').eq('user_id', userId).order('contribution_date', { ascending: false }),
      client.from('profiles').select('*').eq('id', userId).single()
    ]);

    [transactions, budgets, bills, goals, goalContributions, profile].forEach((result) => throwIfError(result.error));
    cache.userId = userId;
    cache.transactions = transactions.data.map(toTransaction);
    cache.budgets = budgets.data;
    cache.bills = bills.data.map(toBill);
    cache.goals = goals.data.map(toGoal);
    cache.goalContributions = goalContributions.data.map(toGoalContribution);
    cache.profile = toProfile(profile.data);
  }

  async function refresh(userId) {
    await initialize(userId, true);
  }

  function assertUser(userId) {
    if (!userId || userId !== cache.userId) throw new Error('The active user data is not loaded.');
  }

  function getTransactions(userId) {
    assertUser(userId);
    return [...cache.transactions];
  }

  function getBudgets(userId) {
    assertUser(userId);
    return Object.fromEntries(cache.budgets.map((item) => [item.category, Number(item.amount)]));
  }

  async function saveBudget(userId, category, amount) {
    assertUser(userId);
    const value = Number(amount);
    if (!category || !Number.isFinite(value) || value < 0) throw new Error('Enter a valid budget amount.');

    const { data, error } = await supabase()
      .from('budgets')
      .upsert({ user_id: userId, category, amount: value }, { onConflict: 'user_id,category' })
      .select()
      .single();
    throwIfError(error);
    cache.budgets = [...cache.budgets.filter((item) => item.category !== category), data];
    return getBudgets(userId);
  }

  function getBills(userId) {
    assertUser(userId);
    return cache.bills.map((bill) => ({ ...bill }));
  }

  async function saveBills(userId, items) {
    assertUser(userId);
    const previous = cache.bills;
    const next = items.map((bill) => ({
      id: bill.id || createId(),
      user_id: userId,
      name: String(bill.name || '').trim(),
      amount: Number(bill.amount),
      due_date: bill.dueDate,
      paid: Boolean(bill.paid)
    }));
    if (next.some((bill) => !bill.name || !Number.isFinite(bill.amount) || bill.amount <= 0 || !bill.due_date)) {
      throw new Error('Enter a valid bill name, amount, and due date.');
    }

    if (next.length) {
      const { error } = await supabase().from('bills').upsert(next);
      throwIfError(error);
    }
    const remaining = new Set(next.map((bill) => bill.id));
    const removedIds = previous.filter((bill) => !remaining.has(bill.id)).map((bill) => bill.id);
    if (removedIds.length) {
      const { error } = await supabase().from('bills').delete().eq('user_id', userId).in('id', removedIds);
      throwIfError(error);
    }
    cache.bills = next.map(toBill);
    return getBills(userId);
  }

  function getGoals(userId) {
    assertUser(userId);
    return cache.goals.map((goal) => ({ ...goal }));
  }

  function getGoalContributions(userId) {
    assertUser(userId);
    return cache.goalContributions.map((contribution) => ({ ...contribution }));
  }

  async function saveGoals(userId, items) {
    assertUser(userId);
    const previous = cache.goals;
    const next = items.map((goal) => ({
      id: goal.id || createId(),
      user_id: userId,
      name: String(goal.name || '').trim(),
      target_amount: Number(goal.target),
      saved_amount: Number(goal.saved)
    }));
    if (next.some((goal) => !goal.name || !Number.isFinite(goal.target_amount) || goal.target_amount <= 0 ||
      !Number.isFinite(goal.saved_amount) || goal.saved_amount < 0 || goal.saved_amount > goal.target_amount)) {
      throw new Error('Enter valid savings goal amounts.');
    }

    if (next.length) {
      const { error } = await supabase().from('goals').upsert(next);
      throwIfError(error);
    }
    const remaining = new Set(next.map((goal) => goal.id));
    const removedIds = previous.filter((goal) => !remaining.has(goal.id)).map((goal) => goal.id);
    if (removedIds.length) {
      const { error } = await supabase().from('goals').delete().eq('user_id', userId).in('id', removedIds);
      throwIfError(error);
      cache.goalContributions = cache.goalContributions.map((contribution) =>
        removedIds.includes(contribution.goalId) ? { ...contribution, goalId: null } : contribution
      );
    }
    cache.goals = next.map(toGoal);
    return getGoals(userId);
  }

  async function contributeToGoal(userId, goalId, amount) {
    assertUser(userId);
    const contributionAmount = Number(amount);
    if (!goalId || !Number.isFinite(contributionAmount) || contributionAmount <= 0) {
      throw new Error('Enter a valid contribution amount.');
    }
    const now = new Date();
    const contributionDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const { data, error } = await supabase().rpc('contribute_to_goal', {
      p_goal_id: goalId,
      p_amount: contributionAmount,
      p_contribution_date: contributionDate
    });
    throwIfError(error);
    if (!data?.goal || !data?.contribution) throw new Error('The savings contribution was not saved correctly.');

    const goal = toGoal(data.goal);
    const contribution = toGoalContribution(data.contribution);
    cache.goals = cache.goals.map((item) => item.id === goal.id ? goal : item);
    cache.goalContributions.unshift(contribution);
    return { goal, contribution };
  }

  function getProfile(userId) {
    assertUser(userId);
    return { ...cache.profile };
  }

  async function updateUserProfile(userId, name, dob, details = {}) {
    assertUser(userId);
    const fullName = String(name || '').trim();
    if (!fullName) throw new Error('Name is required.');

    const { data, error } = await supabase()
      .from('profiles')
      .update({
        full_name: fullName,
        date_of_birth: dob || null,
        phone: String(details.phone ?? cache.profile.phone),
        address: String(details.address ?? cache.profile.address),
        city: String(details.city ?? cache.profile.city),
        state: String(details.state ?? cache.profile.state),
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)
      .select()
      .single();
    throwIfError(error);
    cache.profile = toProfile(data);
    return { ...cache.profile };
  }

  async function addTransaction(tx) {
    assertUser(tx.userId);
    const description = String(tx.desc || '').trim();
    const amount = Number(tx.amount);
    if (!description || description.length > 200 || !Number.isFinite(amount) || amount <= 0) {
      throw new Error('Enter a valid description and amount.');
    }
    if (!['income', 'expense'].includes(tx.type)) throw new Error('Choose income or expense.');

    const { data, error } = await supabase()
      .from('transactions')
      .insert({
        user_id: tx.userId,
        description,
        amount,
        type: tx.type,
        category: String(tx.category || 'General').trim(),
        transaction_date: tx.date
      })
      .select()
      .single();
    throwIfError(error);
    const transaction = toTransaction(data);
    cache.transactions.unshift(transaction);
    return transaction;
  }

  async function deleteTransaction(id, userId) {
    assertUser(userId);
    const { error } = await supabase().from('transactions').delete().eq('id', id).eq('user_id', userId);
    throwIfError(error);
    cache.transactions = cache.transactions.filter((item) => item.id !== id);
    return getTransactions(userId);
  }

  function getMetrics(userId) {
    return calculateMetrics(getTransactions(userId));
  }

  function getTrendData(userId, monthCount = 6) {
    return calculateTrendData(getTransactions(userId), monthCount);
  }

  global.FinanceFlowStore = {
    createId,
    initialize,
    refresh,
    getTransactions,
    getBudgets,
    saveBudget,
    getBills,
    saveBills,
    getGoals,
    getGoalContributions,
    saveGoals,
    contributeToGoal,
    getProfile,
    updateUserProfile,
    addTransaction,
    deleteTransaction,
    getMetrics,
    getTrendData
  };
})(window);
