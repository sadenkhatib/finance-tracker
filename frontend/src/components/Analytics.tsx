import { useMemo } from 'react';
import { C, CAT_META } from '../tokens';
import { fmt, isInMonth, groupByMonth, latestMonth, mainCurrency, monthLabel as labelFor } from '../utils';
import { Card } from './shared';
import { BarChart, Donut } from './Charts';
import type { AnalyticsData, PaydayEffect, Projection, Transaction } from '../types';

interface AnalyticsProps {
  transactions: Transaction[];
  analytics: AnalyticsData | null;
}

export function Analytics({ transactions: all, analytics }: AnalyticsProps) {
  const currency = mainCurrency(all);
  const transactions = useMemo(
    () => all.filter((t) => (t.currency ?? 'USD') === currency),
    [all, currency],
  );
  const month = latestMonth(transactions);
  const money = (n: number) => fmt(n, currency);
  const monthlyData = useMemo(() => groupByMonth(transactions, month), [transactions, month]);

  const { breakdown, total } = useMemo(() => {
    const byCat: Record<string, number> = {};
    transactions
      .filter((t) => isInMonth(t.date, month) && t.amount < 0)
      .forEach((t) => {
        byCat[t.category] = (byCat[t.category] ?? 0) + Math.abs(t.amount);
      });
    const sorted = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const total = sorted.reduce((s, [, v]) => s + v, 0);
    return { breakdown: sorted, total };
  }, [transactions, month]);

  const maxBar = breakdown[0]?.[1] ?? 1;
  const donutSegs = breakdown.map(([cat, val]) => ({
    label: cat,
    val,
    color: CAT_META[cat as keyof typeof CAT_META]?.color ?? C.textLight,
  }));

  const monthLabel = labelFor(month);
  const usual = useMemo(() => {
    if (!analytics?.projection) return null;
    const prior = analytics.monthly
      .filter((m) => m.month < analytics.projection!.month)
      .slice(-3)
      .map((m) => m.spending);
    return prior.length ? prior.reduce((a, b) => a + b, 0) / prior.length : null;
  }, [analytics]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }} className="fade-up">
      <div>
        <div style={{ fontSize: 24, fontWeight: 700 }}>Analytics</div>
        <div style={{ fontSize: 14, color: C.textMid, marginTop: 3 }}>
          Spending insights for {monthLabel}
        </div>
      </div>

      {analytics && (analytics.projection || analytics.payday) && (
        <div style={{ display: 'grid', gridTemplateColumns: analytics.payday ? '1fr 1fr' : '1fr', gap: 20 }}>
          {analytics.projection && (
            <ForecastCard projection={analytics.projection} usual={usual} money={money} />
          )}
          {analytics.payday && <PaydayCard effect={analytics.payday} money={money} />}
        </div>
      )}

      {/* Trend + Donut */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: 20 }}>
        <Card>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>7-Month Trend</div>
          <div style={{ fontSize: 13, color: C.textLight, marginBottom: 20 }}>Income vs Spending</div>
          <BarChart data={monthlyData} currency={currency} />
        </Card>

        <Card>
          <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>Spending Mix</div>
          <div style={{ fontSize: 13, color: C.textLight, marginBottom: 16 }}>By category</div>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
            <Donut segments={donutSegs} size={150} currency={currency} />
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
                <span style={{ fontSize: 13, fontWeight: 700 }}>{money(val)}</span>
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
                        {money(val)}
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

// ── Month-end forecast ────────────────────────────────────────────

