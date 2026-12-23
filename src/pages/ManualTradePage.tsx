// NEXORA FOREX — Opções Binárias: Rise/Fall e Touch/No Touch
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { IoChevronBack, IoAdd, IoRemove } from '../components/icons'
import { BotsProvider } from '../context/BotsContext'
import { useTrading } from '../context/TradingContext'
import { useAuth } from '../context/AuthContext'
import { useLoader } from '../context/LoaderContext'
import { manual, useManual, type ContractType, type TradeParams } from '../manual/manualStore'
import { ProChart } from '../manual/ProChart'
import { History, useTickSeq, useTradeLog } from '../manual/tradeLog'
import '../manual/manual.css'

const MODES: { label: string; types: ContractType[]; names: string[] }[] = [
  { label: 'Rise/Fall', types: ['CALL', 'PUT'], names: ['Rise', 'Fall'] },
  { label: 'Touch/No Touch', types: ['ONETOUCH', 'NOTOUCH'], names: ['Touch', 'No Touch'] },
]
const TYPE_LABEL: Record<ContractType, string> = {
  CALL: 'Rise', PUT: 'Fall', ONETOUCH: 'Touch', NOTOUCH: 'No Touch', ACCU: 'Accumulator',
}
const FALLBACK = ['100', '75', '50', '25', '10'].map((v) => ({
  symbol: `1HZ${v}V`, name: `Volatility ${v} (1s) Index`, isOpen: true,
}))

