// ============================================================
// NEXORA — Dashboard Copy Trade
//
// O backend decide tudo em GET /api/copy/panel. Esta página só:
//   1) lê `step` e mostra o ecrã certo;
//   2) desenha os blocos que vierem preenchidos + `messages`;
//   3) liga os botões às rotas (via api.*) e volta a pedir o painel.
// ============================================================
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  IoRefresh, IoSwapHorizontalOutline, IoLogOutOutline, IoKeyOutline,
  IoInformationCircleOutline, IoCheckmarkCircleOutline, IoWarningOutline, IoCloseCircleOutline,
} from 'react-icons/io5'
import { useAuth } from '../context/AuthContext'
import { api, CopyApiError, HttpError } from '../lib/api'
import type { CopyPanel, CopyMasterCard, CopyTrade, CopyAccountOption } from '../lib/api'
import '../styles/copy.css'

// ── Formatação ───────────────────────────────────────────────
const nf = (n: number, d = 2) => n.toLocaleString('pt-PT', { minimumFractionDigits: d, maximumFractionDigits: d })
const money = (n: number | null | undefined, cur = 'USD') => (n == null ? '—' : `${nf(n)} ${cur}`)
const signed = (n: number | null | undefined) => (n == null ? '—' : `${n > 0 ? '+' : ''}${nf(n)}`)
const tone = (n: number | null | undefined) => (n == null || n === 0 ? '' : n > 0 ? 'cp-pos' : 'cp-neg')
const when = (ts: number) =>
  new Date(ts).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const CONTRACT_LABEL: Record<string, string> = { CALL: 'Rise', PUT: 'Fall' }

