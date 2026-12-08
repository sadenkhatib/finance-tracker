import { useState } from 'react';
import { C, CAT_META, CATEGORIES } from '../tokens';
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
        background: 'rgba(11,22,40,0.5)',
        backdropFilter: 'blur(4px)',
        zIndex: 200,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="fade-up"
        style={{
          background: C.card,
          borderRadius: 24,
          padding: 32,
          width: 480,
          boxShadow: '0 24px 64px rgba(0,0,0,0.2)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>Add Transaction</div>
          <button
            onClick={onClose}
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              background: C.bg,
              border: 'none',
              fontSize: 18,
              color: C.textMid,
            }}
          >
            ✕
          </button>
        </div>

        {/* Type toggle */}
        <div style={{ display: 'flex', background: C.bg, borderRadius: 12, padding: 4, marginBottom: 24, gap: 4 }}>
          {(['expense', 'income'] as TxType[]).map((t) => (
            <button
              key={t}
              onClick={() => handleTypeChange(t)}
              style={{
                flex: 1,
                padding: 10,
                borderRadius: 9,
                border: 'none',
                fontSize: 14,
                fontWeight: 600,
                background: type === t ? C.card : 'transparent',
                color: type === t ? (t === 'expense' ? C.red : C.green) : C.textMid,
                boxShadow: type === t ? '0 1px 4px rgba(0,0,0,0.08)' : 'none',
                transition: 'background 0.15s, color 0.15s, box-shadow 0.15s',
              }}
            >
              {t === 'expense' ? '— Expense' : '+ Income'}
            </button>
          ))}
        </div>

        {/* Amount */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.textLight, textTransform: 'uppercase', letterSpacing: 0.8, display: 'block', marginBottom: 6 }}>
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
              onFocus={(e) => (e.target.style.borderColor = C.brand)}
              onBlur={(e) => (e.target.style.borderColor = C.border)}
              style={{
                width: '100%',
                padding: '13px 16px 13px 32px',
                borderRadius: 12,
                border: `1.5px solid ${C.border}`,
                fontSize: 20,
                fontWeight: 700,
                color: C.text,
                outline: 'none',
                background: C.bg,
                transition: 'border 0.15s',
              }}
            />
          </div>
        </div>

        {/* Description */}
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.textLight, textTransform: 'uppercase', letterSpacing: 0.8, display: 'block', marginBottom: 6 }}>
            Description
          </label>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Starbucks"
            onFocus={(e) => (e.target.style.borderColor = C.brand)}
            onBlur={(e) => (e.target.style.borderColor = C.border)}
            style={{
              width: '100%',
              padding: '12px 14px',
              borderRadius: 12,
              border: `1.5px solid ${C.border}`,
              fontSize: 15,
              color: C.text,
              outline: 'none',
              background: C.bg,
            }}
          />
        </div>

        {/* Date */}
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.textLight, textTransform: 'uppercase', letterSpacing: 0.8, display: 'block', marginBottom: 6 }}>
            Date
          </label>
          <input
            value={date}
            onChange={(e) => setDate(e.target.value)}
            type="date"
            style={{
              width: '100%',
              padding: '12px 14px',
              borderRadius: 12,
              border: `1.5px solid ${C.border}`,
              fontSize: 15,
              color: C.text,
              outline: 'none',
              background: C.bg,
            }}
          />
        </div>

        {/* Category */}
        <div style={{ marginBottom: 28 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: C.textLight, textTransform: 'uppercase', letterSpacing: 0.8, display: 'block', marginBottom: 8 }}>
            Category
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {cats.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '7px 12px',
                  borderRadius: 99,
                  border: 'none',
                  fontSize: 13,
                  fontWeight: 500,
                  background: cat === c ? C.brand : C.bg,
                  color: cat === c ? '#fff' : C.textMid,
                  transition: 'background 0.15s, color 0.15s',
                }}
              >
                <span>{CAT_META[c].icon}</span>
                {c}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={save}
          disabled={!valid}
          style={{
            width: '100%',
            padding: 14,
            borderRadius: 14,
            border: 'none',
            fontSize: 16,
            fontWeight: 700,
            background: valid ? C.brand : '#cbd5e1',
            color: '#fff',
            cursor: valid ? 'pointer' : 'not-allowed',
            transition: 'background 0.2s, opacity 0.2s',
          }}
        >
          Save Transaction
        </button>
      </div>
    </div>
  );
}
