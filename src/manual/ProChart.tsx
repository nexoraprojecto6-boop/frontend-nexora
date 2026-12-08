import { useEffect, useRef, useState, PointerEvent } from 'react'
import type { Mark } from './tradeLog'

type Tool = 'cursor' | 'hline' | 'trend' | 'measure'
type Pt = { i: number; v: number } // i = número absoluto do tick
type Draw = { kind: Exclude<Tool, 'cursor'>; a: Pt; b: Pt }
const TOOLS: [Tool, string][] = [['cursor', 'Cursor'], ['hline', 'Linha'], ['trend', 'Tendência'], ['measure', 'Medir']]

function average(p: number[], n: number, exp: boolean) {
  let e = p[0]
  return p.map((v, i) => {
    if (exp) return (e = e + (2 / (n + 1)) * (v - e))
    const s = p.slice(Math.max(0, i - n + 1), i + 1)
    return s.reduce((a, b) => a + b, 0) / s.length
  })
}

export function ProChart({ prices, pip, seq, barrier, marks }: {
  prices: number[]; pip: number; seq: number; barrier: number | null; marks: Mark[]
}) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 320, h: 320 })
  const [span, setSpan] = useState(80)
  const [tool, setTool] = useState<Tool>('cursor')
  const [draws, setDraws] = useState<Draw[]>([])
  const [first, setFirst] = useState<Pt | null>(null)
  const [hover, setHover] = useState<Pt | null>(null)
  const [sma, setSma] = useState(false)
  const [ema, setEma] = useState(false)

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }))
    if (box.current) ro.observe(box.current)
    return () => ro.disconnect()
  }, [])

  const { w, h } = size
  const R = 68
  const view = prices.slice(-span)
  const start = seq - view.length + 1
  const ahead = Math.round(span * 0.2) // espaço para o fim do contrato
  const levels = [...view, ...(barrier != null ? [barrier] : []),
    ...marks.flatMap((m) => [m.entry, ...(m.barrier != null ? [m.barrier] : [])])]
  const min = levels.length ? Math.min(...levels) : 0
  const max = levels.length ? Math.max(...levels) : 1
  const pad = (max - min) * 0.1 || 1
  const lo = min - pad, hi = max + pad
  const x = (i: number) => ((i - start) / Math.max(1, view.length - 1 + ahead)) * (w - R)
  const y = (v: number) => ((hi - v) / (hi - lo)) * (h - 8) + 4
  const path = (s: number[]) => s.map((v, k) => `${k ? 'L' : 'M'}${x(start + k)},${y(v)}`).join('')
  const last = view[view.length - 1]

  const point = (e: PointerEvent): Pt => {
    const r = e.currentTarget.getBoundingClientRect()
    return {
      i: Math.round(start + ((e.clientX - r.left) / (w - R)) * (view.length - 1 + ahead)),
      v: hi - ((e.clientY - r.top - 4) / (h - 8)) * (hi - lo),
    }
  }
  const tap = (e: PointerEvent) => {
    const p = point(e)
    setHover(p)
    if (tool === 'cursor') return
    if (tool === 'hline') return setDraws((d) => [...d, { kind: 'hline', a: p, b: p }])
    if (!first) return setFirst(p)
    setDraws((d) => [...d, { kind: tool, a: first, b: p }])
    setFirst(null)
  }

  const level = (v: number, color: string, label: string, dash = '7 4') => (
    <g>
      <line x1={0} x2={w - R} y1={y(v)} y2={y(v)} stroke={color} strokeWidth={2} strokeDasharray={dash} />
      <rect x={w - R} y={y(v) - 10} width={R} height={20} rx={3} fill={color} />
      <text x={w - R + 5} y={y(v) + 4} fontSize={11} fill="#fff">{v.toFixed(pip)}</text>
      <text x={6} y={y(v) - 5} fontSize={11} fontWeight={600} fill={color}>{label}</text>
    </g>
  )
  const chip = (on: boolean, label: string, click: () => void) => (
    <button key={label} onClick={click} aria-pressed={on} style={{
      padding: '6px 10px', fontSize: 12, borderRadius: 4, border: '1px solid #d6dadd',
      background: on ? '#1f2937' : '#fff', color: on ? '#fff' : '#333', whiteSpace: 'nowrap',
    }}>{label}</button>
  )

  return (
    <div style={{ background: '#fff', borderRadius: 6, overflow: 'hidden' }}>
      <div style={{ display: 'flex', gap: 6, padding: 8, overflowX: 'auto', borderBottom: '1px solid #eceff1' }}>
        {TOOLS.map(([t, label]) => chip(tool === t, label, () => { setTool(t); setFirst(null) }))}
        {chip(sma, 'SMA 20', () => setSma(!sma))}
        {chip(ema, 'EMA 9', () => setEma(!ema))}
        {chip(false, '+', () => setSpan((s) => Math.max(20, s - 20)))}
        {chip(false, '−', () => setSpan((s) => Math.min(300, s + 20)))}
        {chip(false, 'Limpar', () => { setDraws([]); setFirst(null) })}
      </div>
      <div ref={box} style={{ height: 'clamp(280px, 52vh, 540px)' }}>
        <svg width={w} height={h} onPointerDown={tap} onPointerMove={(e) => setHover(point(e))}
          onPointerLeave={() => setHover(null)} style={{ display: 'block', touchAction: 'pan-y', cursor: 'crosshair' }}>
          {[0, 1, 2, 3, 4].map((k) => {
            const v = lo + ((hi - lo) * (k + 0.5)) / 5
            return (
              <g key={k}>
                <line x1={0} x2={w - R} y1={y(v)} y2={y(v)} stroke="#eef0f2" />
                <text x={w - R + 5} y={y(v) + 4} fontSize={11} fill="#8a9199">{v.toFixed(pip)}</text>
              </g>
            )
          })}
          {view.length > 1 && <path d={`${path(view)}L${x(seq)},${h}L${x(start)},${h}Z`} fill="rgba(20,30,45,.07)" />}
          <path d={path(view)} fill="none" stroke="#1f2937" strokeWidth={1.6} />
          {sma && <path d={path(average(prices, 20, false).slice(-span))} fill="none" stroke="#2563eb" strokeWidth={1.4} />}
          {ema && <path d={path(average(prices, 9, true).slice(-span))} fill="none" stroke="#d97706" strokeWidth={1.4} />}
          {barrier != null && level(barrier, '#7c3aed', 'Barreira (próxima compra)')}
          {marks.map((m) => (
            <g key={m.ref}>
              {m.barrier != null && level(m.barrier, '#d9480f', `Barreira ${m.label}`)}
              {level(m.entry, '#64748b', '', '2 3')}
              <line x1={x(m.seq)} x2={x(m.seq)} y1={0} y2={h} stroke="#64748b" />
              {m.ticks > 0 && <line x1={x(m.seq + m.ticks)} x2={x(m.seq + m.ticks)} y1={0} y2={h} stroke="#e11d48" strokeDasharray="4 3" />}
              <circle cx={x(m.seq)} cy={y(m.entry)} r={6} fill={m.up ? '#0f9d76' : '#e11d48'} stroke="#fff" strokeWidth={2} />
              <text x={x(m.seq) + 9} y={y(m.entry) + 15} fontSize={11} fontWeight={700} fill="#111">{m.label} {m.stake}</text>
            </g>
          ))}
          {draws.map((d, k) => d.kind === 'hline' ? <g key={k}>{level(d.a.v, '#0891b2', '', '0')}</g> : (
            <g key={k}>
              <line x1={x(d.a.i)} y1={y(d.a.v)} x2={x(d.b.i)} y2={y(d.b.v)} stroke="#0891b2" strokeWidth={2} />
              {d.kind === 'measure' && (
                <text x={x(d.b.i)} y={y(d.b.v) - 8} fontSize={12} fontWeight={700} fill="#0e7490" textAnchor="end">
                  {(d.b.v - d.a.v).toFixed(pip)} ({(((d.b.v - d.a.v) / d.a.v) * 100).toFixed(3)}%) · {d.b.i - d.a.i} ticks
                </text>
              )}
            </g>
          ))}
          {first && <circle cx={x(first.i)} cy={y(first.v)} r={4} fill="#0891b2" />}
          {last != null && level(last, '#111827', '', '1 3')}
          {hover && (
            <g pointerEvents="none" stroke="#94a3b8" strokeDasharray="3 3">
              <line x1={x(hover.i)} x2={x(hover.i)} y1={0} y2={h} />
              <line x1={0} x2={w - R} y1={y(hover.v)} y2={y(hover.v)} />
              <text x={w - R - 6} y={y(hover.v) - 5} fontSize={11} textAnchor="end" fill="#475569" stroke="none">{hover.v.toFixed(pip)}</text>
            </g>
          )}
        </svg>
      </div>
    </div>
  )
}
