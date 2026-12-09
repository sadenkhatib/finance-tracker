import { C, CAT_META } from '../tokens';
import { fmt, fmtDate, isInMonth, groupByMonth, latestMonth, mainCurrency, monthLabel as labelFor } from '../utils';
import { Card, Badge, StatCard, EmptyState, UploadButton } from './shared';
import { BarChart, Donut } from './Charts';
import { InsightChips } from './InsightChips';
import { RecurringCard } from './RecurringCard';
import type { AnalyticsData, Transaction } from '../types';

interface DashboardProps {
  transactions: Transaction[];
  analytics: AnalyticsData | null;
  onAdd: () => void;
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
  onViewAll: () => void;
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function Dashboard({ transactions: all, analytics, onAdd, onUpload, uploading, onViewAll }: DashboardProps) {
  // Report on the latest month in the data, in the user's main currency.
  const currency = mainCurrency(all);
  const transactions = all.filter((t) => (t.currency ?? 'USD') === currency);
  const month = latestMonth(transactions);
  const money = (n: number) => fmt(n, currency);
  const monthlyTxs = transactions.filter((t) => isInMonth(t.date, month));
  const income  = monthlyTxs.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const expense = monthlyTxs.filter((t) => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);
  const balance = transactions.reduce((s, t) => s + t.amount, 0);
  const savings = income - expense;

  const byCat: Record<string, number> = {};
  monthlyTxs.filter((t) => t.amount < 0).forEach((t) => {
    byCat[t.category] = (byCat[t.category] ?? 0) + Math.abs(t.amount);
  });
  const catBreakdown = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const donutSegs = catBreakdown.map(([cat, val]) => ({
    label: cat,
    val,
    color: CAT_META[cat as keyof typeof CAT_META]?.color ?? C.textLight,
  }));

  const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  const monthlyData = groupByMonth(transactions, month);
  const monthLabel = labelFor(month);

  if (all.length === 0) {
    return (
      <div className="fade-up">
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontSize: 24, fontWeight: 700, color: C.text }}>{greeting()} 👋</div>
          <div style={{ fontSize: 14, color: C.textMid, marginTop: 3 }}>
            Welcome to Clarity — your personal finance dashboard
          </div>
        </div>
        <Card>
          <EmptyState onUpload={onUpload} uploading={uploading} />
        </Card>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }} className="fade-up">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 24, fontWeight: 700, color: C.text }}>{greeting()} 👋</div>
          <div style={{ fontSize: 14, color: C.textMid, marginTop: 3 }}>
            Here's your financial overview for {monthLabel}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <UploadButton onUpload={onUpload} uploading={uploading} />
          <button
            onClick={onAdd}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '11px 20px',
              borderRadius: 12,
              border: 'none',
              background: C.brand,
              color: '#fff',
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            <span style={{ fontSize: 18 }}>＋</span> Add Transaction
          </button>
        </div>
      </div>

      {/* Insight chips */}
      <InsightChips transactions={transactions} />

      {/* Stat cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16 }}>
        <StatCard label="Net Balance"      value={money(balance)} icon="💰" accent={C.blue}   sub="All time" />
        <StatCard label="Monthly Income"   value={money(income)}  icon="📈" accent={C.green}  sub={monthLabel} />
        <StatCard label="Monthly Spending" value={money(expense)} icon="📉" accent={C.red}    sub={monthLabel} />
        <StatCard label="Net Savings"      value={money(savings)} icon="🏦" accent={C.purple} sub={monthLabel} />
      </div>

      {/* Chart + Breakdown */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 320px', gap: 16 }}>
        <Card>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>Income vs Spending</div>
          <div style={{ fontSize: 13, color: C.textLight, marginBottom: 20 }}>Last 7 months</div>
          <BarChart data={monthlyData} currency={currency} />
        </Card>
        <Card>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>Spending by Category</div>
          <div style={{ fontSize: 13, color: C.textLight, marginBottom: 20 }}>{monthLabel}</div>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
            <Donut segments={donutSegs} size={140} currency={currency} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {catBreakdown.map(([cat, val]) => (
              <div key={cat} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    background: CAT_META[cat as keyof typeof CAT_META]?.color ?? C.textLight,
                    flexShrink: 0,
                  }}
                />
                <div style={{ flex: 1, fontSize: 13, color: C.textMid }}>{cat}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{money(val)}</div>
                <div style={{ fontSize: 12, color: C.textLight, width: 32, textAlign: 'right' }}>
                  {expense > 0 ? ((val / expense) * 100).toFixed(0) : 0}%
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {analytics && analytics.recurring.length > 0 && (
        <RecurringCard recurring={analytics.recurring} currency={analytics.currency} />
      )}

      {/* Recent transactions */}
      <Card style={{ padding: 0 }}>
        <div
          style={{
            padding: '20px 24px 16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: `1px solid ${C.border}`,
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 700 }}>Recent Transactions</div>
          <button
            onClick={onViewAll}
            style={{
              background: 'none',
              border: 'none',
              color: C.blue,
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            View all →
          </button>
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Description', 'Category', 'Date', 'Amount', ''].map((h) => (
                <th
                  key={h}
                  style={{
                    padding: '10px 20px',
                    textAlign: 'left',
                    fontSize: 12,
                    fontWeight: 600,
                    color: C.textLight,
                    textTransform: 'uppercase',
                    letterSpacing: 0.6,
                    borderBottom: `1px solid ${C.border}`,
                  }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {recent.map((tx, i) => {
              const isPos = tx.amount > 0;
              const meta = CAT_META[tx.category];
              return (
                <tr
                  key={tx.id}
                  style={{
                    borderBottom: i < recent.length - 1 ? `1px solid ${C.border}` : 'none',
                    transition: 'background 0.12s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 11,
                          background: meta.color + '18',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 18,
                          flexShrink: 0,
                        }}
                      >
                        {meta.icon}
                      </div>
                      <span style={{ fontSize: 14, fontWeight: 600, color: C.text }}>
                        {tx.description}
                      </span>
                    </div>
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    <Badge color={meta.color} bg={meta.color + '18'}>
                      {tx.category}
                    </Badge>
                  </td>
                  <td style={{ padding: '14px 20px', fontSize: 14, color: C.textMid }}>
                    {fmtDate(tx.date)}
                  </td>
                  <td
                    style={{
                      padding: '14px 20px',
                      fontSize: 15,
                      fontWeight: 700,
                      color: isPos ? C.green : C.text,
                    }}
                  >
                    {isPos ? '+' : ''}{fmt(Math.abs(tx.amount), tx.currency ?? currency)}
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    <Badge
                      color={isPos ? C.green : C.red}
                      bg={isPos ? C.greenLight : C.redLight}
                    >
                      {isPos ? 'Income' : 'Expense'}
                    </Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
