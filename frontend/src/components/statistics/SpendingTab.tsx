import { useMemo, useState } from 'react';
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { C, CAT_META, FONT, ink } from '../../tokens';
import { fmt, fmtCompact, monthLabel } from '../../utils';
import { categoryTotals, spendingByMonth } from '../../stats';
import { cardTitle } from '../../textStyles';
import { Card } from '../shared';
import { Icon } from '../Icon';
import { tooltipStyle } from '../../chartStyles';
import type { Transaction } from '../../types';

interface Props {
  transactions: Transaction[];
  keys: string[];
  currency: string;
}

type ListView = 'months' | 'categories';

export function SpendingTab({ transactions, keys, currency }: Props) {
  const [view, setView] = useState<ListView>('months');
  const money = (n: number) => fmt(n, currency);

  const rows = useMemo(() => spendingByMonth(transactions, keys), [transactions, keys]);
  const cats = useMemo(() => categoryTotals(rows), [rows]);
  const chartData = useMemo(
    () => rows.map((r) => ({ label: r.label, ...r.byCat })),
    [rows],
  );

  const total = rows.reduce((s, r) => s + r.total, 0);
  const avg = rows.length ? total / rows.length : 0;
  const peak = rows.reduce((best, r) => (r.total > best.total ? r : best), rows[0]);
  const maxMonth = Math.max(...rows.map((r) => r.total), 1);

  return (
    <div className="stats-split">
      <Card>
        <div style={{ ...cardTitle, marginBottom: 4 }}>Spending by month</div>
        <div style={{ fontSize: 13, color: C.textLight, marginBottom: 20 }}>
          Stacked by category. Income and transfers are left out.
        </div>
        {total === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 0', fontSize: 14, color: C.textMid }}>
            No spending in this period.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={340}>
            <BarChart data={chartData} barCategoryGap="28%">
              <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="4 4" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: C.textLight }} axisLine={false} tickLine={false} />
              <YAxis
                tickFormatter={(v: number) => fmtCompact(v, currency)}
                tick={{ fontSize: 11, fill: C.textLight }}
                axisLine={false}
                tickLine={false}
                width={52}
              />
              <Tooltip
                formatter={(value: number, name: string) => [money(value), name]}
                contentStyle={tooltipStyle}
                labelStyle={{ color: C.textMid, marginBottom: 4 }}
                itemStyle={{ color: C.text, padding: '1px 0' }}
                cursor={{ fill: 'var(--overlay)' }}
              />
              {/* Largest category at the bottom of each stack */}
              {cats.map((c) => (
                <Bar
                  key={c.category}
                  dataKey={c.category}
                  name={c.category}
                  stackId="spend"
                  fill={CAT_META[c.category].color}
                  maxBarSize={64}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        )}
        {cats.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px', marginTop: 16 }}>
            {cats.map((c) => (
              <span key={c.category} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.textMid }}>
                <span style={{ width: 8, height: 8, borderRadius: 99, background: CAT_META[c.category].color }} />
                {c.category}
              </span>
            ))}
          </div>
        )}
      </Card>

      <Card style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ fontSize: 13, color: C.textMid }}>Average per month</div>
        <div style={{ fontFamily: FONT.display, fontSize: 32, fontWeight: 600, letterSpacing: '-0.03em', color: C.text, marginTop: 6 }}>
          {money(avg)}
        </div>
        {peak && peak.total > 0 && (
          <div style={{ fontSize: 13, color: C.textLight, marginTop: 6 }}>
            Highest: {monthLabel(peak.key)}, {money(peak.total)}
          </div>
        )}

        <div className="seg seg-sm" role="group" aria-label="List view" style={{ marginTop: 22, alignSelf: 'flex-start' }}>
          {(['months', 'categories'] as ListView[]).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              className={`seg-btn${view === v ? ' is-active' : ''}`}
              onClick={() => setView(v)}
            >
              {v === 'months' ? 'Months' : 'Categories'}
            </button>
          ))}
        </div>

        <div style={{ marginTop: 14 }}>
          {view === 'months'
            ? [...rows].reverse().map((r) => (
                <div key={r.key} className="stats-row">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                    <span style={{ color: C.textMid }}>{monthLabel(r.key)}</span>
                    <span style={{ fontWeight: 600, color: C.text }}>{money(r.total)}</span>
                  </div>
                  <div style={{ height: 4, borderRadius: 99, background: C.surface2, marginTop: 8, overflow: 'hidden' }}>
                    <div style={{ width: `${(r.total / maxMonth) * 100}%`, height: '100%', borderRadius: 99, background: r.key === peak?.key ? C.red : C.textLight }} />
                  </div>
                </div>
              ))
            : cats.map((c) => (
                <div key={c.category} className="stats-row" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{
                    width: 32, height: 32, borderRadius: 10, flexShrink: 0, background: `${CAT_META[c.category].color}1f`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>
                    <Icon name={CAT_META[c.category].icon} size={15} color={ink(CAT_META[c.category].color)} />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{c.category}</div>
                    <div style={{ fontSize: 12, color: C.textLight, marginTop: 2 }}>{money(c.monthlyAvg)} a month</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{money(c.total)}</div>
                    <div style={{ fontSize: 12, color: C.textLight, marginTop: 2 }}>{Math.round(c.share * 100)}%</div>
                  </div>
                </div>
              ))}
        </div>
      </Card>
    </div>
  );
}
