// ─── Categories ───────────────────────────────────────────────
const CATEGORIES = {
    income: [
        { name: 'Salary',      icon: '💰', color: '#10B981' },
        { name: 'Business',    icon: '💼', color: '#3B82F6' },
        { name: 'Investments', icon: '📈', color: '#8B5CF6' },
        { name: 'Freelance',   icon: '🧑‍💻', color: '#06B6D4' },
        { name: 'Other',       icon: '📁', color: '#6B7280' }
    ],
    expense: [
        { name: 'Food & Dining',    icon: '🍔', color: '#EF4444' },
        { name: 'Transportation',   icon: '🚗', color: '#F59E0B' },
        { name: 'Entertainment',    icon: '🎬', color: '#EC4899' },
        { name: 'Shopping',         icon: '🛒', color: '#8B5CF6' },
        { name: 'Bills & Utilities',icon: '📄', color: '#6366F1' },
        { name: 'Healthcare',       icon: '🏥', color: '#14B8A6' },
        { name: 'Education',        icon: '📚', color: '#06B6D4' },
        { name: 'Other',            icon: '📁', color: '#6B7280' }
    ]
};

// ─── State ────────────────────────────────────────────────────
let transactions  = [];
let currentType   = 'income';
let currentStrat  = 'conservative';
let currentFilter = 'all';
let expenseChart  = null;
let monthlyChart  = null;

// ─── Init ─────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    updateDateTime();
    setInterval(updateDateTime, 1000);
    document.getElementById('txDate').valueAsDate = new Date();
    loadCategories();
    // Initialise slider fill so it matches the default 50% value on first paint
    const sliderEl = document.getElementById('investSlider');
    const initFillPct = ((investSliderPct - 10) / 90) * 100;
    sliderEl.style.setProperty('--fill', initFillPct + '%');
    await fetchTransactions();
    bindNav();
    bindForm();
    bindStrategyBtns();   // also binds slider
    bindFilterBtns();
    document.getElementById('searchInput').addEventListener('input', displayFilteredTransactions);
    document.getElementById('viewAllLink').addEventListener('click', e => {
        e.preventDefault();
        switchPage('transactions');
    });
});

