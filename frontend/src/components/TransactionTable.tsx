import { useState, useMemo } from 'react';
import { C, CAT_META, CATEGORIES } from '../tokens';
import { fmt, fmtDate, mainCurrency } from '../utils';
import { Card, Badge, UploadButton, EmptyState } from './shared';
import type { AnalyticsData, Transaction, Category } from '../types';

type SortKey = 'date' | 'amount' | 'description';
type SortDir = 1 | -1;

interface TransactionTableProps {
  transactions: Transaction[];
  analytics: AnalyticsData | null;
  onAdd: () => void;
  onDelete: (id: string) => void;
  onCorrect: (id: string, category: Category) => Promise<void>;
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
}

export function TransactionTable({
  transactions,
  analytics,
  onAdd,
  onDelete,
  onCorrect,
  onUpload,
  uploading,
}: TransactionTableProps) {
  const [search, setSearch]         = useState('');
  const [catFilter, setCatFilter]   = useState<Category | 'All'>('All');
  const [typeFilter, setTypeFilter] = useState<'All' | 'Income' | 'Expense'>('All');
  const [sortKey, setSortKey]       = useState<SortKey>('date');
  const [sortDir, setSortDir]       = useState<SortDir>(-1);
  const [correcting, setCorrecting] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const currency = mainCurrency(transactions);
  const anomalies = useMemo(
    () => new Map((analytics?.anomalies ?? []).map((a) => [a.transaction_id, a])),
    [analytics],
  );

  const filtered = useMemo(() => {
    let list = [...transactions];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) => t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)
      );
    }
    if (catFilter !== 'All') list = list.filter((t) => t.category === catFilter);
    if (typeFilter === 'Income')  list = list.filter((t) => t.amount > 0);
    if (typeFilter === 'Expense') list = list.filter((t) => t.amount < 0);

    list.sort((a, b) => {
      if (sortKey === 'date')        return sortDir * b.date.localeCompare(a.date);
      if (sortKey === 'amount')      return sortDir * (Math.abs(b.amount) - Math.abs(a.amount));
      if (sortKey === 'description') return sortDir * a.description.localeCompare(b.description);
      return 0;
    });
    return list;
  }, [transactions, search, catFilter, typeFilter, sortKey, sortDir]);

  const toggleSort = (col: SortKey) => {
    if (sortKey === col) setSortDir((d) => (d === 1 ? -1 : 1));
    else { setSortKey(col); setSortDir(-1); }
  };

  const totalIn  = filtered.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const totalOut = filtered.filter((t) => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);
  const net      = totalIn - totalOut;

  const SortIcon = ({ col }: { col: SortKey }) => (
    <span style={{ marginLeft: 4, opacity: sortKey === col ? 1 : 0.3 }}>
      {sortKey === col && sortDir === 1 ? '↑' : '↓'}
    </span>
  );

  const thStyle = (col?: SortKey): React.CSSProperties => ({
    padding: '11px 20px',
    textAlign: 'left',
    fontSize: 12,
    fontWeight: 600,
    color: C.textLight,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    cursor: col ? 'pointer' : 'default',
    userSelect: 'none',
  });

  if (transactions.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }} className="fade-up">
        <div style={{ fontSize: 24, fontWeight: 700 }}>Transactions</div>
        <Card><EmptyState onUpload={onUpload} uploading={uploading} /></Card>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }} className="fade-up">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 24, fontWeight: 700 }}>Transactions</div>
          <div style={{ fontSize: 14, color: C.textMid, marginTop: 3 }}>
            {filtered.length} transaction{filtered.length !== 1 ? 's' : ''} found
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <UploadButton onUpload={onUpload} uploading={uploading} />
          <button
            onClick={onAdd}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '11px 20px',
              borderRadius: 12,
              border: 'none',
              background: C.navy,
              color: '#fff',
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            <span style={{ fontSize: 18 }}>＋</span> Add Transaction
          </button>
        </div>
      </div>

      {/* Summary pills */}
      <div style={{ display: 'flex', gap: 12 }}>
        {[
          { label: 'Money In',  val: fmt(totalIn, currency),  color: C.green,            bg: C.greenLight },
          { label: 'Money Out', val: fmt(totalOut, currency), color: C.red,              bg: C.redLight   },
          { label: 'Net',       val: fmt(net, currency),      color: net >= 0 ? C.green : C.red,
                                                    bg: net >= 0 ? C.greenLight : C.redLight    },
        ].map((p) => (
          <div
            key={p.label}
            style={{
              background: p.bg,
              border: `1px solid ${p.color}22`,
              borderRadius: 12,
              padding: '12px 18px',
              minWidth: 140,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 600, color: p.color, marginBottom: 4 }}>
              {p.label}
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: p.color }}>{p.val}</div>
          </div>
        ))}
      </div>

      <Card style={{ padding: 0 }}>
        {/* Filters */}
        <div
          style={{
            padding: '16px 20px',
            display: 'flex',
            gap: 12,
            alignItems: 'center',
            borderBottom: `1px solid ${C.border}`,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ position: 'relative', flex: '0 0 220px' }}>
            <span
              style={{
                position: 'absolute',
                left: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                fontSize: 15,
                opacity: 0.4,
              }}
            >
              🔍
            </span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              style={{
                width: '100%',
                padding: '9px 14px 9px 36px',
                borderRadius: 10,
                border: `1.5px solid ${C.border}`,
                fontSize: 14,
                color: C.text,
                outline: 'none',
                background: C.bg,
              }}
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as Category | 'All')}
            style={{
              padding: '9px 12px',
              borderRadius: 10,
              border: `1.5px solid ${C.border}`,
              fontSize: 13,
              color: C.text,
              background: C.bg,
              outline: 'none',
            }}
          >
            <option value="All">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | 'Income' | 'Expense')}
            style={{
              padding: '9px 12px',
              borderRadius: 10,
              border: `1.5px solid ${C.border}`,
              fontSize: 13,
              color: C.text,
              background: C.bg,
              outline: 'none',
            }}
          >
            {['All', 'Income', 'Expense'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>

        {/* Table */}
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#f8fafc' }}>
              <th style={thStyle('description')} onClick={() => toggleSort('description')}>
                Description <SortIcon col="description" />
              </th>
              <th style={thStyle()}>Category</th>
              <th style={thStyle('date')} onClick={() => toggleSort('date')}>
                Date <SortIcon col="date" />
              </th>
              <th style={thStyle('amount')} onClick={() => toggleSort('amount')}>
                Amount <SortIcon col="amount" />
              </th>
              <th style={thStyle()}>Type</th>
              <th style={{ padding: '11px 20px' }} />
            </tr>
          </thead>
          <tbody>
            {filtered.map((tx) => {
              const isPos = tx.amount > 0;
              const meta  = CAT_META[tx.category];
              const unusual = anomalies.get(tx.id);
              return (
                <tr
                  key={tx.id}
                  style={{ borderTop: `1px solid ${C.border}`, transition: 'background 0.12s' }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = '#f8fafc')}
                  onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                >
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 11,
                          background: meta.color + '18',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 18,
                          flexShrink: 0,
                        }}
                      >
                        {meta.icon}
                      </div>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>
                          {tx.description}
                        </div>
                        {tx.corrected && (
                          <div style={{ fontSize: 11, color: C.teal, marginTop: 2 }}>✓ corrected</div>
                        )}
                        {unusual && (
                          <div
                            style={{ fontSize: 11, fontWeight: 600, color: C.amber, marginTop: 2 }}
                            title={`Typical ${unusual.category} charge: ${fmt(unusual.typical, tx.currency ?? currency)}`}
                          >
                            ▲ {unusual.times_typical >= 10 ? Math.round(unusual.times_typical) : unusual.times_typical}× your usual {unusual.category}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    {correcting === tx.id ? (
                      <select
                        autoFocus
                        defaultValue={tx.category}
                        onChange={async (e) => {
                          await onCorrect(tx.id, e.target.value as Category);
                          setCorrecting(null);
                        }}
                        onBlur={() => setCorrecting(null)}
                        style={{
                          padding: '4px 8px',
                          borderRadius: 8,
                          border: `1.5px solid ${C.blue}`,
                          fontSize: 13,
                          color: C.text,
                          background: C.card,
                          outline: 'none',
                        }}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    ) : (
                      <Badge color={meta.color} bg={meta.color + '18'}>
                        <button
                          onClick={() => setCorrecting(tx.id)}
                          title="Click to correct category"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: 'inherit',
                            fontSize: 'inherit',
                            fontWeight: 'inherit',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        >
                          {tx.category}
                        </button>
                      </Badge>
                    )}
                  </td>
                  <td style={{ padding: '14px 20px', fontSize: 14, color: C.textMid }}>
                    {fmtDate(tx.date)}
                  </td>
                  <td
                    style={{
                      padding: '14px 20px',
                      fontSize: 15,
                      fontWeight: 700,
                      color: isPos ? C.green : C.text,
                    }}
                  >
                    {isPos ? '+' : ''}{fmt(Math.abs(tx.amount), tx.currency ?? currency)}
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    <Badge
                      color={isPos ? C.green : C.red}
                      bg={isPos ? C.greenLight : C.redLight}
                    >
                      {isPos ? 'Income' : 'Expense'}
                    </Badge>
                  </td>
                  <td style={{ padding: '14px 20px' }}>
                    {confirmDelete === tx.id ? (
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <button
                          onClick={() => { onDelete(tx.id); setConfirmDelete(null); }}
                          style={{
                            padding: '5px 10px', borderRadius: 8, border: 'none',
                            background: C.red, color: '#fff', fontSize: 12, fontWeight: 600,
                          }}
                        >
                          Delete
                        </button>
                        <button
                          onClick={() => setConfirmDelete(null)}
                          style={{
                            padding: '5px 10px', borderRadius: 8,
                            border: `1px solid ${C.border}`,
                            background: C.bg, color: C.textMid, fontSize: 12, fontWeight: 600,
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDelete(tx.id)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 8,
                          border: `1px solid ${C.border}`,
                          background: C.bg,
                          color: C.red,
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filtered.length === 0 && (
          <div style={{ padding: 48, textAlign: 'center', color: C.textLight, fontSize: 15 }}>
            No transactions match your filters
          </div>
        )}
      </Card>
    </div>
  );
}
