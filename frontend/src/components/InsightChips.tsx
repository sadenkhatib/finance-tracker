import { useState, useEffect } from 'react';
import { api } from '../api/client';
import type { Insight } from '../types';
import { C } from '../tokens';

function chipTheme(type: Insight['type']): { color: string; bg: string; icon: string } {
  if (type === 'positive') return { color: C.green,  bg: C.greenLight,  icon: '✨' };
  if (type === 'negative') return { color: C.red,    bg: C.redLight,    icon: '⚠️' };
  return                          { color: C.blue,   bg: C.blueLight,   icon: '💡' };
}

export function InsightChips() {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getInsights()
      .then(setInsights)
      .catch(() => setInsights([]))
      .finally(() => setLoading(false));
  }, []);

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
              background: C.border,
              opacity: 0.6,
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
        const { color, bg, icon } = chipTheme(insight.type);
        return (
          <div
            key={insight.id}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 16px',
              borderRadius: 99,
              background: bg,
              border: `1px solid ${color}33`,
              fontSize: 13,
              fontWeight: 500,
              color,
              maxWidth: 480,
            }}
          >
            <span style={{ fontSize: 15 }}>{icon}</span>
            {insight.text}
          </div>
        );
      })}
    </div>
  );
}
