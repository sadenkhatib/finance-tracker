import { useState, useMemo } from 'react';
import { Icon } from './Icon';
import { C, CAT_META, CATEGORIES, FONT, SHADOW, ink } from '../tokens';
import { fmt, fmtDate, mainCurrency } from '../utils';
import { Card, Badge, UploadButton, EmptyState } from './shared';
import { pageTitle, pageSub } from '../textStyles';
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
  onOpenSettings: () => void;
}

export function TransactionTable({
  transactions,
  analytics,
  onAdd,
  onDelete,
  onCorrect,
  onUpload,
  uploading,
  onOpenSettings,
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
        (t) => t.merchant.toLowerCase().includes(q) || t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)
      );
    }
    if (catFilter !== 'All') list = list.filter((t) => t.category === catFilter);
    if (typeFilter === 'Income')  list = list.filter((t) => t.amount > 0);
    if (typeFilter === 'Expense') list = list.filter((t) => t.amount < 0);

    list.sort((a, b) => {
      if (sortKey === 'date')        return sortDir * a.date.localeCompare(b.date);
      if (sortKey === 'amount')      return sortDir * (Math.abs(a.amount) - Math.abs(b.amount));
      if (sortKey === 'description') return sortDir * (a.merchant || a.description).localeCompare(b.merchant || b.description);
      return 0;
    });
    return list;
  }, [transactions, search, catFilter, typeFilter, sortKey, sortDir]);

  const toggleSort = (col: SortKey) => {
    if (sortKey === col) setSortDir((d) => (d === 1 ? -1 : 1));
    else { setSortKey(col); setSortDir(col === 'description' ? 1 : -1); }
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
    padding: '12px 20px',
    textAlign: 'left',
    fontSize: 12,
    fontWeight: 500,
    color: sortKey === col ? C.textMid : C.textLight,
    whiteSpace: 'nowrap',
  });

  if (transactions.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }} className="fade-up">
        <div style={pageTitle}>Transactions</div>
        <Card><EmptyState onUpload={onUpload} uploading={uploading} onOpenSettings={onOpenSettings} /></Card>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 1320 }} className="fade-up">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', paddingBottom: 8 }}>
        <div>
          <div style={pageTitle}>Transactions</div>
          <div style={pageSub}>
            {filtered.length} transaction{filtered.length !== 1 ? 's' : ''}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <UploadButton onUpload={onUpload} uploading={uploading} />
          <button onClick={onAdd} className="btn btn-secondary">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add transaction
          </button>
        </div>
      </div>

      {/* Summary pills */}
      <div className="summary-grid">
        {[
          { label: 'Money in',  val: fmt(totalIn, currency),  color: C.green,            bg: C.greenLight },
          { label: 'Money out', val: fmt(totalOut, currency), color: C.red,              bg: C.redLight   },
          { label: 'Net',       val: fmt(net, currency),      color: net >= 0 ? C.green : C.red,
                                                    bg: net >= 0 ? C.greenLight : C.redLight    },
        ].map((p) => (
          <div
            key={p.label}
            style={{
              background: C.card,
              border: `1px solid ${C.border}`,
              boxShadow: SHADOW.card,
              borderRadius: 16,
              padding: '14px 18px 16px',
            }}
            className="summary-tile"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 500, color: C.textMid, marginBottom: 8 }}>
              <span style={{ width: 7, height: 7, borderRadius: 2, background: p.color }} />
              {p.label}
            </div>
            <div className="summary-value" style={{ fontFamily: FONT.display, fontSize: 22, fontWeight: 600, letterSpacing: '-0.03em', color: ink(p.label === 'Net' ? p.color : C.text) }}>{p.val}</div>
          </div>
        ))}
      </div>

      <Card style={{ padding: 0 }}>
        {/* Filters */}
        <div
          style={{
            padding: '16px 20px',
            display: 'flex',
            gap: 10,
            alignItems: 'center',
            borderBottom: `1px solid ${C.border}`,
            flexWrap: 'wrap',
          }}
        >
          <div className="search-wrap" style={{ position: 'relative', flex: '0 0 220px' }}>
            <span
              style={{
                position: 'absolute',
                left: 13,
                top: '50%',
                transform: 'translateY(-50%)',
                display: 'flex',
                color: C.textLight,
                pointerEvents: 'none',
              }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            </span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search transactions"
              className="field"
              style={{ paddingLeft: 38 }}
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as Category | 'All')}
            className="field"
            style={{ width: 'auto', fontSize: 13 }}
          >
            <option value="All">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | 'Income' | 'Expense')}
            className="field"
            style={{ width: 'auto', fontSize: 13 }}
          >
            <option value="All">Money in and out</option>
            <option value="Income">Money in</option>
            <option value="Expense">Money out</option>
          </select>
        </div>

        {/* Table */}
        <div className="table-scroll">
        <table className="tx-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${C.border}` }}>
              <th className="th-sort" style={thStyle('description')} onClick={() => toggleSort('description')}>
                Merchant <SortIcon col="description" />
              </th>
              <th style={thStyle()}>Category</th>
              <th className="th-sort hide-sm" style={thStyle('date')} onClick={() => toggleSort('date')}>
                Date <SortIcon col="date" />
              </th>
              <th className="th-sort" style={thStyle('amount')} onClick={() => toggleSort('amount')}>
                Amount <SortIcon col="amount" />
              </th>
              <th className="hide-sm" style={{ padding: '11px 20px' }} />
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
                  className="row-hover"
                  style={{ borderTop: `1px solid ${C.border}` }}
                >
                  <td style={{ padding: '14px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div
                        className="hide-sm"
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 11,
                          background: meta.color + '1f',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Icon name={meta.icon} size={18} color={ink(meta.color)} />
                      </div>
                      <div>
                        <div style={{ fontSize: 14, fontWeight: 600, color: C.text }}>
                          {tx.merchant || tx.description}
                        </div>
                        {tx.merchant && tx.merchant.toLowerCase() !== tx.description.toLowerCase() && (
                          <div className="hide-sm" style={{ fontSize: 12, color: C.textLight, marginTop: 2 }}>
                            {tx.description}
                          </div>
                        )}
                        <div className="show-sm" style={{ fontSize: 12, color: C.textLight, marginTop: 2 }}>
                          {fmtDate(tx.date)}
                        </div>
                        {tx.corrected && (
                          <div style={{ fontSize: 11, color: ink(C.brand), marginTop: 2 }}>Corrected</div>
                        )}
                        {unusual && (
                          <div
                            style={{ fontSize: 11, fontWeight: 600, color: ink(C.amber), marginTop: 2 }}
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
                        className="field"
                        style={{ width: 'auto', padding: '5px 30px 5px 10px', borderRadius: 9, fontSize: 13 }}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    ) : (
                      <Badge color={meta.color} bg={meta.color + '1f'}>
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
                  <td className="hide-sm" style={{ padding: '14px 20px', fontSize: 14, color: C.textMid }}>
                    {fmtDate(tx.date)}
                  </td>
                  <td
                    style={{
                      padding: '14px 20px',
                      fontFamily: FONT.display,
                      fontSize: 14,
                      fontWeight: 600,
                      color: ink(isPos ? C.green : C.text),
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isPos ? '+' : ''}{fmt(Math.abs(tx.amount), tx.currency ?? currency)}
                  </td>
                  <td className="hide-sm" style={{ padding: '14px 20px' }}>
                    {confirmDelete === tx.id ? (
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <button
                          onClick={() => { onDelete(tx.id); setConfirmDelete(null); }}
                          className="btn btn-sm btn-danger"
                        >
                          Delete
                        </button>
                        <button
                          onClick={() => setConfirmDelete(null)}
                          className="btn btn-sm btn-secondary"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setConfirmDelete(tx.id)}
                        className="btn btn-sm btn-ghost-danger"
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
        </div>

        {filtered.length === 0 && (
          <div style={{ padding: 48, textAlign: 'center', color: C.textLight, fontSize: 15 }}>
            No transactions match your filters
          </div>
        )}
      </Card>
    </div>
  );
}
