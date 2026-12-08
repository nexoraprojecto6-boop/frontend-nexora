import { useCallback, useEffect, useState } from 'react'
import { api } from '../lib/api'
import { API_BASE_URL } from '../lib/env'
import '../styles/copy.css'

interface Health {
  status: string
  redis: string
  uptime: number
  wsClients: number
  wsAuthenticated: number
}

const duration = (s: number) => `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`

export default function AdminSystemPanel() {
  const [health, setHealth] = useState<Health | null>(null)
  const [real, setReal] = useState('')
  const [demo, setDemo] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const loadHealth = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/health`)
      setHealth(res.ok ? await res.json() : null)
    } catch {
      setHealth(null)
    }
  }, [])

  useEffect(() => {
    loadHealth()
    api.getAccountLabels()
      .then((l) => { setReal(l.realLabel ?? ''); setDemo(l.demoLabel ?? '') })
      .catch(() => setMsg('Não foi possível ler os rótulos.'))
  }, [loadHealth])

  const save = async () => {
    setSaving(true)
    setMsg(null)
    try {
      await api.setAccountLabels('', { realLabel: real.trim(), demoLabel: demo.trim() })
      setMsg('Rótulos guardados.')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Não foi possível guardar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card" style={{ padding: 18, marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ color: 'var(--white)', fontSize: 15 }}>Sistema</strong>
        <button className="btn-ghost" style={{ padding: '6px 12px' }} onClick={loadHealth}>Actualizar</button>
      </div>

      {health ? (
        <div className="cp-kpis">
          <div className="card cp-kpi"><span>Servidor</span><strong>{health.status}</strong><small>activo há {duration(health.uptime)}</small></div>
          <div className="card cp-kpi"><span>Ligados à Deriv</span><strong>{health.wsAuthenticated}</strong><small>{health.wsClients} ligações abertas</small></div>
          <div className="card cp-kpi cp-kpi--wide"><span>Redis</span><strong>{health.redis === 'connected' ? 'Ligado' : 'Memória'}</strong><small>{health.redis}</small></div>
        </div>
      ) : (
        <p className="cp-faint">Estado do servidor indisponível.</p>
      )}

      <div className="cp-field">
        <label htmlFor="lb-real">Nome da conta real</label>
        <input id="lb-real" className="cp-input" value={real} onChange={(e) => setReal(e.target.value)} />
      </div>
      <div className="cp-field">
        <label htmlFor="lb-demo">Nome da conta demo</label>
        <input id="lb-demo" className="cp-input" value={demo} onChange={(e) => setDemo(e.target.value)} />
      </div>
      {msg && <p className="cp-faint" role="status">{msg}</p>}
      <button className="btn-primary" style={{ alignSelf: 'flex-end', padding: '10px 20px' }}
        onClick={save} disabled={saving || !real.trim() || !demo.trim()}>
        {saving ? 'A guardar…' : 'Guardar rótulos'}
      </button>
    </div>
  )
}
