import { useState } from 'react';
import { Icon } from './Icon';
import { C, CAT_META, FONT, ink } from '../tokens';
import { fmt, fmtDate } from '../utils';
import { Card } from './shared';
import type { Cadence, RecurringPayment } from '../types';

const PER: Record<Cadence, string> = {
  weekly: '/wk',
  fortnightly: '/2 wks',
  monthly: '/mo',
  quarterly: '/qtr',
  yearly: '/yr',
};

const CADENCE_LABEL: Record<Cadence, string> = {
  weekly: 'Weekly',
  fortnightly: 'Every 2 weeks',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
};

const COLLAPSED = 5;

interface RecurringCardProps {
  recurring: RecurringPayment[];
  currency: string;
}

/** Bills and subscriptions found by charge pattern, with what they cost a year. */
export function RecurringCard({ recurring, currency }: RecurringCardProps) {
  const [expanded, setExpanded] = useState(false);
  const annual = recurring.reduce((s, r) => s + r.annual_cost, 0);
  const shown = expanded ? recurring : recurring.slice(0, COLLAPSED);
  const money = (n: number) => fmt(n, currency);

  return (
    <Card style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 32, alignItems: 'start' }}>
      <div>
        <div style={{ fontFamily: FONT.display, fontSize: 16, fontWeight: 600, color: C.text, letterSpacing: '-0.02em' }}>Recurring payments</div>
        <div
          style={{
            fontFamily: FONT.display,
            fontSize: 36,
            fontWeight: 700,
            letterSpacing: '-0.03em',
            color: ink(C.brand),
            marginTop: 14,
            lineHeight: 1.1,
          }}
        >
          {money(annual)}
        </div>
        <div style={{ fontSize: 13, color: C.textMid, marginTop: 4, lineHeight: 1.6 }}>
          {recurring.length === 1
            ? 'a year for 1 payment that charges on a steady schedule'
            : `a year across ${recurring.length} payments that charge on a steady schedule`}
        </div>

        {/* Each payment's share of the yearly total */}
        <div
          role="img"
          aria-label="Share of yearly cost by payment"
          style={{ display: 'flex', height: 8, borderRadius: 99, overflow: 'hidden', marginTop: 18, gap: 2 }}
        >
          {recurring.map((r) => (
            <div
              key={r.merchant}
              title={`${r.merchant}: ${money(r.annual_cost)} a year`}
              style={{
                flex: r.annual_cost,
                background: CAT_META[r.category]?.color ?? C.textLight,
                opacity: 0.85,
              }}
            />
          ))}
        </div>
      </div>

      <div>
        {shown.map((r, i) => {
          const meta = CAT_META[r.category] ?? CAT_META.Other;
          return (
            <div
              key={r.merchant}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '11px 0',
                borderTop: i === 0 ? 'none' : `1px solid ${C.border}`,
              }}
            >
              <div
                aria-hidden
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: meta.color + '18',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Icon name={meta.icon} size={16} color={ink(meta.color)} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>{r.merchant}</div>
                <div style={{ fontSize: 12, color: C.textLight, marginTop: 1 }}>
                  {CADENCE_LABEL[r.cadence]}, next on {fmtDate(r.next_date)}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>
                  {money(r.amount)}
                  <span style={{ fontSize: 12, fontWeight: 500, color: C.textLight }}>{PER[r.cadence]}</span>
                </div>
                <div style={{ fontSize: 12, color: C.textLight, marginTop: 1 }}>
                  {money(r.annual_cost)} a year
                </div>
              </div>
            </div>
          );
        })}
        {recurring.length > COLLAPSED && (
          <div style={{ paddingTop: 10 }}>
            <button className="text-btn" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
              {expanded ? 'Show fewer' : `Show all ${recurring.length}`}
            </button>
          </div>
        )}
      </div>
    </Card>
  );
}
