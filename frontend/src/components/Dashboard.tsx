import { C, CAT_META, FONT, ink } from '../tokens';
import { Icon } from './Icon';
import { fmt, fmtDate, hasIncome, isIncome, isInMonth, groupByMonth, latestMonth, mainCurrency, monthLabel as labelFor, spendByCategory } from '../utils';
import { AddAccountCard, Card, Badge, StatCard, EmptyState, UploadButton } from './shared';
import { pageTitle, cardTitle } from '../textStyles';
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
  onOpenSettings: () => void;
}

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function Dashboard({ transactions: all, analytics, onAdd, onUpload, uploading, onViewAll, onOpenSettings }: DashboardProps) {
  // Report on the latest month in the data, in the user's main currency.
  const currency = mainCurrency(all);
  const transactions = all.filter((t) => (t.currency ?? 'USD') === currency);
  const month = latestMonth(transactions);
  const money = (n: number) => fmt(n, currency);
  const monthlyTxs = transactions.filter((t) => isInMonth(t.date, month));
  const income  = monthlyTxs.filter(isIncome).reduce((s, t) => s + t.amount, 0);
  const byCat = spendByCategory(monthlyTxs);
  const expense = Object.values(byCat).reduce((s, v) => s + v, 0);
  const balance = transactions.reduce((s, t) => s + t.amount, 0);
  const savings = income - expense;
  // Card-only data has no paychecks: income, savings and balance would be misleading.
  const withIncome = hasIncome(transactions);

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
        <div style={{ marginBottom: 32 }}>
          <div style={pageTitle}>{greeting()}</div>
          <div style={{ fontSize: 14, color: C.textMid, marginTop: 6 }}>
            Welcome to Clarity — your personal finance dashboard
          </div>
        </div>
        <Card>
          <EmptyState onUpload={onUpload} uploading={uploading} onOpenSettings={onOpenSettings} />
        </Card>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 1320 }} className="fade-up">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', paddingBottom: 8 }}>
        <div>
          <div style={pageTitle}>{greeting()}</div>
          <div style={{ fontSize: 14, color: C.textMid, marginTop: 6 }}>
            Here's your financial overview for {monthLabel}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <UploadButton onUpload={onUpload} uploading={uploading} />
          <button onClick={onAdd} className="btn btn-secondary">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add transaction
          </button>
        </div>
      </div>

      {/* Insight chips */}
      <InsightChips transactions={transactions} />

      {/* Stat cards */}
      <div className={withIncome ? 'stat-grid' : 'stat-grid stat-grid-split'} style={{ display: 'grid', gap: 16 }}>
        {withIncome ? (
          <>
            <StatCard label="Net balance"      value={money(balance)} icon="wallet" accent={C.blue}   sub="All time" />
            <StatCard label="Income"   value={money(income)}  icon="trendUp" accent={C.green}  sub={monthLabel} />
            <StatCard label="Spending" value={money(expense)} icon="trendDown" accent={C.red}    sub={monthLabel} />
            <StatCard label="Net savings"      value={money(savings)} icon="piggy" accent={C.purple} sub={monthLabel} />
          </>
        ) : (
          <>
            <StatCard label="Spending" value={money(expense)} icon="trendDown" accent={C.red} sub={monthLabel} />
            <AddAccountCard onUpload={onUpload} uploading={uploading} />
          </>
        )}
      </div>

      {/* Chart + Breakdown */}
      <div className="grid-main-side" style={{ ['--side' as string]: '320px' }}>
        <Card>
          <div style={{ ...cardTitle, marginBottom: 4 }}>{withIncome ? 'Income vs spending' : 'Spending by month'}</div>
          <div style={{ fontSize: 13, color: C.textLight, marginBottom: 20 }}>Last 7 months</div>
          <BarChart data={monthlyData} currency={currency} showIncome={withIncome} />
        </Card>
        <Card>
          <div style={{ ...cardTitle, marginBottom: 4 }}>Spending by category</div>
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
            padding: '20px 24px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: `1px solid ${C.border}`,
          }}
        >
          <div style={cardTitle}>Recent transactions</div>
          <button onClick={onViewAll} className="text-btn">
            View all
          </button>
        </div>
        <div className="table-scroll">
        <table className="tx-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {['Merchant', 'Category', 'Date', 'Amount'].map((h) => (
                <th
                  key={h}
                  className={h === 'Date' ? 'hide-sm' : undefined}
                  style={{
                    padding: '10px 20px',
                    textAlign: 'left',
                    fontSize: 12,
                    fontWeight: 500,
                    color: C.textLight,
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
                  className="row-hover"
                  style={{
                    borderBottom: i < recent.length - 1 ? `1px solid ${C.border}` : 'none',
                  }}
                >
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        className="hide-sm"
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 11,
                          background: meta.color + '1f',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Icon name={meta.icon} size={17} color={ink(meta.color)} />
                      </div>
                      <span>
                        <span style={{ display: 'block', fontSize: 14, fontWeight: 600, color: C.text }}>
                          {tx.merchant || tx.description}
                        </span>
                        <span className="show-sm" style={{ fontSize: 12, color: C.textLight, marginTop: 2 }}>
                          {fmtDate(tx.date)}
                        </span>
                      </span>
                    </div>
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    <Badge color={meta.color} bg={meta.color + '1f'}>
                      {tx.category}
                    </Badge>
                  </td>
                  <td className="hide-sm" style={{ padding: '14px 20px', fontSize: 14, color: C.textMid }}>
                    {fmtDate(tx.date)}
                  </td>
                  <td
                    style={{
                      padding: '14px 20px',
                      fontFamily: FONT.display,
                      fontSize: 14,
                      fontWeight: 600,
                      color: ink(isPos ? C.green : C.text),
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isPos ? '+' : ''}{fmt(Math.abs(tx.amount), tx.currency ?? currency)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
      </Card>
    </div>
  );
}
