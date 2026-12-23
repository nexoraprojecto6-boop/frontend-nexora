import { IoClose } from '../components/icons'
import { useEffect, useRef, useState } from 'react'
import type { OpenContract } from './manualStore'

export interface Mark {
  ref: string; symbol: string; label: string; up: boolean; stake: number
  entry: number; barrier: number | null; seq: number; ticks: number; epoch: number
}
type Pending = Omit<Mark, 'ref' | 'stake' | 'symbol'>
interface Row { id: number; symbol: string; label: string; stake: number; profit: number; won: boolean }
const KEY = 'nexora_trade_history'
const load = (): Row[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }

// Conta os ticks; "epoch" muda quando o mercado ou o histórico é recarregado
export function useTickSeq(prices: number[], symbol: string) {
  const r = useRef({ prices, symbol, seq: prices.length, epoch: 0 })
  const c = r.current
  if (prices !== c.prices) {
    if (symbol !== c.symbol || !c.prices.length || prices.length - c.prices.length > 1) {
      c.epoch++
      c.seq = prices.length
    } else c.seq++
    c.prices = prices
    c.symbol = symbol
  }
  return c
}

export function useTradeLog(open: OpenContract[], result: { id: number; won: boolean; profit: number } | null) {
  const [marks, setMarks] = useState<Mark[]>([])
  const [rows, setRows] = useState<Row[]>(load)
  const pending = useRef<Pending | null>(null)
  const prev = useRef(open)
  const seen = useRef(result?.id)

  useEffect(() => {
    const added = open.find((o) => !prev.current.some((p) => p.ref === o.ref))
    const gone = prev.current.find((p) => !open.some((o) => o.ref === p.ref))
    prev.current = open
    if (added && pending.current) {
      const mark = { ...pending.current, ref: added.ref, stake: added.stake, symbol: added.symbol }
      pending.current = null
      setMarks((m) => [...m, mark])
    }
    if (gone) setMarks((m) => m.filter((x) => x.ref !== gone.ref))
    if (gone && result && result.id !== seen.current) {
      seen.current = result.id
      const label = gone.type === 'CALL' ? 'Rise' : gone.type === 'PUT' ? 'Fall' : gone.type === 'ONETOUCH' ? 'Touch' : 'No Touch'
      setRows((r) => [{ id: result.id, symbol: gone.symbol, label, stake: gone.stake, profit: result.profit, won: result.won }, ...r].slice(0, 100))
    }
  }, [open, result])

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(rows)) } catch { /* sem espaço */ } }, [rows])

  return {
    // A entrada e a barreira reais (vindas da Deriv) substituem a estimativa
    marks: marks.map((mk) => {
      const o = open.find((x) => x.ref === mk.ref)
      return { ...mk, entry: o?.entry ?? mk.entry, barrier: o?.barrier ?? mk.barrier }
    }),
    rows,
    prepare: (p: Pending) => { pending.current = p },
    remove: (id: number) => setRows((r) => r.filter((x) => x.id !== id)),
    clear: () => setRows([]),
  }
}

export function History({ rows, remove, clear }: { rows: Row[]; remove: (id: number) => void; clear: () => void }) {
  return (
    <section className="card" style={{ padding: 14, marginTop: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <strong>Histórico de trades</strong>
        {rows.length > 0 && (
          <button className="btn-ghost" style={{ padding: '6px 12px' }}
            onClick={() => window.confirm('Apagar todo o histórico deste aparelho?') && clear()}>Apagar tudo</button>
        )}
      </div>
      {!rows.length && <p style={{ color: 'var(--text-faint)', fontSize: 13 }}>Os contratos fechados aparecem aqui.</p>}
      <div style={{ maxHeight: 320, overflowY: 'auto' }}>
        {rows.map((r) => (
          <div key={r.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto auto', gap: 10, alignItems: 'center', padding: '8px 0', borderTop: '1px solid var(--border)', fontSize: 13 }}>
            <span style={{ minWidth: 0 }}>
              <b>{r.label}</b> · {r.symbol}
              <small style={{ display: 'block', color: 'var(--text-faint)' }}>{new Date(r.id).toLocaleString('pt-PT')} · entrada {r.stake.toFixed(2)}</small>
            </span>
            <b className="tabular" style={{ color: r.won ? 'var(--green)' : 'var(--red-hi)' }}>{r.profit >= 0 ? '+' : ''}{r.profit.toFixed(2)}</b>
            <button className="btn-ghost" style={{ padding: '4px 10px' }} onClick={() => remove(r.id)} aria-label="Apagar este registo"><IoClose /></button>
          </div>
        ))}
      </div>
    </section>
  )
}