// ─── DateTime ─────────────────────────────────────────────────
function updateDateTime() {
    const now = new Date();
    const days   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    document.getElementById('currentDate').textContent =
        `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
    const h = now.getHours(), m = now.getMinutes();
    document.getElementById('currentTime').textContent =
        `${(h % 12 || 12)}:${String(m).padStart(2,'0')} ${h >= 12 ? 'pm' : 'am'}`;
}

// ─── Navigation ───────────────────────────────────────────────
function bindNav() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => switchPage(btn.dataset.page));
    });
}

function switchPage(pageId) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.page === pageId);
    });
    document.getElementById(pageId).classList.add('active');
    if (pageId === 'transactions') updateTransactionsPage();
}

// ─── API ──────────────────────────────────────────────────────
async function fetchTransactions() {
    const res = await fetch('/api/transactions');
    transactions = await res.json();
    updateAllData();
}

async function apiAddTransaction(data) {
    const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    });
    return res.json();
}

async function apiDelete(id) {
    await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
}

// ─── Form ─────────────────────────────────────────────────────
function bindForm() {
    document.getElementById('incomeBtn').addEventListener('click',  () => selectType('income'));
    document.getElementById('expenseBtn').addEventListener('click', () => selectType('expense'));
    document.getElementById('transactionForm').addEventListener('submit', handleSubmit);
}

function selectType(type) {
    currentType = type;
    document.getElementById('incomeBtn').classList.toggle('active', type === 'income');
    document.getElementById('expenseBtn').classList.toggle('active', type === 'expense');
    loadCategories();
}

function loadCategories() {
    const sel = document.getElementById('category');
    sel.innerHTML = '<option value="">Select category</option>';
    CATEGORIES[currentType].forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.name;
        opt.textContent = `${c.icon} ${c.name}`;
        sel.appendChild(opt);
    });
}

async function handleSubmit(e) {
    e.preventDefault();
    const dateRaw = document.getElementById('txDate').value;
    const [y, m, d] = dateRaw.split('-');
    const payload = {
        type:        currentType,
        description: document.getElementById('description').value,
        amount:      parseFloat(document.getElementById('amount').value),
        date:        `${d}-${m}-${y}`,
        category:    document.getElementById('category').value,
        note:        document.getElementById('note').value
    };
    const result = await apiAddTransaction(payload);
    transactions.unshift(result.transaction);
    document.getElementById('transactionForm').reset();
    document.getElementById('txDate').valueAsDate = new Date();
    selectType('income');
    updateAllData();
    showToast('Transaction added! ✅');
}

async function deleteTransaction(id) {
    if (!confirm('Delete this transaction?')) return;
    await apiDelete(id);
    transactions = transactions.filter(t => t.id !== id);
    updateAllData();
    if (document.getElementById('transactions').classList.contains('active')) {
        updateTransactionsPage();
    }
    showToast('Transaction deleted 🗑️');
}

// ─── Update All ───────────────────────────────────────────────
function updateAllData() {
    updateRecentTransactions();
    updateCharts();
    updateInvestmentSuggestions();
}

// ─── Recent Transactions ──────────────────────────────────────
function updateRecentTransactions() {
    const container = document.getElementById('recentTransactions');
    if (!transactions.length) {
        container.innerHTML = emptyState('💸', 'No transactions yet', 'Add your first transaction to get started');
        return;
    }
    container.innerHTML = transactions.slice(0, 5).map(txHTML).join('');
}

function txHTML(t) {
    return `
    <div class="tx-item">
        <div style="display:flex;align-items:center;flex:1">
            <div class="tx-icon ${t.type}">${t.type === 'income' ? '↑' : '↓'}</div>
            <div class="tx-info">
                <div class="tx-title">${escHtml(t.description)}<span class="cat-tag">${escHtml(t.category)}</span></div>
                <div class="tx-meta">📅 ${t.date}${t.note ? ' &nbsp;📝 ' + escHtml(t.note) : ''}</div>
            </div>
        </div>
        <div style="display:flex;align-items:center">
            <div class="tx-amount ${t.type}">${t.type === 'income' ? '+' : '-'}₹${fmt(t.amount)}</div>
            <button class="delete-btn" onclick="deleteTransaction('${t.id}')">🗑️</button>
        </div>
    </div>`;
}

// ─── Charts ───────────────────────────────────────────────────
function updateCharts() {
    updateExpenseChart();
    updateMonthlyChart();
}

function updateExpenseChart() {
    const wrap = document.getElementById('expenseChartWrap');
    const expenses = transactions.filter(t => t.type === 'expense');

    if (expenseChart) { expenseChart.destroy(); expenseChart = null; }

    if (!expenses.length) {
        wrap.innerHTML = emptyState('📊', 'No expense data yet', 'Add transactions to see breakdown');
        return;
    }

    wrap.innerHTML = '<canvas id="expenseChart"></canvas>';
    const ctx = document.getElementById('expenseChart').getContext('2d');
    const totals = {};
    expenses.forEach(t => totals[t.category] = (totals[t.category] || 0) + t.amount);
    const labels = Object.keys(totals);
    const data   = Object.values(totals);
    const colors = labels.map(l => {
        const c = CATEGORIES.expense.find(x => x.name === l);
        return c ? c.color : '#6B7280';
    });

    expenseChart = new Chart(ctx, {
        type: 'doughnut',
        data: { labels, datasets: [{ data, backgroundColor: colors, borderWidth: 0, hoverOffset: 8 }] },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: '#7a8ea8', padding: 10, font: { size: 11 } } },
                tooltip: { callbacks: { label: c => `${c.label}: ₹${fmt(c.parsed)}` } }
            }
        }
    });
}

function updateMonthlyChart() {
    const wrap = document.getElementById('monthlyChartWrap');

    if (monthlyChart) { monthlyChart.destroy(); monthlyChart = null; }

    if (!transactions.length) {
        wrap.innerHTML = emptyState('📈', 'No data available', 'Add transactions to see trends');
        return;
    }

    wrap.innerHTML = '<canvas id="monthlyChart"></canvas>';
    const ctx = document.getElementById('monthlyChart').getContext('2d');

    // Build last 6 months (including current)
    const now = new Date();
    const months = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        months.push({
            key: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'),
            label: d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }),
            income: 0, expense: 0
        });
    }

    // Aggregate transactions into months (date format DD-MM-YYYY)
    transactions.forEach(function(t) {
        var parts = t.date.split('-');
        var txKey;
        if (parts.length === 3 && parts[2].length === 4) {
            txKey = parts[2] + '-' + parts[1]; // DD-MM-YYYY -> YYYY-MM
        } else if (parts.length === 3) {
            txKey = parts[0] + '-' + parts[1]; // YYYY-MM-DD -> YYYY-MM
        } else { return; }
        var m = months.find(function(x) { return x.key === txKey; });
        if (m) m[t.type] += t.amount;
    });

    monthlyChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: months.map(function(m) { return m.label; }),
            datasets: [
                {
                    label: 'Income',
                    data: months.map(function(m) { return m.income; }),
                    backgroundColor: 'rgba(16,185,129,0.15)',
                    borderColor: '#10b981',
                    borderWidth: 2,
                    pointBackgroundColor: '#10b981',
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    fill: true,
                    tension: 0.4
                },
                {
                    label: 'Expense',
                    data: months.map(function(m) { return m.expense; }),
                    backgroundColor: 'rgba(239,68,68,0.15)',
                    borderColor: '#ef4444',
                    borderWidth: 2,
                    pointBackgroundColor: '#ef4444',
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    fill: true,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: '#7a8ea8', padding: 14, font: { size: 11 }, usePointStyle: true, pointStyleWidth: 10 }
                },
                tooltip: {
                    backgroundColor: '#0d1d33',
                    borderColor: '#1e3050',
                    borderWidth: 1,
                    callbacks: { label: function(c) { return ' ' + c.dataset.label + ': \u20B9' + fmt(c.parsed.y); } }
                }
            },
            scales: {
                y: {
                    grid: { color: 'rgba(30,48,80,0.6)' },
                    ticks: { color: '#7a8ea8', callback: function(v) { return v >= 1000 ? '\u20B9' + (v/1000).toFixed(0) + 'k' : '\u20B9' + v; } },
                    beginAtZero: true
                },
                x: {
                    grid: { display: false },
                    ticks: { color: '#7a8ea8' }
                }
            }
        }
    });
}

// ─── Investment Suggestions ───────────────────────────────────
let investSliderPct = 50;

const INVEST_DATA = {
    conservative: {
        defaultPct: 50,
        color: '#10b981',
        cards: [
            {
                icon: '🏛️', name: 'PPF',
                tag: 'TAX SAVER', tagColor: '#10b981',
                desc: 'Public Provident Fund — govt-backed, tax-free returns under 80C.',
                pct: 30,
                returns: '7.1% p.a.', risk: 'Very Low', riskColor: '#10b981',
                liquidity: '15 yr lock-in', minInvest: '₹500/yr'
            },
            {
                icon: '🏦', name: 'Fixed Deposit',
                tag: 'SAFE', tagColor: '#06b6d4',
                desc: 'Bank FDs — safe, guaranteed returns. Consider SBI/HDFC senior rates.',
                pct: 25,
                returns: '7-8% p.a.', risk: 'Very Low', riskColor: '#10b981',
                liquidity: 'Flexible', minInvest: '₹1,000'
            },
            {
                icon: '📄', name: 'Debt Mutual Fund',
                tag: 'LIQUID', tagColor: '#8b5cf6',
                desc: 'Low-risk MFs investing in bonds & govt securities. Better than FD post-tax.',
                pct: 25,
                returns: '6-9% p.a.', risk: 'Low', riskColor: '#06b6d4',
                liquidity: 'T+1 day', minInvest: '₹500 SIP'
            },
            {
                icon: '🥇', name: 'Digital Gold / SGBs',
                tag: 'INFLATION HEDGE', tagColor: '#f59e0b',
                desc: 'Sovereign Gold Bonds — earn 2.5% interest + gold price appreciation. Zero making charges.',
                pct: 20,
                returns: '8-13% p.a.', risk: 'Low-Med', riskColor: '#f59e0b',
                liquidity: '5-8 yr', minInvest: '₹5,000'
            }
        ]
    },
    moderate: {
        defaultPct: 70,
        color: '#f59e0b',
        cards: [
            {
                icon: '📊', name: 'Nifty 50 Index Fund',
                tag: 'PASSIVE', tagColor: '#06b6d4',
                desc: 'Low-cost index funds tracking top 50 Indian companies. Best for long-term wealth.',
                pct: 35,
                returns: '10-12% p.a.', risk: 'Medium', riskColor: '#f59e0b',
                liquidity: 'T+1 day', minInvest: '₹100 SIP'
            },
            {
                icon: '⚖️', name: 'Balanced / Hybrid Fund',
                tag: 'DIVERSIFIED', tagColor: '#8b5cf6',
                desc: 'Auto-rebalanced mix of equity & debt. Ideal for moderate risk appetite.',
                pct: 25,
                returns: '9-11% p.a.', risk: 'Medium', riskColor: '#f59e0b',
                liquidity: 'T+1 day', minInvest: '₹500 SIP'
            },
            {
                icon: '🏛️', name: 'NPS / Corporate Bonds',
                tag: 'TAX SAVER', tagColor: '#10b981',
                desc: 'NPS Tier-1 for retirement savings with extra ₹50k deduction under 80CCD.',
                pct: 25,
                returns: '8-10% p.a.', risk: 'Low', riskColor: '#06b6d4',
                liquidity: 'Lock till 60', minInvest: '₹500/yr'
            },
            {
                icon: '🥇', name: 'Gold ETF',
                tag: 'INFLATION HEDGE', tagColor: '#f59e0b',
                desc: 'Trade gold on exchange without physical holding. ~8% long-term returns.',
                pct: 15,
                returns: '8-10% p.a.', risk: 'Low-Med', riskColor: '#f59e0b',
                liquidity: 'Same day', minInvest: '₹1 unit'
            }
        ]
    },
    aggressive: {
        defaultPct: 90,
        color: '#ef4444',
        cards: [
            {
                icon: '🚀', name: 'Small / Mid-cap Funds',
                tag: 'HIGH GROWTH', tagColor: '#ef4444',
                desc: 'High growth potential targeting emerging companies. Best for 5+ year horizon.',
                pct: 40,
                returns: '14-18% p.a.', risk: 'High', riskColor: '#ef4444',
                liquidity: 'T+1 day', minInvest: '₹500 SIP'
            },
            {
                icon: '💹', name: 'Direct Stocks (NSE/BSE)',
                tag: 'EQUITY', tagColor: '#ec4899',
                desc: 'Hand-picked blue-chip + growth stocks. Requires research & discipline.',
                pct: 30,
                returns: '12-20% p.a.', risk: 'High', riskColor: '#ef4444',
                liquidity: 'T+1 day', minInvest: '1 share'
            },
            {
                icon: '🌐', name: 'US / International Funds',
                tag: 'GLOBAL', tagColor: '#06b6d4',
                desc: 'Invest in NASDAQ / S&P500 via Indian feeder funds. USD diversification.',
                pct: 20,
                returns: '10-15% p.a.', risk: 'Medium', riskColor: '#f59e0b',
                liquidity: 'T+2 days', minInvest: '₹100 SIP'
            },
            {
                icon: '🔮', name: 'Crypto (BTC / ETH)',
                tag: 'SPECULATIVE', tagColor: '#9333ea',
                desc: 'Highly volatile digital assets. Only allocate what you can afford to lose.',
                pct: 10,
                returns: 'Variable', risk: 'Very High', riskColor: '#9333ea',
                liquidity: '24/7', minInvest: '₹100'
            }
        ]
    }
};

function updateInvestmentSuggestions() {
    const income  = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const surplus = Math.max(0, income - expense);
    renderStrategy(currentStrat, surplus);
}

function bindStrategyBtns() {
    document.querySelectorAll('.strategy-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentStrat = btn.dataset.strategy;
            // Set slider to strategy default
            const cfg = INVEST_DATA[currentStrat];
            investSliderPct = cfg.defaultPct;
            document.getElementById('investSlider').value = investSliderPct;
            updateInvestmentSuggestions();
        });
    });

    const slider = document.getElementById('investSlider');
    slider.addEventListener('input', () => {
        investSliderPct = parseInt(slider.value);
        updateInvestmentSuggestions();
    });
}

function renderStrategy(strategy, surplus) {
    const cfg   = INVEST_DATA[strategy];
    const total = Math.round(surplus * investSliderPct / 100);

    // Sync slider thumb position
    document.getElementById('investSlider').value = investSliderPct;

    // Update strategy buttons
    document.querySelectorAll('.strategy-btn').forEach(b => {
        b.classList.remove('active');
        if (b.dataset.strategy === strategy) b.classList.add('active');
    });

    // Update header
    document.getElementById('investmentAmount').textContent   = '₹' + fmt(surplus);
    document.getElementById('strategyPercentage').textContent = investSliderPct + '%';
    document.getElementById('strategyAmount').textContent     = '₹' + fmt(total);

    // Update slider colour accent via CSS var
    const pct = ((investSliderPct - 10) / 90) * 100;
    document.getElementById('investSlider').style.setProperty('--fill', pct + '%');

    const grid = document.getElementById('investCards');

    if (surplus <= 0) {
        grid.innerHTML = `
            <div style="grid-column:1/-1;text-align:center;padding:40px 0;color:#7a8ea8">
                <div style="font-size:40px;margin-bottom:12px">📉</div>
                <p style="font-size:14px">Add income transactions to see your investable surplus and personalised suggestions.</p>
            </div>`;
        return;
    }

    grid.innerHTML = cfg.cards.map(c => {
        const alloc = Math.round(total * c.pct / 100);
        const barW  = c.pct + '%';
        return `
        <div class="icard" style="--accent:${cfg.color}">
            <div class="icard-top">
                <div class="icard-icon">${c.icon}</div>
                <span class="icard-tag" style="color:${c.tagColor};border-color:${c.tagColor}">${c.tag}</span>
            </div>
            <div class="icard-name">${c.name}</div>
            <div class="icard-desc">${c.desc}</div>
            <div class="icard-stats">
                <div class="icard-stat">
                    <div class="icard-stat-label">EST. RETURNS</div>
                    <div class="icard-stat-value" style="color:#f59e0b">${c.returns}</div>
                </div>
                <div class="icard-stat">
                    <div class="icard-stat-label">RISK LEVEL</div>
                    <div class="icard-stat-value" style="color:${c.riskColor}">${c.risk}</div>
                </div>
                <div class="icard-stat">
                    <div class="icard-stat-label">LIQUIDITY</div>
                    <div class="icard-stat-value">${c.liquidity}</div>
                </div>
                <div class="icard-stat">
                    <div class="icard-stat-label">MIN. INVEST</div>
                    <div class="icard-stat-value">${c.minInvest}</div>
                </div>
            </div>
            <div class="icard-footer">
                <span class="icard-alloc-label">${c.pct}% allocation</span>
                <div class="icard-bar-wrap"><div class="icard-bar" style="width:${barW};background:${cfg.color}"></div></div>
                <span class="icard-alloc-amt" style="color:#f59e0b">₹${fmt(alloc)}</span>
            </div>
        </div>`;
    }).join('');
}

// ─── Transactions Page ────────────────────────────────────────
function updateTransactionsPage() {
    const income  = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const balance = income - expense;
    document.getElementById('totalIncome').textContent  = '₹' + fmt(income);
    document.getElementById('totalExpense').textContent = '₹' + fmt(expense);
    const nb = document.getElementById('netBalance');
    nb.textContent  = '₹' + fmt(balance);
    nb.style.color  = balance >= 0 ? '#10b981' : '#ef4444';
    displayFilteredTransactions();
}

function bindFilterBtns() {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentFilter = btn.dataset.filter;
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            displayFilteredTransactions();
        });
    });
}

function displayFilteredTransactions() {
    const term = (document.getElementById('searchInput').value || '').toLowerCase();
    let filtered = transactions;
    if (currentFilter !== 'all') filtered = filtered.filter(t => t.type === currentFilter);
    if (term) filtered = filtered.filter(t =>
        t.description.toLowerCase().includes(term) || t.category.toLowerCase().includes(term)
    );
    const container = document.getElementById('allTransactions');
    if (!filtered.length) {
        container.innerHTML = emptyState('🔍', 'No transactions found', 'Try adjusting your filters or search');
        return;
    }
    container.innerHTML = filtered.map(txHTML).join('');
}

// ─── Helpers ──────────────────────────────────────────────────
function fmt(n)     { return Number(n).toLocaleString('en-IN', { maximumFractionDigits: 0 }); }
function escHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function emptyState(icon, title, sub) {
    return `<div class="empty-state"><div class="empty-state-icon">${icon}</div><p>${title}</p><p style="font-size:12px;color:#6b7280">${sub}</p></div>`;
}

function showToast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2800);
}

// ─── Budget & Goals ───────────────────────────────────────────
let budgets = JSON.parse(localStorage.getItem('zd_budgets') || '{}');

function saveBudgets() {
    localStorage.setItem('zd_budgets', JSON.stringify(budgets));
}

function addBudget() {
    const cat   = document.getElementById('budgetCategory').value;
    const limit = parseFloat(document.getElementById('budgetLimit').value);
    if (!cat)         { showToast('Please select a category ⚠️'); return; }
    if (!limit || limit <= 0) { showToast('Please enter a valid limit ⚠️'); return; }
    budgets[cat] = limit;
    saveBudgets();
    document.getElementById('budgetCategory').value = '';
    document.getElementById('budgetLimit').value    = '';
    renderBudgets();
    showToast('Budget set! 🎯');
}

function renderBudgets() {
    const container = document.getElementById('budgetList');
    if (!container) return;

    // Compute spending per category from current transactions
    const spent = {};
    transactions.filter(t => t.type === 'expense').forEach(t => {
        spent[t.category] = (spent[t.category] || 0) + t.amount;
    });

    const keys = Object.keys(budgets);
    if (!keys.length) {
        container.innerHTML = emptyState('🎯', 'No budgets set yet', 'Use the form above to set a monthly limit per category');
        document.getElementById('budgetTotal').textContent     = '₹0';
        document.getElementById('budgetSpent').textContent     = '₹0';
        document.getElementById('budgetRemaining').textContent = '₹0';
        return;
    }

    let totalBudget = 0, totalSpent = 0;
    container.innerHTML = keys.map(cat => {
        const limit   = budgets[cat];
        const used    = spent[cat] || 0;
        const pct     = Math.min(100, Math.round((used / limit) * 100));
        const over    = used > limit;
        const barColor = pct >= 90 ? '#ef4444' : pct >= 65 ? '#f59e0b' : '#10b981';
        totalBudget  += limit;
        totalSpent   += used;
        return `
        <div class="budget-row">
            <div class="budget-row-top">
                <span class="budget-cat">${escHtml(cat)}</span>
                <span class="budget-amounts">
                    <span style="color:${over ? '#ef4444' : '#7a8ea8'}">₹${fmt(used)}</span>
                    <span style="color:#4a5568"> / </span>
                    <span style="color:#e8edf5">₹${fmt(limit)}</span>
                    ${over ? '<span class="budget-over-tag">OVER</span>' : ''}
                </span>
            </div>
            <div class="budget-bar-wrap">
                <div class="budget-bar" style="width:${pct}%;background:${barColor}"></div>
            </div>
            <div class="budget-row-meta">
                <span style="color:${barColor};font-size:12px">${pct}% used</span>
                <button class="budget-del-btn" onclick="deleteBudget('${escHtml(cat)}')">✕ Remove</button>
            </div>
        </div>`;
    }).join('');

    const remaining = totalBudget - totalSpent;
    document.getElementById('budgetTotal').textContent = '₹' + fmt(totalBudget);
    document.getElementById('budgetSpent').textContent = '₹' + fmt(totalSpent);
    const remEl = document.getElementById('budgetRemaining');
    remEl.textContent = '₹' + fmt(Math.abs(remaining));
    remEl.style.color = remaining >= 0 ? '#10b981' : '#ef4444';
}

function deleteBudget(cat) {
    delete budgets[cat];
    saveBudgets();
    renderBudgets();
    showToast('Budget removed 🗑️');
}

// Re-render budgets whenever transactions change so progress bars stay live
const _origUpdateAllData = updateAllData;
// Patch updateAllData to also refresh budgets
function updateAllData() {
    updateRecentTransactions();
    updateCharts();
    updateInvestmentSuggestions();
    renderBudgets();
}

// Render on nav switch
const _origSwitchPage = switchPage;
function switchPage(pageId) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.page === pageId);
    });
    document.getElementById(pageId).classList.add('active');
    if (pageId === 'transactions') updateTransactionsPage();
    if (pageId === 'budget')       renderBudgets();
}