function ManualTrade() {
  const navigate = useNavigate()
  const { hide } = useLoader()
  const { balance, currency, isConnected } = useTrading()
  const { currentAccount } = useAuth()
  const m = useManual()

  const [mode, setMode] = useState(0)
  const [stake, setStake] = useState(2)
  const [dur, setDur] = useState(5)
  const [unit, setUnit] = useState<'ticks' | 's' | 'm'>('ticks')
  const [off, setOff] = useState('+1.00')
  const md = MODES[mode]
  const isTouch = mode === 1

  useEffect(() => { hide(); manual.enter(); return () => manual.leave() }, []) // eslint-disable-line

  const tick = useTickSeq(m.prices, m.symbol)
  const log = useTradeLog(m.open, m.result)

  const buy = (type: ContractType) => {
    const p: TradeParams = { stake, duration: dur, durationUnit: unit }
    if (isTouch) p.barrier = off
    const entry = m.prices[m.prices.length - 1]
    const offset = parseFloat(off)
    const seconds = unit === 'm' ? dur * 60 : dur
    if (entry != null) log.prepare({
      entry, label: TYPE_LABEL[type], up: type === 'CALL' || type === 'ONETOUCH',
      barrier: !isTouch ? null : /^[+-]/.test(off) ? entry + offset : offset,
      seq: tick.seq, epoch: tick.epoch,
      ticks: unit === 'ticks' ? dur : Math.round(seconds / (m.symbol.startsWith('1HZ') ? 1 : 2)),
    })
    manual.buy(type, p)
  }

  const spot = m.prices.length ? m.prices[m.prices.length - 1] : null
  const offN = parseFloat(off)
  const barrier = isTouch && spot != null && !Number.isNaN(offN) ? spot + offN : null
  const list = m.symbols.length ? m.symbols : FALLBACK
  const loginid = String(currentAccount?.account_id || currentAccount?.loginid || '')
  const canBuy = isConnected && stake >= 0.35 && (!isTouch || !Number.isNaN(offN))

  return (
    <div className="mt-page">
      {m.result && (
        <div key={m.result.id} className={'mt-toast ' + (m.result.won ? 'win' : 'loss')} role="status">
          {m.result.won ? 'Ganhou' : 'Perdeu'}{' '}
          <b className="num">{m.result.profit >= 0 ? '+' : '−'}{Math.abs(m.result.profit).toFixed(2)} {currency}</b>
        </div>
      )}

      <header className="mt-head">
        <button className="btn-ghost mt-back" onClick={() => navigate('/escolher?trocar=1')} aria-label="Trocar de operações">
          <IoChevronBack size={20} />
        </button>
        <h1>Opções Binárias</h1>
        <div className="mt-acc">
          <small>{/^(VRT|DOT)/i.test(loginid) ? 'Conta Demo' : 'Conta Real'}</small>
          <b className="num">{balance.toFixed(2)} {currency}</b>
        </div>
      </header>

      <div className="mt-bar">
        <select className="mt-select" value={m.symbol} onChange={(e) => manual.setSymbol(e.target.value)} aria-label="Mercado">
          {list.map((x) => <option key={x.symbol} value={x.symbol} disabled={!x.isOpen}>{x.name || x.symbol}</option>)}
        </select>
        <div className="mt-tabs" role="tablist">
          {MODES.map((x, i) => (
            <button key={x.label} role="tab" aria-selected={i === mode}
              className={'mt-tab' + (i === mode ? ' on' : '')} onClick={() => setMode(i)}>{x.label}</button>
          ))}
        </div>
      </div>

      <main className="mt-grid">
        <section className="card mt-chart">
          <div className="mt-chart-head">
            <span>{list.find((x) => x.symbol === m.symbol)?.name ?? m.symbol}</span>
            <b className="num">{spot != null ? spot.toFixed(m.pip) : '—'}</b>
          </div>
          <ProChart key={m.symbol} prices={m.prices} pip={m.pip} seq={tick.seq} barrier={barrier}
            marks={log.marks.filter((x) => x.symbol === m.symbol && x.epoch === tick.epoch)} />
        </section>

        <aside className="card mt-panel">
          <div className="mt-fields">
            <div className="mt-field">
              <label>Duração</label>
              <div className="mt-row">
                <input type="number" inputMode="numeric" min={1} value={dur}
                  onChange={(e) => setDur(Math.max(1, parseInt(e.target.value) || 1))} />
                <select value={unit} onChange={(e) => setUnit(e.target.value as 'ticks' | 's' | 'm')}>
                  <option value="ticks">Ticks</option>
                  <option value="s">Segundos</option>
                  <option value="m">Minutos</option>
                </select>
              </div>
            </div>
            {isTouch && (
              <div className="mt-field">
                <label>Barreira (distância ao preço)</label>
                <input type="text" inputMode="decimal" value={off} onChange={(e) => setOff(e.target.value)} />
              </div>
            )}
            <div className="mt-field">
              <label>Entrada ({currency})</label>
              <div className="mt-step">
                <button aria-label="Diminuir entrada" onClick={() => setStake((v) => Math.max(0.35, +(v - 1).toFixed(2)))}><IoRemove /></button>
                <input type="number" inputMode="decimal" min={0.35} step="0.01" value={stake}
                  onChange={(e) => setStake(parseFloat(e.target.value) || 0)} />
                <button aria-label="Aumentar entrada" onClick={() => setStake((v) => +(v + 1).toFixed(2))}><IoAdd /></button>
              </div>
            </div>
          </div>

          {!isConnected && <p className="mt-error" role="status">A ligar ao servidor…</p>}
          {m.error && <p className="mt-error" role="alert">{m.error}</p>}

          <div className="mt-actions">
            {md.types.map((t, i) => (
              <button key={t} className={'mt-buy ' + (i === 0 ? 'up' : 'down')} disabled={!canBuy} onClick={() => buy(t)}>
                <span>{md.names[i]}</span>
              </button>
            ))}
          </div>
        </aside>
      </main>

      {m.open.length > 0 && (
        <section className="card mt-pos" aria-label="Posições abertas">
          {m.open.map((o) => (
            <div key={o.ref} className="mt-pos-row">
              <div><b>{TYPE_LABEL[o.type]}</b><small>{o.symbol}</small></div>
              <span className="num">{o.stake.toFixed(2)}</span>
              <span>{o.status === 'buying' ? 'A comprar…' : 'Em curso'}</span>
            </div>
          ))}
        </section>
      )}
      <History rows={log.rows} remove={log.remove} clear={log.clear} />
    </div>
  )
}

export default function ManualTradePage() {
  const navigate = useNavigate()
  useEffect(() => { if (!localStorage.getItem('token')) navigate('/escolher?trocar=1') }, []) // eslint-disable-line
  return <BotsProvider><ManualTrade /></BotsProvider>
}
