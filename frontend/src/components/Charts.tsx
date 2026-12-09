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
        <CartesianGrid vertical={false} stroke={C.border} strokeDasharray="4 3" />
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
          contentStyle={{
            borderRadius: 10,
            border: `1px solid ${C.border}`,
            fontSize: 13,
            boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
          }}
        />
        <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8, color: C.textMid }} />
        <Bar dataKey="income" name="Income" fill={C.blue} radius={[5, 5, 0, 0]} />
        <Bar dataKey="expense" name="Spending" fill={C.red} radius={[5, 5, 0, 0]} />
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
        contentStyle={{
          borderRadius: 8,
          border: `1px solid ${C.border}`,
          fontSize: 12,
        }}
      />
    </PieChart>
  );
}
