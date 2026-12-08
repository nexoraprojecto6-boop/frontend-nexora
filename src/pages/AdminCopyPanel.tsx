// ============================================================
// NEXORA — Admin: gestão do Copy Trade
//
// Rotas (admin-copy.routes.ts):
//   GET    /api/admin/copy/masters      lista + estatísticas
//   GET    /api/admin/copy/candidates   utilizadores com PAT válido
//   POST   /api/admin/copy/masters      promover a trader mestre
//   PATCH  /api/admin/copy/masters/:id  posição, confiança, lucro, nome, activo
//   DELETE /api/admin/copy/masters/:id  remover (tira os seguidores)
//   GET    /api/admin/copy/engine       mestres a serem escutados agora
// ============================================================
import { useCallback, useEffect, useState } from 'react'
import { IoRefresh, IoAddOutline, IoWarningOutline } from 'react-icons/io5'
import { api } from '../lib/api'
import type { AdminCopyMaster, AdminCopyCandidate } from '../lib/api'
import '../styles/copy.css'

const nf = (n: number, d = 2) => n.toLocaleString('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d })
const signed = (n: number | null) => (n == null ? '—' : `${n > 0 ? '+' : ''}${nf(n)}`)
const tone = (n: number | null) => (n == null || n === 0 ? '' : n > 0 ? 'cp-pos' : 'cp-neg')
const errText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback)

