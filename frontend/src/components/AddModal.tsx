import { useEffect, useState } from 'react';
import { Icon } from './Icon';
import { C, CAT_META, CATEGORIES, FONT, SHADOW, ink } from '../tokens';
import type { Transaction, Category } from '../types';

interface AddModalProps {
  onSave: (tx: Omit<Transaction, 'id' | 'corrected'>) => void;
  onClose: () => void;
}

type TxType = 'expense' | 'income';

export function AddModal({ onSave, onClose }: AddModalProps) {
  const [type, setType] = useState<TxType>('expense');
  const [amt, setAmt] = useState('');
  const [description, setDescription] = useState('');
  const [cat, setCat] = useState<Category>('Dining');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const expenseCats = CATEGORIES.filter((c) => c !== 'Income');
  const cats = type === 'income' ? (['Income'] as Category[]) : expenseCats;

  const handleTypeChange = (t: TxType) => {
    setType(t);
    if (t === 'income') setCat('Income');
    else if (cat === 'Income') setCat('Dining');
  };

  const save = () => {
    if (!amt || !description) return;
    const val = parseFloat(amt);
    onSave({
      date,
      description,
      amount: type === 'expense' ? -val : val,
      category: cat,
      merchant: description,
    });
  };

  const valid = Boolean(amt) && Boolean(description);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(5,6,6,0.68)',
        backdropFilter: 'blur(6px)',
        zIndex: 200,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add transaction"
        onClick={(e) => e.stopPropagation()}
        className="fade-up"
        style={{
          background: C.card,
          borderRadius: 22,
          padding: 28,
          width: 480,
          maxWidth: 'calc(100vw - 32px)',
          boxShadow: SHADOW.float,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div style={{ fontFamily: FONT.display, fontSize: 20, fontWeight: 600, letterSpacing: '-0.03em', color: C.text }}>Add transaction</div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="btn btn-secondary"
            style={{ width: 34, height: 34, padding: 0, justifyContent: 'center', borderRadius: 10, color: C.textMid }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Type toggle */}
        <div style={{ display: 'flex', background: C.bg, border: `1px solid ${C.border}`, borderRadius: 12, padding: 4, marginBottom: 24, gap: 4 }}>
          {(['expense', 'income'] as TxType[]).map((t) => (
            <button
              key={t}
              onClick={() => handleTypeChange(t)}
              className={`nav-item${type === t ? ' is-active' : ''}`}
              style={{
                flex: 1,
                justifyContent: 'center',
                padding: 10,
                borderRadius: 9,
                fontWeight: 600,
                color: type === t ? ink(t === 'expense' ? C.red : C.green) : C.textMid,
              }}
            >
              {t === 'expense' ? '— Expense' : '+ Income'}
            </button>
          ))}
        </div>

        {/* Amount */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 13, fontWeight: 500, color: C.textMid, display: 'block', marginBottom: 6 }}>
            Amount
          </label>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 20, fontWeight: 600, color: C.textMid }}>
              $
            </span>
            <input
              value={amt}
              onChange={(e) => setAmt(e.target.value)}
              type="number"
              placeholder="0.00"
              className="field"
              style={{
                padding: '13px 16px 13px 32px',
                fontFamily: FONT.display,
                fontSize: 20,
                fontWeight: 600,
              }}
            />
          </div>
        </div>

        {/* Description */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 13, fontWeight: 500, color: C.textMid, display: 'block', marginBottom: 6 }}>
            Description
          </label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enter a description"
            className="field"
            style={{ padding: '12px 14px', fontSize: 15 }}
          />
        </div>

        {/* Date */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 13, fontWeight: 500, color: C.textMid, display: 'block', marginBottom: 6 }}>
            Date
          </label>
          <input
            value={date}
            onChange={(e) => setDate(e.target.value)}
            type="date"
            className="field"
            style={{ padding: '12px 14px', fontSize: 15 }}
          />
        </div>

        {/* Category */}
        <div style={{ marginBottom: 28 }}>
          <label style={{ fontSize: 13, fontWeight: 500, color: C.textMid, display: 'block', marginBottom: 8 }}>
            Category
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className="btn"
                aria-pressed={cat === c}
                style={{
                  gap: 6,
                  padding: '7px 12px',
                  borderRadius: 99,
                  fontSize: 13,
                  fontWeight: 500,
                  background: cat === c ? C.brandLight : C.bg,
                  color: cat === c ? ink(C.brand) : C.textMid,
                  boxShadow: `inset 0 0 0 1px ${cat === c ? `${C.brand}66` : C.border}`,
                }}
              >
                <Icon name={CAT_META[c].icon} size={14} />
                {c}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={save}
          disabled={!valid}
          className="btn btn-primary"
          aria-disabled={!valid}
          style={{ width: '100%', justifyContent: 'center', padding: 15, fontSize: 15 }}
        >
          Save transaction
        </button>
      </div>
    </div>
  );
}
