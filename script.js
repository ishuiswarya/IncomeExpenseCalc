// script.js
// Simple Income/Expense Tracker with localStorage and CRUD operations

const STORAGE_KEY = 'ie_transactions_v1';

let transactions = [];
let editingId = null;

// DOM refs
const totalIncomeEl = document.getElementById('totalIncome');
const totalExpensesEl = document.getElementById('totalExpenses');
const balanceEl = document.getElementById('balance');

const form = document.getElementById('transactionForm');
const descriptionInput = document.getElementById('description');
const amountInput = document.getElementById('amount');
const saveBtn = document.getElementById('saveBtn');
const resetBtn = document.getElementById('resetBtn');

const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistory');

const filterRadios = document.querySelectorAll('input[name="filter"]');

// --- Utilities ---
function formatCurrency(num) {
  const n = Number(num) || 0;
  return n.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2,8);
}

// --- Storage ---
function saveToStorage() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions));
}

function loadFromStorage() {
  const raw = localStorage.getItem(STORAGE_KEY);
  try {
    transactions = raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Failed to parse storage, clearing it.', e);
    transactions = [];
    localStorage.removeItem(STORAGE_KEY);
  }
}

// --- Rendering ---
function calculateTotals(list) {
  let income = 0, expenses = 0;
  for (const t of list) {
    if (t.type === 'income') income += Number(t.amount);
    else expenses += Math.abs(Number(t.amount));
  }
  return { income, expenses, balance: income - expenses };
}

function renderSummary(list) {
  const { income, expenses, balance } = calculateTotals(list);
  totalIncomeEl.textContent = formatCurrency(income);
  totalExpensesEl.textContent = formatCurrency(expenses);
  balanceEl.textContent = formatCurrency(balance);
}

function createHistoryItemEl(tx) {
  const li = document.createElement('li');
  li.className = 'history-item';
  li.dataset.id = tx.id;

  li.innerHTML = `
    <div class="item-left">
      <div class="type-pill ${tx.type === 'income' ? 'type-income' : 'type-expense'}">
        ${tx.type === 'income' ? '+' : '-'}
      </div>
      <div>
        <div class="item-desc">${escapeHtml(tx.description || '(no description)')}</div>
        <div class="item-meta">${new Date(tx.createdAt).toLocaleString()} • ${tx.type}</div>
      </div>
    </div>
    <div class="item-right">
      <div style="text-align:right; margin-bottom:6px; font-weight:800;">
        ${tx.type==='income' ? '' : '-'}${formatCurrency(Math.abs(tx.amount))}
      </div>
      <div class="item-actions">
        <button class="icon-btn edit" title="Edit">✏️</button>
        <button class="icon-btn delete" title="Delete">🗑️</button>
      </div>
    </div>
  `;

  // attach handlers
  li.querySelector('.icon-btn.edit').addEventListener('click', () => startEdit(tx.id));
  li.querySelector('.icon-btn.delete').addEventListener('click', () => removeTransaction(tx.id));

  return li;
}

function renderHistory(filter = 'all') {
  historyList.innerHTML = '';
  const list = transactions
    .slice()
    .sort((a,b) => b.createdAt - a.createdAt)
    .filter(t => filter === 'all' ? true : t.type === filter);

  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.style.padding = '18px';
    empty.style.color = '#6b7280';
    empty.textContent = 'No entries yet. Add some transactions!';
    historyList.appendChild(empty);
    return;
  }

  for (const t of list) {
    historyList.appendChild(createHistoryItemEl(t));
  }
}

// simple HTML escaping
function escapeHtml(text) {
  return (text + '')
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// update full UI
function refreshUI() {
  const filter = document.querySelector('input[name="filter"]:checked').value;
  renderHistory(filter);
  renderSummary(transactions);
}

// --- CRUD operations ---
function addTransaction({ description, amount, type }) {
  const tx = {
    id: uid(),
    description: description.trim(),
    amount: Number(amount),
    type,
    createdAt: Date.now()
  };
  transactions.push(tx);
  saveToStorage();
  refreshUI();
}

function updateTransaction(id, { description, amount, type }) {
  const idx = transactions.findIndex(t => t.id === id);
  if (idx === -1) return false;
  transactions[idx] = {
    ...transactions[idx],
    description: description.trim(),
    amount: Number(amount),
    type
  };
  saveToStorage();
  refreshUI();
  return true;
}

function removeTransaction(id) {
  if (!confirm('Delete this transaction?')) return;
  transactions = transactions.filter(t => t.id !== id);
  saveToStorage();
  if (editingId === id) cancelEdit();
  refreshUI();
}

function clearAll() {
  if (!confirm('Clear ALL transactions? This cannot be undone.')) return;
  transactions = [];
  saveToStorage();
  refreshUI();
}

// --- Edit / Form logic ---
function startEdit(id) {
  const tx = transactions.find(t => t.id === id);
  if (!tx) return;
  editingId = id;
  document.getElementById('formTitle').textContent = 'Edit Transaction';
  saveBtn.textContent = 'Update Transaction';
  descriptionInput.value = tx.description;
  amountInput.value = tx.amount;
  const typeRadio = Array.from(document.getElementsByName('type')).find(r => r.value === tx.type);
  if (typeRadio) typeRadio.checked = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEdit() {
  editingId = null;
  document.getElementById('formTitle').textContent = 'New Transaction';
  saveBtn.textContent = 'Add Transaction';
  form.reset();
}

// --- Form submit ---
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const description = descriptionInput.value.trim();
  const amount = amountInput.value;
  const type = document.querySelector('input[name="type"]:checked').value;

  if (description === '' || amount === '' || isNaN(Number(amount))) {
    alert('Please fill valid description and amount.');
    return;
  }

  if (editingId) {
    updateTransaction(editingId, { description, amount: Number(amount), type });
    cancelEdit();
  } else {
    addTransaction({ description, amount: Number(amount), type });
    form.reset();
  }
});

// reset fields button
resetBtn.addEventListener('click', () => {
  cancelEdit();
  form.reset();
});

// clear history
clearHistoryBtn.addEventListener('click', clearAll);

// filtering
filterRadios.forEach(radio => {
  radio.addEventListener('change', refreshUI);
});

// initialize
function init() {
  loadFromStorage();
  refreshUI();
}

init();