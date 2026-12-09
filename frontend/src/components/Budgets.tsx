import { useEffect, useMemo, useState } from 'react';
import { Icon } from './Icon';
import { api } from '../api/client';
import { C, CAT_META, FONT, ink } from '../tokens';
import { fmt, isInMonth, latestMonth, mainCurrency, monthLabel as labelFor } from '../utils';
import { Card, StatCard, Badge } from './shared';
import { pageTitle, pageSub, cardTitle } from '../textStyles';
import type { Transaction, Category, Budget } from '../types';

type BudgetConfig = Budget;

// Defaults shown until the user saves their own limit for a category.
const FALLBACK_BUDGETS: BudgetConfig[] = [
  { category: 'Dining',        limit: 400  },
  { category: 'Entertainment', limit: 150  },
  { category: 'Transport',     limit: 200  },
  { category: 'Shopping',      limit: 300  },
  { category: 'Groceries',     limit: 500  },
  { category: 'Health',        limit: 150  },
  { category: 'Utilities',     limit: 300  },
  { category: 'Subscriptions', limit: 100  },
];

function mergeSaved(saved: BudgetConfig[]): BudgetConfig[] {
  const byCategory = new Map(saved.map((b) => [b.category, b.limit]));
  return FALLBACK_BUDGETS.map((b) => ({ ...b, limit: byCategory.get(b.category) ?? b.limit }));
}

interface BudgetsProps {
  transactions: Transaction[];
}

export function Budgets({ transactions }: BudgetsProps) {
  const currency = mainCurrency(transactions);
  const month = latestMonth(transactions);
  const money = (n: number) => fmt(n, currency);
  const [configs, setConfigs] = useState<BudgetConfig[]>(FALLBACK_BUDGETS);
  const [editing, setEditing] = useState<Category | null>(null);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    let active = true;
    api.getBudgets()
      .then((saved) => { if (active) setConfigs(mergeSaved(saved)); })
      .catch(() => { /* keep defaults if the API is unreachable */ });
    return () => { active = false; };
  }, []);

  const budgets = useMemo(() => {
    const monthlyTxs = transactions.filter(
      (t) => isInMonth(t.date, month) && t.amount < 0 && (t.currency ?? 'USD') === currency,
    );
    const spentMap: Partial<Record<Category, number>> = {};
    monthlyTxs.forEach((t) => {
      spentMap[t.category] = (spentMap[t.category] ?? 0) + Math.abs(t.amount);
    });
    return configs.map((b) => ({
      ...b,
      spent: spentMap[b.category] ?? 0,
      meta: CAT_META[b.category],
    }));
  }, [transactions, configs, month, currency]);

  const totalLimit = budgets.reduce((s, b) => s + b.limit, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);
  const overallPct = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;

  const monthLabel = labelFor(month);

  const startEdit = (cat: Category, currentLimit: number) => {
    setEditing(cat);
    setDraft(String(currentLimit));
  };

  const saveEdit = (cat: Category) => {
    const val = parseFloat(draft);
    if (!isNaN(val) && val >= 0) {
      const previous = configs;
      setConfigs(configs.map((c) => c.category === cat ? { ...c, limit: val } : c));
      api.putBudget(cat, val).catch(() => setConfigs(previous));
    }
    setEditing(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 1320 }} className="fade-up">
      <div style={{ paddingBottom: 8 }}>
        <div style={pageTitle}>Budgets</div>
        <div style={pageSub}>
          {monthLabel} · {budgets.length} categories
        </div>
      </div>

      {/* Overview cards */}
      <div className="stat-grid" style={{ display: 'grid', gap: 16 }}>
        <StatCard label="Total budget"   value={money(totalLimit)}              icon="target" accent={C.blue}  sub="Monthly limit" />
        <StatCard label="Total spent"    value={money(totalSpent)}              icon="card" accent={C.red}   sub={`${overallPct.toFixed(1)}% of budget used`} />
        {totalSpent > totalLimit
          ? <StatCard label="Over budget" value={money(totalSpent - totalLimit)} icon="alert" accent={C.red} sub="Above your total limit" />
          : <StatCard label="Left to spend" value={money(totalLimit - totalSpent)} icon="check" accent={C.green} sub="Until your total limit" />}
      </div>

      {/* Overall health bar */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={cardTitle}>All categories</div>
          <div style={{ fontSize: 14, fontWeight: 600, color: C.textMid }}>
            {overallPct.toFixed(1)}% used
          </div>
        </div>
        <div style={{ height: 10, background: C.border, borderRadius: 99, overflow: 'hidden', marginBottom: 10 }}>
          <div
            style={{
              height: '100%',
              width: `${Math.min(100, overallPct)}%`,
              background: overallPct > 100 ? C.red : overallPct >= 85 ? C.amber : C.brand,
              borderRadius: 99,
            }}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: C.textLight }}>
          <span>Spent: {money(totalSpent)}</span>
          <span>Budget: {money(totalLimit)}</span>
        </div>
      </Card>

      {/* Category cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))', gap: 16 }}>
        {budgets.map((b) => {
          const pct      = b.limit > 0 ? (b.spent / b.limit) * 100 : 0;
          const isOver   = b.spent > b.limit;
          const barColor = isOver ? C.red : pct >= 85 ? C.amber : C.green;
          const isWarn   = pct >= 85;
          const isEditingThis = editing === b.category;

          return (
            <Card key={b.category} style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
                <div
                  style={{
                    width: 42, height: 42, borderRadius: 13,
                    background: b.meta.color + '1f',
                    boxShadow: `inset 0 0 0 1px ${b.meta.color}26`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                >
                  <Icon name={b.meta.icon} size={19} color={ink(b.meta.color)} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 15, fontWeight: 600, color: C.text }}>{b.category}</div>
                  <div style={{ fontSize: 13, color: C.textLight, marginTop: 2 }}>
                    {money(b.spent)} of{' '}
                    {isEditingThis ? (
                      <input
                        autoFocus
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit(b.category);
                          if (e.key === 'Escape') setEditing(null);
                        }}
                        onBlur={() => saveEdit(b.category)}
                        className="field"
                        style={{ width: 80, padding: '3px 8px', borderRadius: 7, fontSize: 13, display: 'inline-block' }}
                      />
                    ) : (
                      <button
                        onClick={() => startEdit(b.category, b.limit)}
                        title="Click to edit limit"
                        style={{
                          background: 'none', border: 'none', padding: 0,
                          fontSize: 13, color: C.textMid, cursor: 'pointer',
                          textDecoration: 'underline dotted', textUnderlineOffset: 3,
                        }}
                      >
                        {money(b.limit)}
                      </button>
                    )}
                  </div>
                </div>
                <div style={{ fontFamily: FONT.display, fontSize: 18, fontWeight: 600, letterSpacing: '-0.02em', color: ink(barColor) }}>
                  {pct.toFixed(0)}%
                </div>
              </div>
              <div style={{ height: 8, background: C.border, borderRadius: 99, overflow: 'hidden', marginBottom: 8 }}>
                <div
                  style={{
                    height: '100%',
                    width: `${Math.min(100, pct)}%`,
                    background: barColor,
                    borderRadius: 99,
                  }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: 12, color: C.textLight }}>
                  {isOver ? `${money(b.spent - b.limit)} over` : `${money(b.limit - b.spent)} left`}
                </div>
                {isWarn && (
                  <Badge
                    color={isOver ? C.red : C.amber}
                    bg={isOver ? C.redLight : C.amberLight}
                  >
                    {isOver ? 'Over budget' : 'Near limit'}
                  </Badge>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
