// src/components/AdminCopyPanel.tsx — Admin: gestão do Copy Trade
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  TbRefresh, TbUserPlus, TbPencil, TbPlayerPause, TbPlayerPlay, TbTrash,
  TbShieldCheck, TbHistory, TbPlugConnectedX, TbChevronUp, TbChevronDown,
  TbUsers, TbBroadcast, TbX, TbAlertTriangle,
} from 'react-icons/tb'
import { api } from '../lib/api'
import type { AdminCopyMaster, AdminCopyCandidate } from '../lib/api'
import AdminSystemPanel from '../pages/AdminSystemPanel'
import '../styles/copy.css'
import '../styles/copy-admin.css'

const errText = (e: unknown, f: string) => (e instanceof Error && e.message ? e.message : f)
const money = (n: number | null) =>
  n == null ? '—' : `${n > 0 ? '+' : ''}${n.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const when = (ts: number | null) => (ts ? new Date(ts).toLocaleString('pt-PT') : 'sem operações')
const clock = (ts: number) => new Date(ts).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

// vazio → null; texto inválido → NaN
const toNum = (s: string) => (s.trim() === '' ? null : Number(s.trim().replace(',', '.')))

// O formato de /engine pode ser lista ou mapa
function engineCount(x: unknown): number | null {
  if (Array.isArray(x)) return x.length
  return x && typeof x === 'object' ? Object.keys(x).length : null
}

type Modal = { master: AdminCopyMaster | null } | null
type Confirm = { title: string; text: string; label: string; onYes: () => void } | null
type LogKind = 'ok' | 'warn' | 'bad'
type LogEntry = { id: number; ts: number; kind: LogKind; text: string }

export default function AdminCopyPanel() {
  const [masters, setMasters] = useState<AdminCopyMaster[]>([])
  const [engine, setEngine] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [modal, setModal] = useState<Modal>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [open, setOpen] = useState(true)

  // Registo de acções desta sessão. Vive só em memória: ao recarregar a página começa vazio.
  const [log, setLog] = useState<LogEntry[]>([])
  const addLog = useCallback((kind: LogKind, text: string) => {
    setLog((prev) => [{ id: Date.now() + Math.random(), ts: Date.now(), kind, text }, ...prev].slice(0, 50))
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [m, e] = await Promise.all([api.getAdminCopyMasters(), api.getAdminCopyEngine().catch(() => null)])
      setMasters(m.masters)
      setEngine(engineCount(e?.listening))
    } catch (err) {
      setError(errText(err, 'Não foi possível carregar os traders mestre.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const act = async (id: string, okMsg: string, fn: () => Promise<unknown>, kind: LogKind = 'ok') => {
    setBusyId(id)
    try {
      await fn()
      addLog(kind, okMsg)
      await load()
    } catch (err) {
      const msg = errText(err, 'Não foi possível concluir a acção.')
      setError(msg)
      addLog('bad', `${okMsg} — falhou: ${msg}`)
    } finally {
      setBusyId(null)
    }
  }

  const askRemove = (m: AdminCopyMaster) =>
    setConfirm({
      title: `Remover ${m.displayName}?`,
      text: `Os ${m.followers} seguidor(es) deixam de copiar este trader. Esta acção não pode ser desfeita.`,
      label: 'Remover',
      onYes: () => act(m.id, `${m.displayName} removido`, () => api.deleteCopyMaster(m.id), 'warn'),
    })

  const toggle = (m: AdminCopyMaster) =>
    act(m.id, `${m.displayName} ${m.active ? 'pausado' : 'activado'}`, () => api.updateCopyMaster(m.id, { active: !m.active }))

  const activeMasters = useMemo(() => masters.filter((m) => m.active), [masters])
  const totalFollowers = useMemo(() => masters.reduce((s, m) => s + m.followers, 0), [masters])

  // "Desconectar": pára a cópia de todos os traders activos (sem os apagar)
  const askPauseAll = () =>
    setConfirm({
      title: 'Pausar todos os traders?',
      text: `${activeMasters.length} trader(s) activo(s) deixam de ser copiados. Podes reactivá-los um a um.`,
      label: 'Pausar todos',
      onYes: () =>
        act('all', `${activeMasters.length} trader(s) pausados`, () =>
          Promise.all(activeMasters.map((m) => api.updateCopyMaster(m.id, { active: false }))), 'warn'),
    })

  return (
    <>
      <section className="card cpa">
        {/* ── Cabeçalho ── */}
        <header className="cpa-head">
          <h2 className="cpa-title"><TbShieldCheck size={22} /> Mesa de Copy Trade</h2>
          <div className="cpa-head-actions">
            <button className="btn-ghost cpa-btn" onClick={load} disabled={loading} aria-label="Actualizar">
              <TbRefresh size={16} className={loading ? 'cpa-spin' : undefined} />
              <span className="cp-hide-sm">Actualizar</span>
            </button>
            <button className="btn-primary cpa-btn" onClick={() => setModal({ master: null })}>
              <TbUserPlus size={16} /> <span>Promover</span>
            </button>
            <button
              className="btn-ghost cpa-btn cpa-icon"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label={open ? 'Recolher painel' : 'Expandir painel'}
            >
              {open ? <TbChevronUp size={18} /> : <TbChevronDown size={18} />}
            </button>
          </div>
        </header>

        {open && (
          <>
            {error && (
              <div className="cp-msg cp-msg--error" role="alert">
                <TbAlertTriangle size={16} />
                <span style={{ flex: 1 }}>{error}</span>
                <button className="cpa-x" onClick={() => setError(null)} aria-label="Fechar aviso"><TbX size={14} /></button>
              </div>
            )}

            {/* ── Indicadores ── */}
            <div className="cp-kpis">
              <div className="card cp-kpi"><span>Traders mestre</span><strong>{masters.length}</strong><small>{activeMasters.length} activos</small></div>
              <div className="card cp-kpi"><span>Seguidores</span><strong>{totalFollowers}</strong><small>no total</small></div>
              <div className="card cp-kpi cp-kpi--wide"><span>Motor de cópia</span><strong>{engine ?? '—'}</strong><small>traders a serem escutados</small></div>
            </div>

            {/* ── Perfis de trader mestre ── */}
            <div>
              <div className="cp-block-title">
                <h3 className="cpa-sub"><TbUsers size={16} /> Perfis de trader mestre</h3>
                <small>{masters.length}</small>
              </div>

              {loading && !masters.length && <p className="cp-faint">A carregar…</p>}
              {!loading && !error && !masters.length && <div className="cp-empty">Ainda não há traders mestre. Usa “Promover” para adicionar o primeiro.</div>}

              <div className="cp-masters">
                {masters.map((m) => {
                  const busy = busyId === m.id || busyId === 'all'
                  return (
                    <article key={m.id} className={`card cp-master${m.active ? '' : ' cpa-paused'}`}>
                      <div className="cp-master-head">
                        <span className={`cp-rank${m.position <= 3 ? ' cp-rank--top' : ''}`}>#{m.position}</span>
                        <div className="cp-master-name">
                          <strong>{m.displayName}</strong>
                          <span className="cpa-wrap">{m.email}</span>
                        </div>
                      </div>

                      <div className="cpa-tags">
                        <span className={`cp-tag cp-tag--${m.accountType === 'real' ? 'real' : 'demo'}`}>{m.accountType === 'real' ? 'Real' : 'Demo'}</span>
                        <span className={`cp-tag cp-tag--${m.active ? 'ok' : 'bad'}`}>{m.active ? 'Activo' : 'Pausado'}</span>
                        {m.status === 'pat_invalid' && <span className="cp-tag cp-tag--bad">PAT inválido</span>}
                      </div>

                      <div className="cp-master-stats">
                        <div className="cp-stat"><span>Confiança</span><strong>{m.confidence == null ? '—' : `${m.confidence}%`}</strong></div>
                        <div className="cp-stat"><span>Lucro somado</span><strong className={(m.profitTotal ?? 0) < 0 ? 'cp-neg' : 'cp-pos'}>{money(m.profitTotal)}</strong></div>
                        <div className="cp-stat"><span>Seguidores</span><strong>{m.followers}</strong></div>
                      </div>

                      <p className="cp-faint">Conta {m.accountId} · {m.copiedTrades} cópias · última: {when(m.lastTradeAt)}</p>

                      <div className="cpa-actions">
                        <button className="btn-ghost cpa-btn" disabled={busy} onClick={() => setModal({ master: m })}>
                          <TbPencil size={15} /> Editar
                        </button>
                        <button className="btn-ghost cpa-btn" disabled={busy} onClick={() => toggle(m)}>
                          {m.active ? <TbPlayerPause size={15} /> : <TbPlayerPlay size={15} />} {m.active ? 'Pausar' : 'Activar'}
                        </button>
                        <button className="btn-ghost cpa-btn cpa-danger" disabled={busy} onClick={() => askRemove(m)}>
                          <TbTrash size={15} /> Remover
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>

            {/* ── Histórico de operações (sessão actual) ── */}
            <div>
              <div className="cp-block-title">
                <h3 className="cpa-sub"><TbHistory size={16} /> Histórico de operações</h3>
                <button className="btn-ghost cpa-btn cpa-btn--sm" onClick={() => setLog([])} disabled={!log.length}>
                  <TbTrash size={14} /> Limpar
                </button>
              </div>

              {log.length === 0 ? (
                <div className="cp-empty">Sem operações nesta sessão. O histórico começa vazio sempre que a página é carregada.</div>
              ) : (
                <ul className="cpa-log">
                  {log.map((l) => (
                    <li key={l.id} className={`cpa-log-item cpa-log--${l.kind}`}>
                      <time>{clock(l.ts)}</time>
                      <span>{l.text}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* ── Zona de ações ── */}
            <div className="cpa-zone">
              <div>
                <strong><TbBroadcast size={15} /> Controlo geral</strong>
                <p className="cp-faint">Pausa a cópia de todos os traders de uma vez. Os perfis e seguidores mantêm-se.</p>
              </div>
              <button className="btn-ghost cpa-btn cpa-danger" onClick={askPauseAll} disabled={!activeMasters.length || busyId === 'all'}>
                <TbPlugConnectedX size={16} /> Pausar todos
              </button>
            </div>
          </>
        )}

        {modal && <MasterForm master={modal.master} onClose={() => setModal(null)} onDone={(msg) => { setModal(null); addLog('ok', msg); load() }} />}
        {confirm && (
          <ConfirmDialog
            {...confirm}
            onCancel={() => setConfirm(null)}
            onConfirm={() => { const fn = confirm.onYes; setConfirm(null); fn() }}
          />
        )}
      </section>

      <AdminSystemPanel />
    </>
  )
}

function ConfirmDialog({ title, text, label, onCancel, onConfirm }: {
  title: string; text: string; label: string; onCancel: () => void; onConfirm: () => void
}) {
  return (
    <div className="glass-overlay" role="alertdialog" aria-modal="true" aria-labelledby="cpa-confirm-title">
      <div className="glass-sheet" style={{ maxWidth: 400 }}>
        <div className="glass-sheet-header"><strong id="cpa-confirm-title" style={{ color: 'var(--white)' }}>{title}</strong></div>
        <div className="cp-modal-body"><p className="cp-muted">{text}</p></div>
        <div className="cp-modal-actions">
          <button className="btn-ghost" onClick={onCancel}>Cancelar</button>
          <button className="btn-primary cpa-confirm-yes" onClick={onConfirm}>{label}</button>
        </div>
      </div>
    </div>
  )
}

// Promover (master = null) ou editar
function MasterForm({ master, onClose, onDone }: { master: AdminCopyMaster | null; onClose: () => void; onDone: (msg: string) => void }) {
  const [candidates, setCandidates] = useState<AdminCopyCandidate[] | null>(null)
  const [userId, setUserId] = useState('')
  const [name, setName] = useState(master?.displayName ?? '')
  const [position, setPosition] = useState(String(master?.position ?? ''))
  const [confidence, setConfidence] = useState(String(master?.confidence ?? ''))
  const [profit, setProfit] = useState(String(master?.profitTotal ?? ''))
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (master) return
    api.getAdminCopyCandidates()
      .then((r) => setCandidates(r.candidates))
      .catch((e) => { setCandidates([]); setErr(errText(e, 'Não foi possível carregar os candidatos.')) })
  }, [master])

  const submit = async () => {
    const pos = toNum(position)
    const conf = toNum(confidence)
    const pro = toNum(profit)
    if (!master && !userId) return setErr('Escolhe um utilizador.')
    if (pos !== null && (!Number.isInteger(pos) || pos < 1)) return setErr('A posição é um inteiro a partir de 1.')
    if (conf !== null && !(conf >= 0 && conf <= 100)) return setErr('A confiança vai de 0 a 100.')
    if (pro !== null && !Number.isFinite(pro)) return setErr('O lucro tem de ser um número.')

    const data = {
      ...(name.trim() ? { displayName: name.trim() } : {}),
      ...(pos !== null ? { position: pos } : {}),
      confidence: conf,
      profitTotal: pro,
    }
    setSaving(true)
    setErr(null)
    try {
      if (master) await api.updateCopyMaster(master.id, data)
      else await api.createCopyMaster({ userId, ...data })
      onDone(master ? `${master.displayName} actualizado` : 'Novo trader mestre promovido')
    } catch (e) {
      setErr(errText(e, 'Não foi possível guardar.'))
      setSaving(false)
    }
  }

  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="cp-field">{label}
      <input className="cp-input" value={value} onChange={(e) => set(e.target.value)} />
    </label>
  )

  return (
    <div className="glass-overlay" role="dialog" aria-modal="true">
      <div className="glass-sheet" style={{ maxWidth: 480, maxHeight: '90dvh', overflowY: 'auto' }}>
        <div className="glass-sheet-header"><strong style={{ color: 'var(--white)' }}>{master ? `Editar ${master.displayName}` : 'Promover trader mestre'}</strong></div>
        <div className="cp-modal-body">
          {!master && (
            <label className="cp-field">Utilizador com PAT válido
              <select className="cp-input" value={userId} onChange={(e) => setUserId(e.target.value)}>
                <option value="">{candidates === null ? 'A carregar…' : candidates.length ? 'Escolher…' : 'Nenhum disponível'}</option>
                {candidates?.map((c) => (
                  <option key={c.userId} value={c.userId}>{c.fullName || c.email} ({c.accountType}, {c.accountId})</option>
                ))}
              </select>
            </label>
          )}
          {field('Nome mostrado', name, setName)}
          {field('Posição na lista', position, setPosition)}
          {field('Confiança (0 a 100)', confidence, setConfidence)}
          {field('Lucro somado', profit, setProfit)}
          {err && <p className="cp-form-err">{err}</p>}
        </div>
        <div className="cp-modal-actions">
          <button className="btn-ghost" onClick={onClose} disabled={saving}>Cancelar</button>
          <button className="btn-primary" onClick={submit} disabled={saving}>{saving ? 'A guardar…' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  )
}
