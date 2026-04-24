import { useMemo } from 'react';
import { C, CAT_META } from '../tokens';
import { fmt, isCurrentMonth } from '../utils';
import { Card, StatCard, Badge } from './shared';
import type { Transaction, Category } from '../types';

interface BudgetConfig {
  category: Category;
  limit: number;
}

const DEFAULT_BUDGETS: BudgetConfig[] = [
  { category: 'Dining',        limit: 400  },
  { category: 'Entertainment', limit: 150  },
  { category: 'Transport',     limit: 200  },
  { category: 'Shopping',      limit: 300  },
  { category: 'Groceries',     limit: 500  },
  { category: 'Health',        limit: 150  },
  { category: 'Utilities',     limit: 300  },
  { category: 'Subscriptions', limit: 100  },
];

interface BudgetsProps {
  transactions: Transaction[];
}

export function Budgets({ transactions }: BudgetsProps) {
  const budgets = useMemo(() => {
    const monthlyTxs = transactions.filter((t) => isCurrentMonth(t.date) && t.amount < 0);
    const spentMap: Partial<Record<Category, number>> = {};
    monthlyTxs.forEach((t) => {
      spentMap[t.category] = (spentMap[t.category] ?? 0) + Math.abs(t.amount);
    });
    return DEFAULT_BUDGETS.map((b) => ({
      ...b,
      spent: spentMap[b.category] ?? 0,
      meta: CAT_META[b.category],
    }));
  }, [transactions]);

  const totalLimit = budgets.reduce((s, b) => s + b.limit, 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);
  const overallPct = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;

  const now = new Date();
  const monthLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }} className="fade-up">
      <div>
        <div style={{ fontSize: 24, fontWeight: 700 }}>Budgets</div>
        <div style={{ fontSize: 14, color: C.textMid, marginTop: 3 }}>
          {monthLabel} · {budgets.length} categories
        </div>
      </div>

      {/* Overview cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16 }}>
        <StatCard label="Total Budget"   value={fmt(totalLimit)}              icon="🎯" accent={C.blue}  sub="Monthly limit" />
        <StatCard label="Total Spent"    value={fmt(totalSpent)}              icon="💳" accent={C.red}   sub={`${overallPct.toFixed(1)}% of budget used`} />
        <StatCard label="Remaining"      value={fmt(totalLimit - totalSpent)} icon="✅" accent={C.green} sub="Available to spend" />
      </div>

      {/* Overall health bar */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div style={{ fontSize: 16, fontWeight: 700 }}>Overall Budget Health</div>
          <div style={{ fontSize: 14, fontWeight: 600, color: C.textMid }}>
            {overallPct.toFixed(1)}% used
          </div>
        </div>
        <div style={{ height: 10, background: C.border, borderRadius: 99, overflow: 'hidden', marginBottom: 10 }}>
          <div
            style={{
              height: '100%',
              width: `${Math.min(100, overallPct)}%`,
              background: `linear-gradient(90deg,${C.green},${C.blue})`,
              borderRadius: 99,
              transition: 'width 0.6s',
            }}
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: C.textLight }}>
          <span>Spent: {fmt(totalSpent)}</span>
          <span>Budget: {fmt(totalLimit)}</span>
        </div>
      </Card>

      {/* Category cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 16 }}>
        {budgets.map((b) => {
          const pct       = b.limit > 0 ? Math.min(100, (b.spent / b.limit) * 100) : 0;
          const barColor  = pct >= 100 ? C.red : pct >= 85 ? C.amber : C.green;
          const isWarn    = pct >= 85;

          return (
            <Card key={b.category} style={{ padding: '20px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 14,
                    background: b.meta.color + '18',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 22,
                  }}
                >
                  {b.meta.icon}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>{b.category}</div>
                  <div style={{ fontSize: 13, color: C.textLight, marginTop: 2 }}>
                    {fmt(b.spent)} of {fmt(b.limit)}
                  </div>
                </div>
                <div style={{ fontSize: 16, fontWeight: 700, color: barColor }}>
                  {pct.toFixed(0)}%
                </div>
              </div>
              <div style={{ height: 8, background: C.border, borderRadius: 99, overflow: 'hidden', marginBottom: 8 }}>
                <div
                  style={{
                    height: '100%',
                    width: `${pct}%`,
                    background: barColor,
                    borderRadius: 99,
                    transition: 'width 0.6s ease',
                  }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: 12, color: C.textLight }}>
                  {fmt(b.limit - b.spent)} remaining
                </div>
                {isWarn && (
                  <Badge
                    color={pct >= 100 ? C.red : C.amber}
                    bg={pct >= 100 ? C.redLight : C.amberLight}
                  >
                    {pct >= 100 ? 'Over budget' : 'Near limit'}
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
