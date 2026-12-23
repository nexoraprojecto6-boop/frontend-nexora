// src/components/AdminCopyPanel.tsx — Admin: gestão do Copy Trade (completo)
import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { TbRefresh, TbUserPlus, TbPencil, TbPlayerPause, TbPlayerPlay, TbTrash, TbShieldCheck } from 'react-icons/tb'
import { api } from '../lib/api'
import type { AdminCopyMaster, AdminCopyCandidate } from '../lib/api'
import '../styles/copy.css'

const errText = (e: unknown, f: string) => (e instanceof Error && e.message ? e.message : f)
const money = (n: number | null) =>
  n == null ? '—' : `${n > 0 ? '+' : ''}${n.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const when = (ts: number | null) => (ts ? new Date(ts).toLocaleString('pt-PT') : 'sem operações')

// vazio → null; texto inválido → NaN
const toNum = (s: string) => (s.trim() === '' ? null : Number(s.trim().replace(',', '.')))

// O formato de /engine pode ser lista ou mapa
function engineCount(x: unknown): number | null {
  if (Array.isArray(x)) return x.length
  return x && typeof x === 'object' ? Object.keys(x).length : null
}

type Modal = { master: AdminCopyMaster | null } | null

export default function AdminCopyPanel() {
  const [masters, setMasters] = useState<AdminCopyMaster[]>([])
  const [engine, setEngine] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [modal, setModal] = useState<Modal>(null)
  const [demos, setDemos] = useState<{ userId: string; email: string; fullName: string; accountId: string }[]>([])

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

  const loadDemos = useCallback(() => {
    api.getAdminCopyDemoAccounts().then((r) => setDemos(r.accounts)).catch((e) => setError(errText(e, 'Não foi possível carregar as contas demo.')))
  }, [])
  useEffect(() => { loadDemos() }, [loadDemos])

  const removeDemo = async (userId: string, name: string) => {
    if (!window.confirm(`Remover a conta demo de ${name}? Terá de colocar o PAT de novo.`)) return
    await act(userId, () => api.removeCopyDemoAccount(userId))
    loadDemos()
  }

  const act = async (id: string, fn: () => Promise<unknown>) => {
    setBusyId(id)
    try {
      await fn()
      await load()
    } catch (err) {
      setError(errText(err, 'Não foi possível concluir a acção.'))
    } finally {
      setBusyId(null)
    }
  }

  const remove = (m: AdminCopyMaster) => {
    if (window.confirm(`Remover ${m.displayName}? Os ${m.followers} seguidor(es) deixam de copiar.`)) {
      act(m.id, () => api.deleteCopyMaster(m.id))
    }
  }

  return (
    <div className="card cp-desk" style={{ padding: 18, marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <strong style={{ color: 'var(--white)', fontSize: 18, flex: 1 }} className="cp-title"><TbShieldCheck size={22} /> Mesa de Copy Trade</strong>
          <button className="btn-ghost" style={{ padding: '8px 12px' }} onClick={load} disabled={loading}><TbRefresh size={16} /> Actualizar</button>
          <button className="btn-primary" style={{ padding: '8px 14px' }} onClick={() => setModal({ master: null })}><TbUserPlus size={16} /> Promover trader</button>
        </div>

        <div className="cp-kpis">
          <div className="card cp-kpi"><span>Traders mestre</span><strong>{masters.length}</strong><small>{masters.filter((m) => m.active).length} activos</small></div>
          <div className="card cp-kpi"><span>Seguidores</span><strong>{masters.reduce((s, m) => s + m.followers, 0)}</strong><small>no total</small></div>
          <div className="card cp-kpi cp-kpi--wide"><span>Motor de cópia</span><strong>{engine ?? '—'}</strong><small>traders a serem escutados</small></div>
        </div>

        {error && <p className="cp-form-err">{error}</p>}
        {loading && !masters.length && <p className="cp-faint">A carregar…</p>}
        {!loading && !error && !masters.length && <div className="cp-empty">Ainda não há traders mestre.</div>}

        <div className="cp-masters">
          {masters.map((m) => (
            <div key={m.id} className="card cp-master">
              <div className="cp-master-head">
                <span className="cp-rank">#{m.position}</span>
                <div className="cp-master-name"><strong>{m.displayName}</strong><span style={{ overflowWrap: 'anywhere' }}>{m.email}</span></div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span className={`cp-tag cp-tag--${m.accountType === 'real' ? 'real' : 'demo'}`}>{m.accountType === 'real' ? 'Real' : 'Demo'}</span>
                <span className={`cp-tag cp-tag--${m.active ? 'ok' : 'bad'}`}>{m.active ? 'Activo' : 'Pausado'}</span>
                {m.status === 'pat_invalid' && <span className="cp-tag cp-tag--bad">PAT inválido</span>}
              </div>
              <div className="cp-master-stats">
                <div className="cp-stat"><span>Confiança</span><strong>{m.confidence == null ? '—' : `${m.confidence}%`}</strong></div>
                <div className="cp-stat"><span>Lucro somado</span><strong className={(m.profitTotal ?? 0) < 0 ? 'cp-neg' : 'cp-pos'}>{money(m.profitTotal)}</strong></div>
                <div className="cp-stat"><span>Seguidores</span><strong>{m.followers}</strong></div>
              </div>
              <p className="cp-faint">Conta {m.accountId}. Cópias: {m.copiedTrades}. Última: {when(m.lastTradeAt)}</p>
              <div className="cp-follow-actions">
                <button className="btn-ghost" disabled={busyId === m.id} onClick={() => setModal({ master: m })}><TbPencil size={15} /> Editar</button>
                <button className="btn-ghost" disabled={busyId === m.id} onClick={() => act(m.id, () => api.updateCopyMaster(m.id, { active: !m.active }))}>{m.active ? <TbPlayerPause size={15} /> : <TbPlayerPlay size={15} />} {m.active ? 'Pausar' : 'Activar'}</button>
                <button className="btn-ghost" disabled={busyId === m.id} onClick={() => remove(m)} style={{ color: 'var(--red-hi)' }}><TbTrash size={15} /> Remover</button>
              </div>
            </div>
          ))}
        </div>

        <strong style={{ color: 'var(--white)' }}>Contas demo ({demos.length})</strong>
        {!demos.length && <p className="cp-faint">Nenhum utilizador com conta demo.</p>}
        {demos.map((d) => (
          <div key={d.userId} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <span className="cp-faint" style={{ flex: 1, overflowWrap: 'anywhere' }}>{d.fullName || d.email} · {d.email} · {d.accountId}</span>
            <button className="btn-ghost" disabled={busyId !== null} onClick={() => removeDemo(d.userId, d.fullName || d.email)} style={{ color: 'var(--red-hi)' }}><TbTrash size={15} /> Remover</button>
          </div>
        ))}

        {modal && <MasterForm master={modal.master} onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />}
    </div>
  )
}

// Promover (master = null) ou editar
function MasterForm({ master, onClose, onDone }: { master: AdminCopyMaster | null; onClose: () => void; onDone: () => void }) {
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
      onDone()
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

  // Portal para o <body>: o formulário abre por cima de tudo, sem ficar preso dentro do card.
  return createPortal(
    <div className="glass-overlay" style={{ zIndex: 700 }} role="dialog" aria-modal="true">
      <div className="glass-sheet" style={{ maxWidth: 480, maxHeight: '90dvh', overflowY: 'auto' }}>
        <div className="glass-sheet-header"><strong style={{ color: 'var(--white)' }}>{master ? `Editar ${master.displayName}` : 'Promover trader mestre'}</strong></div>
        <div className="cp-modal-body">
          {!master && (
            <label className="cp-field">Utilizador com PAT válido
              <select className="cp-input" value={userId} onChange={(e) => setUserId(e.target.value)}>
                <option value="">{candidates === null ? 'A carregar…' : candidates.length ? 'Escolher…' : 'Nenhum disponível'}</option>
                {candidates?.map((c) => (
                  <option key={c.userId} value={c.userId}>{c.fullName || c.email} ({c.accountType}, {c.accountId}){(c as { promotions?: number }).promotions ? ` — ${(c as { promotions?: number }).promotions}× promovido` : ''}</option>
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
    </div>,
    document.body,
  )
}