function ago(ts: number | null): string {
  if (!ts) return 'sem operações'
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000))
  if (s < 60) return 'agora mesmo'
  if (s < 3600) return `há ${Math.floor(s / 60)} min`
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`
  return `há ${Math.floor(s / 86400)} d`
}

const errText = (e: unknown, fallback: string) => (e instanceof Error && e.message ? e.message : fallback)

// ── Peças pequenas ───────────────────────────────────────────
const MSG_ICON = {
  info: IoInformationCircleOutline,
  success: IoCheckmarkCircleOutline,
  warning: IoWarningOutline,
  error: IoCloseCircleOutline,
} as const

function Messages({ items }: { items: CopyPanel['messages'] }) {
  if (!items.length) return null
  return (
    <div className="cp-msgs" role="status">
      {items.map((m, i) => {
        const Icon = MSG_ICON[m.level]
        return (
          <div key={i} className={`cp-msg cp-msg--${m.level}`}>
            <Icon size={16} />
            <span>{m.text}</span>
          </div>
        )
      })}
    </div>
  )
}

function Kpis({ s, currency }: { s: NonNullable<CopyPanel['summary']>; currency: string }) {
  return (
    <div className="cp-kpis">
      <div className="card cp-kpi cp-kpi--wide">
        <span>Lucro das cópias</span>
        <strong className={tone(s.profit)}>{s.profit == null ? '—' : `${signed(s.profit)} ${currency}`}</strong>
        <small>{s.open > 0 ? `${s.open} em aberto` : 'sem posições abertas'}</small>
      </div>
      <div className="card cp-kpi">
        <span>Taxa de acerto</span>
        <strong>{s.winRate == null ? '—' : `${nf(s.winRate, 1)}%`}</strong>
        <small>{s.wins} ganhos · {s.losses} perdas</small>
      </div>
      <div className="card cp-kpi">
        <span>Cópias feitas</span>
        <strong>{s.executed}</strong>
        <small>{s.failed > 0 ? `${s.failed} falharam` : 'nenhuma falhou'}</small>
      </div>
      <div className="card cp-kpi">
        <span>Total investido</span>
        <strong>{nf(s.stakeTotal)}</strong>
        <small>{currency}</small>
      </div>
    </div>
  )
}

function Trades({ items, currency }: { items: CopyTrade[]; currency: string }) {
  if (!items.length) {
    return <div className="cp-empty">Ainda não há cópias. Quando o trader abrir uma operação, aparece aqui.</div>
  }
  const chip = (t: CopyTrade) =>
    t.status === 'won' ? <span className="cp-tag cp-tag--ok">Ganho</span>
    : t.status === 'lost' ? <span className="cp-tag cp-tag--bad">Perda</span>
    : t.status === 'failed' ? <span className="cp-tag cp-tag--bad">Falhou</span>
    : <span className="cp-tag cp-tag--wait">Aberta</span>
  return (
    <div className="cp-trades">
      <div className="cp-trades-head">
        <span>Hora</span><span>Mercado</span><span>Tipo</span><span>Valor</span><span>Resultado</span><span style={{ textAlign: 'right' }}>Estado</span>
      </div>
      {items.map((t, i) => {
        const type = CONTRACT_LABEL[t.contractType] ?? t.contractType
        return (
          <div className="cp-trade" key={`${t.at}-${t.contractId ?? i}`}>
            <span>{when(t.at)}<span className="cp-only-sm"> · {type} · {nf(t.stake)} {currency}</span></span>
            <span>{t.symbol}</span>
            <span>{type}</span>
            <span>{nf(t.stake)}</span>
            <span className={tone(t.profit)}>{t.profit == null ? '—' : signed(t.profit)}</span>
            <span>{chip(t)}</span>
            {t.error && <span className="cp-trade-err">{t.error}</span>}
          </div>
        )
      })}
    </div>
  )
}

function MasterTile({ m, rank, current, onPick, label }: {
  m: CopyMasterCard; rank: number; current?: boolean; onPick?: () => void; label?: string
}) {
  return (
    <div className={`card cp-master${current ? ' cp-master--current' : ''}`}>
      <div className="cp-master-head">
        <span className={`cp-rank${rank <= 3 ? ' cp-rank--top' : ''}`}>#{rank}</span>
        <div className="cp-master-name">
          <strong>{m.displayName}</strong>
          <span>última operação {ago(m.lastTradeAt)}</span>
        </div>
        <span className={`cp-tag cp-tag--${m.accountType === 'real' ? 'real' : 'demo'}`}>{m.accountType === 'real' ? 'Real' : 'Demo'}</span>
      </div>

      {m.confidence != null && (
        <div>
          <div className="cp-conf-top"><span>Confiança do admin</span><b>{nf(m.confidence, 0)}%</b></div>
          <div className="cp-bar"><i style={{ width: `${Math.max(0, Math.min(100, m.confidence))}%` }} /></div>
        </div>
      )}

      <div className="cp-master-stats">
        <div className="cp-stat"><span>Lucro somado</span><strong className={tone(m.profitTotal)}>{m.profitTotal == null ? '—' : signed(m.profitTotal)}</strong></div>
        <div className="cp-stat"><span>Seguidores</span><strong>{m.followers}</strong></div>
        <div className="cp-stat"><span>Cópias</span><strong>{m.copiedTrades}</strong></div>
      </div>

      {onPick && (
        <div className="cp-master-foot">
          <span className="cp-faint">{m.currency}</span>
          <button className={current ? 'btn-ghost' : 'btn-primary'} style={{ minWidth: 120 }} onClick={onPick}>
            {label ?? 'Copiar este trader'}
          </button>
        </div>
      )}
    </div>
  )
}

function AccountBlock({ account, onRemove }: { account: NonNullable<CopyPanel['account']>; onRemove?: () => void }) {
  return (
    <div className="card cp-block">
      <div className="cp-block-title">
        <h2>A tua conta</h2>
        <span className={`cp-tag cp-tag--${account.accountType === 'real' ? 'real' : 'demo'}`}>{account.accountType === 'real' ? 'Real' : 'Demo'}</span>
      </div>
      <div className="cp-faint">Saldo</div>
      <div className="cp-account-bal">
        {account.balance == null ? '—' : nf(account.balance)}<small>{account.currency}</small>
      </div>
      <div className="cp-kv"><span>Conta</span><span>{account.accountId}</span></div>
      <div className="cp-kv">
        <span>PAT</span>
        <span>•••• {account.patLast4} <span className={`cp-tag cp-tag--${account.patStatus === 'valid' ? 'ok' : 'bad'}`} style={{ marginLeft: 6 }}>{account.patStatus === 'valid' ? 'válido' : 'inválido'}</span></span>
      </div>
      {onRemove && (
        <button className="btn-ghost" style={{ width: '100%', marginTop: 12 }} onClick={onRemove}>Remover PAT</button>
      )}
    </div>
  )
}

// ── Formulário do PAT ────────────────────────────────────────
function PatForm({ invalid, onSaved }: { invalid: boolean; onSaved: () => void }) {
  const [token, setToken] = useState('')
  const [accounts, setAccounts] = useState<CopyAccountOption[] | null>(null)
  const [accountId, setAccountId] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (token.trim().length < 8) { setErr('Cola o PAT completo.'); return }
    if (accounts && !accountId) { setErr('Escolhe a conta que queres usar.'); return }
    setErr(null)
    setSaving(true)
    try {
      await api.saveCopyPat(token.trim(), accountId || undefined)
      setToken(''); setAccounts(null); setAccountId('')
      onSaved()
    } catch (ex) {
      if (ex instanceof CopyApiError && ex.code === 'ACCOUNT_REQUIRED' && ex.accounts?.length) {
        setAccounts(ex.accounts)
        setAccountId(ex.accounts[0].account_id)
        setErr('Este PAT tem mais de uma conta. Escolhe qual usar para copiar.')
      } else {
        setErr(errText(ex, 'Não foi possível validar o PAT.'))
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="cp-grid">
      <form className="card cp-block cp-form" onSubmit={submit}>
        <div className="cp-block-title"><h2>{invalid ? 'Enviar um PAT novo' : 'Liga a tua conta Deriv'}</h2></div>
        <div className="cp-field">
          <label htmlFor="pat">PAT (Personal Access Token)</label>
          <input
            id="pat" className="cp-input" type="password" autoComplete="off" spellCheck={false}
            value={token} onChange={(e) => setToken(e.target.value)} disabled={saving}
            placeholder="Cola aqui o teu PAT"
          />
        </div>

        {accounts && (
          <div className="cp-field">
            <label>Conta para copiar</label>
            <div className="cp-choices">
              {accounts.map((a) => (
                <button type="button" key={a.account_id}
                  className={`cp-choice${accountId === a.account_id ? ' is-on' : ''}`}
                  onClick={() => setAccountId(a.account_id)}>
                  <i className="cp-radio" />
                  <div><strong>{a.account_id}</strong><span>{a.account_type === 'real' ? 'Conta real' : 'Conta demo'} · {a.currency}</span></div>
                </button>
              ))}
            </div>
          </div>
        )}

        {err && <p className="cp-form-err">{err}</p>}
        <button type="submit" className="btn-primary" disabled={saving}>
          <IoKeyOutline size={16} /> {saving ? 'A validar…' : 'Guardar PAT'}
        </button>
        <p className="cp-faint">O PAT é cifrado no servidor e nunca volta a aparecer completo. Podes removê-lo quando quiseres.</p>
      </form>

      <div className="card cp-block">
        <div className="cp-block-title"><h2>Como criar o PAT</h2></div>
        <ol className="cp-steps">
          <li>Entra na tua conta Deriv e abre as definições de API.</li>
          <li>Cria um Personal Access Token com a permissão <b>Trade</b>.</li>
          <li>Se quiseres copiar em conta demo, cria o token na conta demo.</li>
          <li>Cola o token aqui. Escolhes o trader a seguir no passo seguinte.</li>
        </ol>
      </div>
    </div>
  )
}

// ── Janela: seguir / alterar valor ───────────────────────────
function FollowModal({ master, currentStake, currency, busy, onCancel, onConfirm }: {
  master: CopyMasterCard
  currentStake: number | null
  currency: string
  busy: boolean
  onCancel: () => void
  onConfirm: (stake: number | null) => void
}) {
  const [mode, setMode] = useState<'mirror' | 'fixed'>(currentStake == null ? 'mirror' : 'fixed')
  const [value, setValue] = useState(currentStake != null ? String(currentStake) : '1')
  const [err, setErr] = useState<string | null>(null)

  const confirm = () => {
    if (mode === 'mirror') return onConfirm(null)
    const n = Number(value.replace(',', '.'))
    if (!Number.isFinite(n) || n <= 0) { setErr('Escreve um valor maior que zero.'); return }
    onConfirm(n)
  }

  return (
    <div className="glass-overlay" role="dialog" aria-modal="true" aria-label="Copiar trader">
      <div className="glass-sheet">
        <div className="glass-sheet-header"><strong style={{ color: 'var(--white)' }}>Copiar {master.displayName}</strong></div>
        <div className="cp-modal-body">
          <div className="cp-choices">
            <button type="button" className={`cp-choice${mode === 'mirror' ? ' is-on' : ''}`} onClick={() => setMode('mirror')}>
              <i className="cp-radio" />
              <div><strong>Mesmo valor do trader</strong><span>Cada cópia usa o valor que o trader apostar.</span></div>
            </button>
            <button type="button" className={`cp-choice${mode === 'fixed' ? ' is-on' : ''}`} onClick={() => setMode('fixed')}>
              <i className="cp-radio" />
              <div><strong>Valor fixo por operação</strong><span>Defines quanto apostas em cada cópia.</span></div>
            </button>
          </div>
          {mode === 'fixed' && (
            <div className="cp-field">
              <label htmlFor="stake">Valor por operação ({currency})</label>
              <input id="stake" className="cp-input" inputMode="decimal" value={value}
                onChange={(e) => { setValue(e.target.value); setErr(null) }} />
            </div>
          )}
          {err && <p className="cp-form-err">{err}</p>}
          <p className="cp-faint">Depois é só esperar: as operações são copiadas automaticamente na tua conta.</p>
        </div>
        <div className="cp-modal-actions">
          <button className="btn-ghost" onClick={onCancel} disabled={busy}>Cancelar</button>
          <button className="btn-primary" onClick={confirm} disabled={busy}>{busy ? 'A guardar…' : 'Começar a copiar'}</button>
        </div>
      </div>
    </div>
  )
}

function ConfirmModal({ text, busy, onCancel, onConfirm }: {
  text: string; busy: boolean; onCancel: () => void; onConfirm: () => void
}) {
  return (
    <div className="glass-overlay" role="alertdialog" aria-modal="true">
      <div className="glass-sheet">
        <div className="cp-modal-body"><p style={{ color: 'var(--text)', fontSize: 14, lineHeight: 1.55 }}>{text}</p></div>
        <div className="cp-modal-actions">
          <button className="btn-ghost" onClick={onCancel} disabled={busy}>Cancelar</button>
          <button className="btn-danger" onClick={onConfirm} disabled={busy}>{busy ? 'A executar…' : 'Confirmar'}</button>
        </div>
      </div>
    </div>
  )
}

// ── Página ───────────────────────────────────────────────────
export default function CopyTradePage() {
  const navigate = useNavigate()
  const { isLocalAuthenticated, localUser, logoutLocal } = useAuth()

  const [panel, setPanel] = useState<CopyPanel | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [followTarget, setFollowTarget] = useState<CopyMasterCard | null>(null)
  const [confirm, setConfirm] = useState<{ text: string; run: () => Promise<unknown> } | null>(null)

  const sessionExpired = useCallback(() => {
    logoutLocal()
    navigate('/', { replace: true })
  }, [logoutLocal, navigate])

  const load = useCallback(async (silent = false) => {
    if (!silent) setRefreshing(true)
    try {
      const p = await api.getCopyPanel()
      setPanel(p)
      setLoadError(null)
    } catch (e) {
      if (e instanceof HttpError && e.status === 401) return sessionExpired()
      if (!silent) setLoadError(errText(e, 'Não foi possível carregar o painel.'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [sessionExpired])

  useEffect(() => {
    if (!isLocalAuthenticated) { navigate('/', { replace: true }); return }
    load()
  }, [isLocalAuthenticated, navigate, load])

  // Actualização automática (intervalo definido pelo backend), parada com o separador escondido.
  const delay = panel?.refreshAfterMs ?? 15000
  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) load(true) }, delay)
    return () => clearInterval(id)
  }, [delay, load])

  // Executa uma acção e volta a pedir o painel.
  const run = useCallback(async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setNotice(null)
    try {
      await fn()
      setFollowTarget(null)
      setConfirm(null)
      await load(true)
    } catch (e) {
      if (e instanceof HttpError && e.status === 401) return sessionExpired()
      if (e instanceof CopyApiError && e.code === 'PAT_REQUIRED') { setFollowTarget(null); setConfirm(null); await load(true); return }
      setNotice(errText(e, 'A acção falhou. Tenta outra vez.'))
      setFollowTarget(null)
      setConfirm(null)
    } finally {
      setBusy(false)
    }
  }, [load, sessionExpired])

  const confirmText = (id: string, fallback: string) =>
    panel?.actions.find((a) => a.id === id)?.confirm ?? fallback

  const askRemovePat = () =>
    setConfirm({ text: confirmText('remove_pat', 'Remover o PAT? Deixas de copiar operações.'), run: () => api.deleteCopyPat() })
  const askUnfollow = () =>
    setConfirm({ text: confirmText('unfollow', 'Parar de copiar este trader?'), run: () => api.unfollowMaster() })

  const currency = panel?.account?.currency ?? 'USD'
  const leave = () => { logoutLocal(); navigate('/', { replace: true }) }

  return (
    <div className="cp-page">
      <header className="cp-header">
        <div className="cp-header-in">
          <div className="cp-header-title">
            <strong>Copy Trade</strong>
            <span>{localUser?.fullName || localUser?.email || 'Nexora Forex'}</span>
          </div>
          <button className="btn-ghost hdr-btn" onClick={() => load()} aria-label="Actualizar" disabled={refreshing}>
            <IoRefresh size={16} style={refreshing ? { animation: 'spin 0.8s linear infinite' } : undefined} />
            <span className="cp-hide-sm">Actualizar</span>
          </button>
          <button className="btn-ghost hdr-btn" onClick={() => navigate('/escolher?trocar=1')} aria-label="Trocar área">
            <IoSwapHorizontalOutline size={16} /><span className="cp-hide-sm">Trocar área</span>
          </button>
          <button className="btn-ghost hdr-btn" onClick={leave} aria-label="Sair">
            <IoLogOutOutline size={16} /><span className="cp-hide-sm">Sair</span>
          </button>
        </div>
      </header>

      <main className="cp-wrap">
        {loading && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 48 }}>
            <div style={{ width: 32, height: 32, border: '2px solid var(--blue-hi)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          </div>
        )}

        {!loading && !panel && (
          <div className="card cp-block" style={{ textAlign: 'center' }}>
            <p className="cp-form-err" style={{ marginBottom: 12 }}>{loadError ?? 'Painel indisponível.'}</p>
            <button className="btn-primary" onClick={() => load()}>Tentar outra vez</button>
          </div>
        )}

        {panel && (
          <>
            {notice && (
              <div className="cp-msgs"><div className="cp-msg cp-msg--error"><IoCloseCircleOutline size={16} /><span>{notice}</span></div></div>
            )}
            {loadError && !notice && (
              <div className="cp-msgs"><div className="cp-msg cp-msg--warning"><IoWarningOutline size={16} /><span>{loadError}</span></div></div>
            )}
            <Messages items={panel.messages} />

            {(panel.step === 'pat_required' || panel.step === 'pat_invalid') && (
              <PatForm invalid={panel.step === 'pat_invalid'} onSaved={() => load(true)} />
            )}

            {panel.step === 'choose_master' && panel.account && (
              <>
                <div className="cp-grid">
                  <div className="cp-main">
                    <div className="cp-block-title" style={{ marginBottom: 0 }}>
                      <h2 style={{ fontSize: 16, color: 'var(--white)' }}>Traders disponíveis</h2>
                      <small>{panel.masters.length} {panel.masters.length === 1 ? 'trader' : 'traders'}</small>
                    </div>
                    {panel.masters.length === 0
                      ? <div className="cp-empty">Ainda não há traders para conta {panel.account.accountType === 'real' ? 'real' : 'demo'}. Volta mais tarde.</div>
                      : <div className="cp-masters">
                          {panel.masters.map((m) => (
                            <MasterTile key={m.id} m={m} rank={m.position} onPick={() => setFollowTarget(m)} />
                          ))}
                        </div>}
                  </div>
                  <aside className="cp-side"><AccountBlock account={panel.account} onRemove={askRemovePat} /></aside>
                </div>
              </>
            )}

            {panel.step === 'following' && panel.account && panel.following && (
              <div className="cp-grid">
                <div className="cp-main">
                  <div className="card cp-block">
                    <div className="cp-block-title">
                      <h2>A copiar agora</h2>
                      <div className="cp-follow-state">
                        <span className={`cp-tag cp-tag--${panel.following.masterAvailable ? 'ok' : 'bad'}`}>
                          {panel.following.masterAvailable ? 'Trader activo' : 'Trader em pausa'}
                        </span>
                      </div>
                    </div>
                    <MasterTile m={panel.following.master} rank={panel.following.master.position} current />
                    <div className="cp-kv" style={{ marginTop: 12 }}>
                      <span>Valor por operação</span>
                      <span>{panel.following.stakeMode === 'mirror' ? 'Igual ao do trader' : money(panel.following.stake, currency)}</span>
                    </div>
                    <div className="cp-kv"><span>A copiar desde</span><span>{when(panel.following.since)}</span></div>
                    <div className="cp-follow-actions" style={{ marginTop: 12 }}>
                      <button className="btn-ghost" onClick={() => setFollowTarget(panel.following!.master)}>Alterar valor</button>
                      <button className="btn-ghost" onClick={askUnfollow}>Parar de copiar</button>
                    </div>
                  </div>

                  {panel.summary && <Kpis s={panel.summary} currency={currency} />}

                  <div className="card cp-block">
                    <div className="cp-block-title"><h2>Últimas cópias</h2><small>{panel.recent.length} mais recentes</small></div>
                    <Trades items={panel.recent} currency={currency} />
                  </div>
                </div>

                <aside className="cp-side">
                  <AccountBlock account={panel.account} onRemove={askRemovePat} />
                  {panel.masters.filter((m) => m.id !== panel.following!.master.id).length > 0 && (
                    <div className="card cp-block">
                      <div className="cp-block-title"><h2>Trocar de trader</h2></div>
                      <div className="cp-masters cp-masters--side">
                        {panel.masters.filter((m) => m.id !== panel.following!.master.id).map((m) => (
                          <MasterTile key={m.id} m={m} rank={m.position} onPick={() => setFollowTarget(m)} label="Copiar este" />
                        ))}
                      </div>
                    </div>
                  )}
                </aside>
              </div>
            )}

            {panel.step === 'master' && panel.account && panel.masterView && (
              <div className="cp-grid">
                <div className="cp-main">
                  <div className="card cp-block">
                    <div className="cp-block-title">
                      <h2>{panel.masterView.displayName}</h2>
                      <span className={`cp-tag cp-tag--${panel.masterView.active ? 'ok' : 'bad'}`}>{panel.masterView.active ? 'Mestre activo' : 'Mestre inactivo'}</span>
                    </div>
                    <p className="cp-muted" style={{ marginBottom: 12 }}>
                      És trader mestre. As operações que abres na tua conta são copiadas pelos teus seguidores.
                    </p>
                    <div className="cp-master-stats">
                      <div className="cp-stat"><span>Posição</span><strong>#{panel.masterView.position}</strong></div>
                      <div className="cp-stat"><span>Seguidores</span><strong>{panel.masterView.followers}</strong></div>
                      <div className="cp-stat"><span>Cópias</span><strong>{panel.masterView.copiedTrades}</strong></div>
                    </div>
                    <div className="cp-kv" style={{ marginTop: 12 }}><span>Última operação</span><span>{ago(panel.masterView.lastTradeAt)}</span></div>
                    <div className="cp-kv"><span>Estado da ligação</span><span>{panel.masterView.status}</span></div>
                  </div>
                  {panel.summary && <Kpis s={panel.summary} currency={currency} />}
                  {panel.recent.length > 0 && (
                    <div className="card cp-block">
                      <div className="cp-block-title"><h2>Últimas cópias</h2></div>
                      <Trades items={panel.recent} currency={currency} />
                    </div>
                  )}
                </div>
                <aside className="cp-side"><AccountBlock account={panel.account} /></aside>
              </div>
            )}
          </>
        )}
      </main>

      {followTarget && panel && (
        <FollowModal
          master={followTarget}
          currentStake={panel.following?.master.id === followTarget.id ? panel.following.stake : null}
          currency={currency}
          busy={busy}
          onCancel={() => setFollowTarget(null)}
          onConfirm={(stake) => run(() => api.followMaster(followTarget.id, stake))}
        />
      )}

      {confirm && (
        <ConfirmModal text={confirm.text} busy={busy} onCancel={() => setConfirm(null)} onConfirm={() => run(confirm.run)} />
      )}
    </div>
  )
}