function ago(ts: number | null): string {
  if (!ts) return 'sem operações'
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (s < 60) return 'agora mesmo'
  if (s < 3600) return `há ${Math.floor(s / 60)} min`
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`
  return `há ${Math.floor(s / 86400)} d`
}

// Campo numérico opcional: vazio → null; inválido → 'bad'.
function toNum(s: string): number | null | 'bad' {
  const t = s.trim().replace(',', '.')
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : 'bad'
}

// O formato de /engine não está fixado: aceita lista de ids, lista de objetos ou mapa.
function engineLabels(listening: unknown, masters: AdminCopyMaster[]): string[] {
  const nameOf = (id: string) => masters.find((m) => m.id === id)?.displayName ?? id
  if (Array.isArray(listening)) {
    return listening.map((x) => {
      if (typeof x === 'string') return nameOf(x)
      if (x && typeof x === 'object') {
        const o = x as Record<string, unknown>
        const id = String(o.masterId ?? o.id ?? '')
        return (typeof o.displayName === 'string' && o.displayName) || (id ? nameOf(id) : 'trader')
      }
      return String(x)
    })
  }
  if (listening && typeof listening === 'object') return Object.keys(listening as object).map(nameOf)
  return []
}

type ModalState =
  | { kind: 'create' }
  | { kind: 'edit'; master: AdminCopyMaster }
  | { kind: 'delete'; master: AdminCopyMaster }
  | null

export default function AdminCopyPanel() {
  const [masters, setMasters] = useState<AdminCopyMaster[]>([])
  const [engine, setEngine] = useState<unknown>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [modal, setModal] = useState<ModalState>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [m, e] = await Promise.all([
        api.getAdminCopyMasters(),
        api.getAdminCopyEngine().catch(() => null),
      ])
      setMasters(m.masters)
      setEngine(e ? e.listening : null)
    } catch (err) {
      setError(errText(err, 'Não foi possível carregar os traders mestre.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const toggleActive = async (m: AdminCopyMaster) => {
    setBusyId(m.id)
    setNotice(null)
    try {
      await api.updateCopyMaster(m.id, { active: !m.active })
      await load()
    } catch (err) {
      setNotice(errText(err, 'Não foi possível alterar o estado.'))
    } finally {
      setBusyId(null)
    }
  }

  const listening = engineLabels(engine, masters)
  const activeCount = masters.filter((m) => m.active && m.status === 'ok').length
  const totalFollowers = masters.reduce((s, m) => s + m.followers, 0)

  return (
    <div className="card" style={{ padding: 0, marginBottom: 20, overflow: 'hidden' }}>
      {/* Cabeçalho */}
      <div style={{ padding: '16px 18px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
          <p style={{ color: 'var(--white)', fontWeight: 700, fontSize: 15 }}>Copy Trade</p>
          <p style={{ color: 'var(--text-faint)', fontSize: 12, marginTop: 2 }}>
            Escolhe os traders mestre e define a posição, a confiança e o lucro somado que os utilizadores veem.
          </p>
        </div>
        <button className="btn-ghost hdr-btn" onClick={load} disabled={loading} aria-label="Actualizar Copy Trade">
          <IoRefresh size={15} style={loading ? { animation: 'spin 0.8s linear infinite' } : undefined} />
        </button>
        <button className="btn-primary" style={{ minHeight: 36, padding: '0 14px', fontSize: 13 }} onClick={() => setModal({ kind: 'create' })}>
          <IoAddOutline size={16} /> Promover trader
        </button>
      </div>

      <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Resumo + motor */}
        <div className="cp-kpis">
          <div className="card cp-kpi"><span>Traders mestre</span><strong>{masters.length}</strong><small>{activeCount} activos</small></div>
          <div className="card cp-kpi"><span>Seguidores</span><strong>{totalFollowers}</strong><small>em todos os traders</small></div>
          <div className="card cp-kpi cp-kpi--wide">
            <span>Motor de cópia</span>
            <strong>{engine == null ? '—' : `${listening.length} a escutar`}</strong>
            <small>{listening.length > 0 ? listening.join(', ') : engine == null ? 'estado indisponível' : 'nenhum trader a ser escutado'}</small>
          </div>
        </div>

        {error && (
          <div className="cp-msgs"><div className="cp-msg cp-msg--error"><IoWarningOutline size={16} /><span>{error}</span></div></div>
        )}
        {notice && (
          <div className="cp-msgs"><div className="cp-msg cp-msg--error"><IoWarningOutline size={16} /><span>{notice}</span></div></div>
        )}

        {/* Lista */}
        {loading && masters.length === 0 ? (
          <p className="cp-faint">A carregar…</p>
        ) : masters.length === 0 && !error ? (
          <div className="cp-empty">
            Ainda não há traders mestre. Clica em "Promover trader" para escolher um utilizador que já enviou o PAT.
          </div>
        ) : (
          <div className="cp-masters">
            {masters.map((m) => (
              <MasterAdminCard
                key={m.id}
                m={m}
                busy={busyId === m.id}
                onEdit={() => setModal({ kind: 'edit', master: m })}
                onToggle={() => toggleActive(m)}
                onDelete={() => setModal({ kind: 'delete', master: m })}
              />
            ))}
          </div>
        )}
      </div>

      {modal?.kind === 'create' && (
        <CreateModal onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />
      )}
      {modal?.kind === 'edit' && (
        <EditModal master={modal.master} onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />
      )}
      {modal?.kind === 'delete' && (
        <DeleteModal master={modal.master} onClose={() => setModal(null)} onDone={() => { setModal(null); load() }} />
      )}
    </div>
  )
}

// ── Cartão de um trader mestre ───────────────────────────────
function MasterAdminCard({ m, busy, onEdit, onToggle, onDelete }: {
  m: AdminCopyMaster; busy: boolean; onEdit: () => void; onToggle: () => void; onDelete: () => void
}) {
  return (
    <div className="card cp-master" style={m.active ? undefined : { opacity: 0.8 }}>
      <div className="cp-master-head">
        <span className={`cp-rank${m.position <= 3 ? ' cp-rank--top' : ''}`}>#{m.position}</span>
        <div className="cp-master-name">
          <strong>{m.displayName}</strong>
          <span style={{ overflowWrap: 'anywhere' }}>{m.email}</span>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <span className={`cp-tag cp-tag--${m.accountType === 'real' ? 'real' : 'demo'}`}>{m.accountType === 'real' ? 'Real' : 'Demo'}</span>
        <span className={`cp-tag cp-tag--${m.active ? 'ok' : 'bad'}`}>{m.active ? 'Activo' : 'Pausado'}</span>
        {m.status === 'pat_invalid' && <span className="cp-tag cp-tag--bad">PAT inválido</span>}
      </div>

      {m.status === 'pat_invalid' && (
        <div className="cp-msg cp-msg--warning">
          <IoWarningOutline size={16} />
          <span>O PAT deste trader deixou de funcionar. Pede-lhe para enviar um novo na área Copy Trade.</span>
        </div>
      )}

      <div className="cp-master-stats">
        <div className="cp-stat"><span>Confiança</span><strong>{m.confidence == null ? '—' : `${nf(m.confidence, 0)}%`}</strong></div>
        <div className="cp-stat"><span>Lucro somado</span><strong className={tone(m.profitTotal)}>{signed(m.profitTotal)}</strong></div>
        <div className="cp-stat"><span>Seguidores</span><strong>{m.followers}</strong></div>
      </div>
      <div className="cp-master-stats">
        <div className="cp-stat"><span>Cópias</span><strong>{m.copiedTrades}</strong></div>
        <div className="cp-stat"><span>Última operação</span><strong style={{ fontFamily: 'var(--font-body)', fontWeight: 500 }}>{ago(m.lastTradeAt)}</strong></div>
        <div className="cp-stat"><span>Conta</span><strong>{m.accountId}</strong></div>
      </div>

      <div className="cp-follow-actions">
        <button className="btn-ghost" onClick={onEdit} disabled={busy}>Editar</button>
        <button className="btn-ghost" onClick={onToggle} disabled={busy}>{busy ? 'A guardar…' : m.active ? 'Pausar' : 'Activar'}</button>
        <button className="btn-ghost" onClick={onDelete} disabled={busy} style={{ color: 'var(--red-hi)' }}>Remover</button>
      </div>
    </div>
  )
}

// ── Promover um utilizador a trader mestre ───────────────────
function CreateModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [candidates, setCandidates] = useState<AdminCopyCandidate[] | null>(null)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [userId, setUserId] = useState('')
  const [name, setName] = useState('')
  const [position, setPosition] = useState('')
  const [confidence, setConfidence] = useState('')
  const [profit, setProfit] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api.getAdminCopyCandidates()
      .then((r) => { if (active) setCandidates(r.candidates) })
      .catch((e) => { if (active) setLoadErr(errText(e, 'Não foi possível carregar os candidatos.')) })
    return () => { active = false }
  }, [])

  const pick = (c: AdminCopyCandidate) => {
    setUserId(c.userId)
    if (!name.trim()) setName(c.fullName)
  }

  const submit = async () => {
    if (!userId) { setErr('Escolhe o utilizador que vai ser trader mestre.'); return }
    const pos = toNum(position)
    const conf = toNum(confidence)
    const pro = toNum(profit)
    if (pos === 'bad' || (pos !== null && (!Number.isInteger(pos) || pos < 1))) { setErr('A posição tem de ser um número inteiro a partir de 1.'); return }
    if (conf === 'bad' || (conf !== null && (conf < 0 || conf > 100))) { setErr('A confiança tem de estar entre 0 e 100.'); return }
    if (pro === 'bad') { setErr('O lucro somado tem de ser um número.'); return }

    setErr(null)
    setSaving(true)
    try {
      await api.createCopyMaster({
        userId,
        ...(name.trim() ? { displayName: name.trim() } : {}),
        ...(pos !== null ? { position: pos } : {}),
        ...(conf !== null ? { confidence: conf } : {}),
        ...(pro !== null ? { profitTotal: pro } : {}),
      })
      onDone()
    } catch (e) {
      setErr(errText(e, 'Não foi possível promover este utilizador.'))
      setSaving(false)
    }
  }

  return (
    <div className="glass-overlay" role="dialog" aria-modal="true" aria-label="Promover trader mestre">
      <div className="glass-sheet" style={{ maxWidth: 480 }}>
        <div className="glass-sheet-header"><strong style={{ color: 'var(--white)' }}>Promover trader mestre</strong></div>
        <div className="cp-modal-body">
          <div className="cp-field">
            <label>Utilizador com PAT válido</label>
            {loadErr ? (
              <p className="cp-form-err">{loadErr}</p>
            ) : candidates === null ? (
              <p className="cp-faint">A carregar…</p>
            ) : candidates.length === 0 ? (
              <div className="cp-empty">
                Nenhum utilizador disponível. O futuro trader tem de entrar na app, escolher Copy Trade e enviar o PAT.
              </div>
            ) : (
              <div className="cp-choices" style={{ maxHeight: 220, overflowY: 'auto' }}>
                {candidates.map((c) => (
                  <button type="button" key={c.userId} className={`cp-choice${userId === c.userId ? ' is-on' : ''}`} onClick={() => pick(c)}>
                    <i className="cp-radio" />
                    <div style={{ minWidth: 0 }}>
                      <strong>{c.fullName || c.email}</strong>
                      <span style={{ overflowWrap: 'anywhere' }}>{c.email}</span>
                      <span>{c.accountType === 'real' ? 'Conta real' : 'Conta demo'} · {c.accountId} · PAT •••• {c.last4}</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="cp-field">
            <label htmlFor="cm-name">Nome mostrado aos utilizadores</label>
            <input id="cm-name" className="cp-input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Por omissão, o nome do utilizador" />
          </div>
          <div className="cp-field">
            <label htmlFor="cm-pos">Posição na lista</label>
            <input id="cm-pos" className="cp-input" inputMode="numeric" value={position} onChange={(e) => setPosition(e.target.value)} placeholder="Vazio = no fim da lista" />
          </div>
          <div className="cp-field">
            <label htmlFor="cm-conf">Confiança (0 a 100)</label>
            <input id="cm-conf" className="cp-input" inputMode="decimal" value={confidence} onChange={(e) => setConfidence(e.target.value)} placeholder="Opcional" />
          </div>
          <div className="cp-field">
            <label htmlFor="cm-profit">Lucro somado</label>
            <input id="cm-profit" className="cp-input" inputMode="decimal" value={profit} onChange={(e) => setProfit(e.target.value)} placeholder="Opcional" />
          </div>

          {err && <p className="cp-form-err">{err}</p>}
        </div>
        <div className="cp-modal-actions">
          <button className="btn-ghost" onClick={onClose} disabled={saving}>Cancelar</button>
          <button className="btn-primary" onClick={submit} disabled={saving || !candidates?.length}>{saving ? 'A validar PAT…' : 'Promover'}</button>
        </div>
      </div>
    </div>
  )
}

// ── Editar as definições de um trader mestre ─────────────────
function EditModal({ master, onClose, onDone }: { master: AdminCopyMaster; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(master.displayName)
  const [position, setPosition] = useState(String(master.position))
  const [confidence, setConfidence] = useState(master.confidence == null ? '' : String(master.confidence))
  const [profit, setProfit] = useState(master.profitTotal == null ? '' : String(master.profitTotal))
  const [active, setActive] = useState(master.active)
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async () => {
    const pos = toNum(position)
    const conf = toNum(confidence)
    const pro = toNum(profit)
    if (!name.trim()) { setErr('O nome não pode ficar vazio.'); return }
    if (pos === 'bad' || pos === null || !Number.isInteger(pos) || pos < 1) { setErr('A posição tem de ser um número inteiro a partir de 1.'); return }
    if (conf === 'bad' || (conf !== null && (conf < 0 || conf > 100))) { setErr('A confiança tem de estar entre 0 e 100.'); return }
    if (pro === 'bad') { setErr('O lucro somado tem de ser um número.'); return }

    setErr(null)
    setSaving(true)
    try {
      await api.updateCopyMaster(master.id, {
        displayName: name.trim(),
        position: pos,
        confidence: conf,
        profitTotal: pro,
        active,
      })
      onDone()
    } catch (e) {
      setErr(errText(e, 'Não foi possível guardar as alterações.'))
      setSaving(false)
    }
  }

  return (
    <div className="glass-overlay" role="dialog" aria-modal="true" aria-label="Editar trader mestre">
      <div className="glass-sheet" style={{ maxWidth: 480 }}>
        <div className="glass-sheet-header"><strong style={{ color: 'var(--white)' }}>Editar {master.displayName}</strong></div>
        <div className="cp-modal-body">
          <div className="cp-field">
            <label htmlFor="ed-name">Nome mostrado aos utilizadores</label>
            <input id="ed-name" className="cp-input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="cp-field">
            <label htmlFor="ed-pos">Posição na lista</label>
            <input id="ed-pos" className="cp-input" inputMode="numeric" value={position} onChange={(e) => setPosition(e.target.value)} />
          </div>
          <div className="cp-field">
            <label htmlFor="ed-conf">Confiança (0 a 100)</label>
            <input id="ed-conf" className="cp-input" inputMode="decimal" value={confidence} onChange={(e) => setConfidence(e.target.value)} placeholder="Vazio = não mostrar" />
          </div>
          <div className="cp-field">
            <label htmlFor="ed-profit">Lucro somado</label>
            <input id="ed-profit" className="cp-input" inputMode="decimal" value={profit} onChange={(e) => setProfit(e.target.value)} placeholder="Vazio = não mostrar" />
          </div>
          <button type="button" className={`cp-choice${active ? ' is-on' : ''}`} onClick={() => setActive((v) => !v)}>
            <i className="cp-radio" />
            <div>
              <strong>{active ? 'Activo na lista' : 'Pausado'}</strong>
              <span>{active ? 'Os utilizadores veem este trader e as operações dele são copiadas.' : 'Escondido da lista. Nenhuma operação dele é copiada.'}</span>
            </div>
          </button>
          {err && <p className="cp-form-err">{err}</p>}
        </div>
        <div className="cp-modal-actions">
          <button className="btn-ghost" onClick={onClose} disabled={saving}>Cancelar</button>
          <button className="btn-primary" onClick={submit} disabled={saving}>{saving ? 'A guardar…' : 'Guardar alterações'}</button>
        </div>
      </div>
    </div>
  )
}

// ── Remover um trader mestre ─────────────────────────────────
function DeleteModal({ master, onClose, onDone }: { master: AdminCopyMaster; onClose: () => void; onDone: () => void }) {
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const run = async () => {
    setBusy(true)
    setErr(null)
    try {
      await api.deleteCopyMaster(master.id)
      onDone()
    } catch (e) {
      setErr(errText(e, 'Não foi possível remover o trader.'))
      setBusy(false)
    }
  }

  return (
    <div className="glass-overlay" role="alertdialog" aria-modal="true">
      <div className="glass-sheet">
        <div className="cp-modal-body">
          <p style={{ color: 'var(--white)', fontWeight: 600, fontSize: 15 }}>Remover {master.displayName}?</p>
          <p style={{ color: 'var(--text-dim)', fontSize: 13, lineHeight: 1.55 }}>
            {master.followers > 0
              ? `Os ${master.followers} seguidor(es) deixam de copiar este trader e têm de escolher outro.`
              : 'Este trader não tem seguidores.'}{' '}
            Para o pôr de novo na lista terás de o promover outra vez. Se só queres escondê-lo por agora, usa Pausar.
          </p>
          {err && <p className="cp-form-err">{err}</p>}
        </div>
        <div className="cp-modal-actions">
          <button className="btn-ghost" onClick={onClose} disabled={busy}>Cancelar</button>
          <button className="btn-danger" onClick={run} disabled={busy}>{busy ? 'A remover…' : 'Remover'}</button>
        </div>
      </div>
    </div>
  )
}
