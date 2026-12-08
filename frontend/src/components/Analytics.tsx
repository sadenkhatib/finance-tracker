import { useMemo } from 'react';
import { C, CAT_META } from '../tokens';
import { fmt, isCurrentMonth, groupByMonth } from '../utils';
import { Card } from './shared';
import { BarChart, Donut } from './Charts';
import type { Transaction } from '../types';

interface AnalyticsProps {
  transactions: Transaction[];
}

export function Analytics({ transactions }: AnalyticsProps) {
  const monthlyData = useMemo(() => groupByMonth(transactions), [transactions]);

  const { breakdown, total } = useMemo(() => {
    const byCat: Record<string, number> = {};
    transactions
      .filter((t) => isCurrentMonth(t.date) && t.amount < 0)
      .forEach((t) => {
        byCat[t.category] = (byCat[t.category] ?? 0) + Math.abs(t.amount);
      });
    const sorted = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((s, [, v]) => s + v, 0);
    return { breakdown: sorted, total };
  }, [transactions]);

  const maxBar = breakdown[0]?.[1] ?? 1;
  const donutSegs = breakdown.map(([cat, val]) => ({
    label: cat,
    val,
    color: CAT_META[cat as keyof typeof CAT_META]?.color ?? C.textLight,
  }));

  const now = new Date();
  const monthLabel = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }} className="fade-up">
      <div>
        <div style={{ fontSize: 24, fontWeight: 700 }}>Analytics</div>
        <div style={{ fontSize: 14, color: C.textMid, marginTop: 3 }}>
          Spending insights for {monthLabel}
        </div>
      </div>

      {/* Trend + Donut */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20 }}>
        <Card>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>7-Month Trend</div>
          <div style={{ fontSize: 13, color: C.textLight, marginBottom: 20 }}>Income vs Spending</div>
          <BarChart data={monthlyData} />
        </Card>

        <Card>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>Spending Mix</div>
          <div style={{ fontSize: 13, color: C.textLight, marginBottom: 16 }}>By category</div>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
            <Donut segments={donutSegs} size={150} />
          </div>
          {breakdown.length === 0 ? (
            <div style={{ textAlign: 'center', fontSize: 13, color: C.textLight }}>
              No spending data this month
            </div>
          ) : (
            breakdown.map(([cat, val]) => (
              <div
                key={cat}
                style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}
              >
                <div
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    background: CAT_META[cat as keyof typeof CAT_META]?.color ?? C.textLight,
                    flexShrink: 0,
                  }}
                />
                <span style={{ fontSize: 13, color: C.textMid, flex: 1 }}>{cat}</span>
                <span style={{ fontSize: 13, fontWeight: 700 }}>{fmt(val)}</span>
                <span style={{ fontSize: 12, color: C.textLight, width: 34, textAlign: 'right' }}>
                  {total > 0 ? ((val / total) * 100).toFixed(0) : 0}%
                </span>
              </div>
            ))
          )}
        </Card>
      </div>

      {/* Horizontal bar breakdown */}
      <Card>
        <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Spending by Category</div>
        {breakdown.length === 0 ? (
          <div style={{ textAlign: 'center', fontSize: 14, color: C.textLight, padding: '32px 0' }}>
            No spending recorded this month
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {breakdown.map(([cat, val]) => {
              const meta = CAT_META[cat as keyof typeof CAT_META];
              return (
                <div key={cat}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span>{meta?.icon ?? '📌'}</span>
                      <span style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{cat}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                      <span style={{ fontSize: 13, color: C.textLight }}>
                        {total > 0 ? ((val / total) * 100).toFixed(1) : 0}%
                      </span>
                      <span style={{ fontSize: 14, fontWeight: 700, color: C.text, width: 80, textAlign: 'right' }}>
                        {fmt(val)}
                      </span>
                    </div>
                  </div>
                  <div style={{ height: 7, background: C.border, borderRadius: 99, overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%',
                        width: `${(val / maxBar) * 100}%`,
                        background: meta?.color ?? C.textLight,
                        borderRadius: 99,
                        transition: 'width 0.7s ease',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
