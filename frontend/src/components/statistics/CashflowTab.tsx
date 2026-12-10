import { useMemo } from 'react';
import {
  Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { C, FONT, ink } from '../../tokens';
import { fmt, fmtCompact, monthLabel } from '../../utils';
import { cashflow } from '../../stats';
import { cardTitle } from '../../textStyles';
import { Card, FileHelp, StatCard, UploadButton } from '../shared';
import { tooltipStyle } from '../../chartStyles';
import type { MonthTotal } from '../../types';

interface Props {
  monthly: MonthTotal[] | null;
  keys: string[];
  currency: string;
  hasIncome: boolean;
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
}

export function CashflowTab({ monthly, keys, currency, hasIncome, onUpload, uploading }: Props) {
  const money = (n: number) => fmt(n, currency);
  const flow = useMemo(() => (monthly ? cashflow(monthly, keys) : null), [monthly, keys]);

  // Card-only data: there's no money in to compare against, so say what's missing.
  if (!hasIncome) {
    return (
      <Card>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, padding: '40px 16px', textAlign: 'center' }}>
          <div style={{ ...cardTitle }}>Cashflow needs your income</div>
          <div style={{ fontSize: 14, color: C.textMid, maxWidth: 420, lineHeight: 1.7 }}>
            Your uploads have spending but no paychecks, which usually means a credit card export.
            Add your checking account's CSV to see money in, money out and what you keep each month.
          </div>
          <UploadButton onUpload={onUpload} label="Upload checking CSV" uploading={uploading} />
          <FileHelp />
        </div>
      </Card>
    );
  }

  if (!flow) {
    return (
      <Card>
        <div style={{ textAlign: 'center', padding: '48px 0', fontSize: 14, color: C.textMid }}>
          Cashflow needs the analytics service. Check that the backend is running.
        </div>
      </Card>
    );
  }

  const rate = flow.savingsRate;
  const signed = (n: number) => `${n >= 0 ? '+' : '−'}${money(Math.abs(n))}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="stat-grid" style={{ display: 'grid', gap: 16 }}>
        <StatCard
          label="Money in"
          value={money(flow.moneyIn)}
          icon="trendUp"
          accent={C.blue}
          sub={flow.received > 0 ? `Includes ${money(flow.received)} from people` : 'Income, transfers left out'}
        />
        <StatCard
          label="Money out"
          value={money(flow.moneyOut)}
          icon="trendDown"
          accent={C.red}
          sub={flow.sent > 0 ? `Includes ${money(flow.sent)} sent to people` : 'Spending, transfers left out'}
        />
        <StatCard
          label="Kept"
          value={signed(flow.net)}
          icon="piggy"
          accent={flow.net >= 0 ? C.green : C.red}
          sub={rate === null ? 'Nothing came in this period' : `${Math.round(rate * 100)}% of money in`}
        />
        <StatCard
          label="Cushion"
          value={flow.monthsCovered === null ? 'None yet' : `${flow.monthsCovered.toFixed(1)} months`}
          icon="wallet"
          accent={C.gold}
          sub="Of money out, from what you kept"
        />
      </div>

      <div className="stats-split">
        <Card>
          <div style={{ ...cardTitle, marginBottom: 4 }}>Money in vs money out</div>
          <div style={{ fontSize: 13, color: C.textLight, marginBottom: 20 }}>
            {flow.positiveMonths} of {flow.rows.length} {flow.rows.length === 1 ? 'month' : 'months'} ended with money left over
          </div>
          <ResponsiveContainer width="100%" height={340}>
            <ComposedChart data={flow.rows} barGap={4} barCategoryGap="28%">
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
              <Bar dataKey="moneyIn" name="Money in" fill={C.blue} radius={[6, 6, 2, 2]} maxBarSize={30} />
              <Bar dataKey="moneyOut" name="Money out" fill={C.red} radius={[6, 6, 2, 2]} maxBarSize={30} />
              <Line dataKey="net" name="Kept" type="monotone" stroke={C.green} strokeWidth={2.5} dot={{ r: 3.5, fill: C.green, strokeWidth: 0 }} activeDot={{ r: 5 }} />
            </ComposedChart>
          </ResponsiveContainer>
          <div style={{ display: 'flex', gap: 18, marginTop: 14, fontSize: 12, color: C.textMid }}>
            <Key color={C.blue} label="Money in" />
            <Key color={C.red} label="Money out" />
            <Key color={C.green} label="Kept" line />
          </div>
        </Card>

        <Card>
          <div style={{ fontSize: 13, color: C.textMid }}>Kept in an average month</div>
          <div style={{ fontFamily: FONT.display, fontSize: 32, fontWeight: 600, letterSpacing: '-0.03em', color: C.text, marginTop: 6 }}>
            {signed(flow.avgIn - flow.avgOut)}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14, fontSize: 14 }}>
            <Pair label="Average money in" value={money(flow.avgIn)} color={ink(C.blue)} />
            <Pair label="Average money out" value={money(flow.avgOut)} color={ink(C.red)} />
          </div>

          <div style={{ fontSize: 13, color: C.textLight, marginTop: 24, paddingBottom: 6, borderBottom: `1px solid ${C.border}` }}>
            By month
          </div>
          {[...flow.rows].reverse().map((r) => (
            <div key={r.key} className="stats-row">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{monthLabel(r.key)}</span>
                <span style={{ fontSize: 14, fontWeight: 600, color: ink(r.net >= 0 ? C.green : C.red) }}>{signed(r.net)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: C.textLight, marginTop: 4 }}>
                <span>In {money(r.moneyIn)}</span>
                <span>Out {money(r.moneyOut)}</span>
              </div>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}

function Key({ color, label, line = false }: { color: string; label: string; line?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: line ? 14 : 8, height: line ? 3 : 8, borderRadius: 99, background: color }} />
      {label}
    </span>
  );
}

function Pair({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <span style={{ color: C.textMid }}>{label}</span>
      <span style={{ fontWeight: 600, color }}>{value}</span>
    </div>
  );
}
