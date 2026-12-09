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
import { C, SHADOW } from '../tokens';

const tooltipStyle = {
  background: C.surface2,
  border: 'none',
  borderRadius: 10,
  boxShadow: SHADOW.float,
  color: C.text,
  fontSize: 13,
  padding: '8px 12px',
} as const;
import { fmt } from '../utils';
import type { MonthlyDataPoint } from '../types';

// ── Bar Chart ─────────────────────────────────────────────────────

interface BarChartProps {
  data: MonthlyDataPoint[];
  currency?: string;
}

export function BarChart({ data, currency = 'USD' }: BarChartProps) {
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
          tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`}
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
        <Bar dataKey="income" name="Income" fill={C.blue} radius={[6, 6, 2, 2]} maxBarSize={28} />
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
