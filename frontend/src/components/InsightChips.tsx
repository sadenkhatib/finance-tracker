import { useState, useEffect } from 'react';
import { api } from '../api/client';
import type { Insight, Transaction } from '../types';
import { C, SHADOW } from '../tokens';

function chipTheme(type: Insight['type']): { color: string; bg: string; icon: string } {
  if (type === 'positive') return { color: C.green,  bg: C.greenLight,  icon: '✨' };
  if (type === 'negative') return { color: C.red,    bg: C.redLight,    icon: '⚠️' };
  return                          { color: C.blue,   bg: C.blueLight,   icon: '💡' };
}

interface InsightChipsProps {
  /** Insights are re-fetched whenever this list changes (upload, delete, correction). */
  transactions: Transaction[];
}

export function InsightChips({ transactions }: InsightChipsProps) {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.getInsights()
      .then((data) => { if (active) setInsights(data); })
      .catch(() => { if (active) setInsights([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [transactions]);

  if (loading) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {[200, 260, 180].map((w) => (
          <div
            key={w}
            style={{
              height: 36,
              width: w,
              borderRadius: 99,
              background: C.card,
              opacity: 0.8,
              animation: 'pulse 1.4s ease-in-out infinite',
            }}
          />
        ))}
      </div>
    );
  }

  if (insights.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
      {insights.map((insight) => {
        const { color } = chipTheme(insight.type);
        return (
          <div
            key={insight.id}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '9px 16px 9px 14px',
              borderRadius: 99,
              background: C.card,
              border: `1px solid ${C.border}`,
              boxShadow: SHADOW.card,
              fontSize: 13,
              fontWeight: 500,
              color: C.text,
              maxWidth: 520,
              lineHeight: 1.4,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: color,
                boxShadow: `0 0 0 3px ${color}29`,
                flexShrink: 0,
              }}
            />
            {insight.text}
          </div>
        );
      })}
    </div>
  );
}
