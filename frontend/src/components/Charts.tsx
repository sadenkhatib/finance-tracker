import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { C } from '../tokens';

import { tooltipStyle } from '../chartStyles';
import { fmt, fmtCompact } from '../utils';
import type { MonthlyDataPoint } from '../types';

// ── Bar Chart ─────────────────────────────────────────────────────

interface BarChartProps {
  data: MonthlyDataPoint[];
  currency?: string;
  /** Off when there's no income data, so there's no row of empty bars. */
  showIncome?: boolean;
}

export function BarChart({ data, currency = 'USD', showIncome = true }: BarChartProps) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <RechartsBarChart data={data} barGap={4} barCategoryGap="30%">
        <CartesianGrid vertical={false} stroke="var(--grid)" strokeDasharray="4 4" />
        <XAxis
          dataKey="month"
          tick={{ fontSize: 12, fill: C.textLight }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(v: number) => fmtCompact(v, currency)}
          tick={{ fontSize: 11, fill: C.textLight }}
          axisLine={false}
          tickLine={false}
          width={44}
        />
        <Tooltip
          formatter={(value: number) => [fmt(value, currency), undefined]}
          contentStyle={tooltipStyle}
          labelStyle={{ color: C.textMid, marginBottom: 4 }}
          itemStyle={{ color: C.text }}
          cursor={{ fill: 'var(--overlay)' }}
        />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
          formatter={(value: string) => <span style={{ color: C.textMid }}>{value}</span>}
        />
        {showIncome && <Bar dataKey="income" name="Income" fill={C.blue} radius={[6, 6, 2, 2]} maxBarSize={28} />}
        <Bar dataKey="expense" name="Spending" fill={C.red} radius={[6, 6, 2, 2]} maxBarSize={28} />
      </RechartsBarChart>
    </ResponsiveContainer>
  );
}

// ── Donut Chart ───────────────────────────────────────────────────

export interface DonutSegment {
  label: string;
  val: number;
  color: string;
}

interface DonutProps {
  segments: DonutSegment[];
  size?: number;
  currency?: string;
}

export function Donut({ segments, size = 140, currency = 'USD' }: DonutProps) {
  const data = segments.map((s) => ({ name: s.label, value: s.val, color: s.color }));

  if (data.length === 0) {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          border: `18px solid ${C.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      />
    );
  }

  return (
    <PieChart width={size} height={size}>
      <Pie
        data={data}
        cx={size / 2 - 1}
        cy={size / 2 - 1}
        innerRadius={size * 0.3}
        outerRadius={size * 0.44}
        dataKey="value"
        strokeWidth={0}
        paddingAngle={2}
      >
        {data.map((entry, index) => (
          <Cell key={index} fill={entry.color} />
        ))}
      </Pie>
      <Tooltip
        formatter={(v: number) => [fmt(v, currency)]}
        contentStyle={tooltipStyle}
        itemStyle={{ color: C.text }}
      />
    </PieChart>
  );
}