function ForecastCard({ projection, usual, money }: {
  projection: Projection;
  usual: number | null;
  money: (n: number) => string;
}) {
  const complete = projection.days_elapsed >= projection.days_in_month - 1;
  const name = labelFor(projection.month).split(' ')[0];
  // A finished month shows what was actually spent; an unfinished one, the forecast.
  const total = complete ? projection.spent_so_far : projection.projected;
  const scale = Math.max(total, usual ?? 0) * 1.08 || 1;
  const diff = usual ? Math.round(((total - usual) / usual) * 100) : null;
  const over = diff !== null && diff > 0;

  return (
    <Card>
      <div style={{ fontSize: 16, fontWeight: 700 }}>
        {complete ? `${name} spending` : `${name} forecast`}
      </div>
      <div style={{ fontSize: 13, color: C.textLight, marginTop: 4 }}>
        {complete
          ? 'Full month, excluding transfers and fees'
          : `Spent so far plus the rest of the month at your recent daily pace (day ${projection.days_elapsed} of ${projection.days_in_month})`}
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 18 }}>
        <div style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.03em', color: C.text }}>
          {money(total)}
        </div>
        {diff !== null && Math.abs(diff) >= 1 && (
          <div style={{ fontSize: 13, fontWeight: 600, color: over ? C.red : C.green }}>
            {over ? '▲' : '▼'} {Math.abs(diff)}% vs your usual {money(usual!)}
          </div>
        )}
      </div>

      {/* Spent | projected remainder, with a tick at the usual month */}
      <div style={{ position: 'relative', marginTop: 18 }}>
        <div style={{ display: 'flex', height: 10, borderRadius: 99, background: C.border, overflow: 'hidden' }}>
          <div style={{ width: `${(projection.spent_so_far / scale) * 100}%`, background: C.brand }} />
          <div
            style={{
              width: `${((total - projection.spent_so_far) / scale) * 100}%`,
              background: `repeating-linear-gradient(135deg, ${C.brand}55 0 4px, ${C.brand}22 4px 8px)`,
            }}
          />
        </div>
        {usual !== null && (
          <div
            aria-hidden
            style={{
              position: 'absolute',
              top: -4,
              left: `${(usual / scale) * 100}%`,
              width: 2,
              height: 18,
              borderRadius: 1,
              background: C.text,
            }}
          />
        )}
      </div>
      <div style={{ display: 'flex', gap: 18, marginTop: 12, fontSize: 12, color: C.textMid }}>
        <Legend swatch={C.brand} label={`Spent ${money(projection.spent_so_far)}`} />
        {!complete && <Legend swatch={`${C.brand}55`} label="Still to come" />}
        {usual !== null && <Legend swatch={C.text} label="Usual month" thin />}
      </div>
    </Card>
  );
}

function Legend({ swatch, label, thin = false }: { swatch: string; label: string; thin?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: thin ? 2 : 10, height: 10, borderRadius: thin ? 1 : 3, background: swatch }} />
      {label}
    </span>
  );
}

// ── Payday cycle ──────────────────────────────────────────────────

function PaydayCard({ effect, money }: { effect: PaydayEffect; money: (n: number) => string }) {
  const max = Math.max(effect.daily_after, effect.daily_rest) || 1;
  const pct = Math.round((effect.ratio - 1) * 100);
  const rows = [
    { label: 'First week after payday', value: effect.daily_after, color: C.gold },
    { label: 'Rest of the pay cycle', value: effect.daily_rest, color: C.textLight },
  ];

  return (
    <Card>
      <div style={{ fontSize: 16, fontWeight: 700 }}>Payday effect</div>
      <div style={{ fontSize: 13, color: C.textLight, marginTop: 4 }}>
        Everyday spending per day, across {effect.paydays} paydays (bills and subscriptions left out)
      </div>
      <div style={{ fontSize: 15, fontWeight: 600, color: C.text, marginTop: 18, lineHeight: 1.5 }}>
        {Math.abs(pct) < 10
          ? 'Your spending stays about the same through the month.'
          : pct > 0
            ? `You spend ${pct}% more per day in the week after you're paid.`
            : `You spend ${Math.abs(pct)}% less per day in the week after you're paid.`}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
        {rows.map((r) => (
          <div key={r.label}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
              <span style={{ color: C.textMid }}>{r.label}</span>
              <span style={{ fontWeight: 700, color: C.text }}>{money(r.value)} a day</span>
            </div>
            <div style={{ height: 8, background: C.border, borderRadius: 99, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${(r.value / max) * 100}%`, background: r.color, borderRadius: 99 }} />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
