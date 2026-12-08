// ============================================================
// NEXORA FOREX — Cliente API REST
//
// ALTERAÇÃO (compatibilidade com o backend): fetchWithAuth agora lança
// HttpError (com .status) e extrai a mensagem do corpo em qualquer formato
// ({ error: { message } } | { message } | { error: "texto" }).
// Antes fazia `err.message || err.error`: quando `error` era um objeto
// o utilizador via "[object Object]", e não havia como distinguir 401
// de uma falha de servidor sem procurar texto na mensagem.
// ============================================================

import { API_BASE_URL, DERIV_APP_ID } from './env'
import type { Account, AccountLabels, AdminNotification } from './types'

export interface Strategy {
  id: string
  name: string
  description?: string
  isActive: boolean
}

export interface BotStatusLocal {
  isRunning: boolean
  currentStep: 'analyzing' | 'contract_open' | 'contract_closed' | 'idle'
  progress: number
}

export interface LocalUser {
  id: string
  fullName: string
  whatsapp: string
  email: string
  role: string
  // Área escolhida depois do login (null/undefined = ainda não escolheu).
  mode?: AppMode | null
}

// Utilizador completo tal como devolvido pelas rotas de admin
// (LocalUser do backend sem passwordHash).
export interface AdminUserRow {
  id: string
  fullName: string
  whatsapp: string
  email: string
  role: 'user' | 'admin'
  status: 'active' | 'blocked'
  emailVerified: boolean
  createdAt: number
  lastLoginAt: number | null
  lastActiveAt: number | null
}

export interface AdminStats {
  total: number
  active: number
  inactive: number
  blocked: number
  verified: number
  unverified: number
  neverLoggedIn: number
  newToday: number
  onlineNow: number
  inactiveAfterDays: number
}

// ── Relatório de comissão (Deriv markup-statistics) ─────────
export interface MarkupStatisticsBreakdown {
  app_id: string
  app_markup_usd: number
  volume_usd: number
  payout_usd: number
  contract_count: number
  client_count: number
}

export interface MarkupCommissionSplit {
  kelvin: number
  platform: number
  kelvin_pct: number
  platform_pct: number
}

export interface MarkupStatisticsData {
  total_app_markup_usd: number
  total_volume_usd: number
  total_payout_usd: number
  total_contract_count: number
  total_client_count: number
  breakdown: MarkupStatisticsBreakdown[]
  date_from: string
  date_to: string
  commission_split: MarkupCommissionSplit
}

export interface MarkupStatisticsParams {
  month?: number   // 1-12
  year?: number
  dateFrom?: string // YYYY-MM-DD — usado só se month/year não forem passados
  dateTo?: string
}

// Erro dedicado — permite ao AdminPage mostrar uma instrução clara
// ("gera um novo token") em vez de um erro genérico.
export class DerivTokenExpiredError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DerivTokenExpiredError'
  }
}

// Erro HTTP com o código de estado — permite distinguir 401
// (sessão inválida) de falhas de rede/servidor.
export class HttpError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

export interface RegisterPayload {
  fullName: string
  whatsapp: string
  email: string
  password: string
}

export interface LocalSessionResponse {
  success: boolean
  created?: boolean   // true quando a conta foi criada neste login
  token: string
  user: LocalUser
}

// Re-exportado para quem importa o tipo a partir de '../lib/api'
// (mantém compatibilidade com o padrão já usado no resto do ficheiro).
export type { AdminNotification }

export interface CreateNotificationPayload {
  title: string
  message: string
}

function getToken(): string | null {
  return localStorage.getItem('token')
}

function getLocalToken(): string | null {
  return localStorage.getItem('localToken')
}

// Extrai a mensagem de erro, qualquer que seja o formato do backend:
// { error: { message } } | { message } | { error: "texto" }
function extractErrorMessage(body: any, status: number): string {
  return (
    body?.error?.message ||
    body?.message ||
    (typeof body?.error === 'string' ? body.error : '') ||
    `HTTP ${status}`
  )
}

async function fetchWithAuth(endpoint: string, options: RequestInit = {}) {
  const token = getToken()
  const customHeaders = (options.headers as Record<string, string>) || {}
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Deriv-App-ID': DERIV_APP_ID,
    ...customHeaders,
  }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers })

  if (!response.ok) {
    if (response.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/'
    }
    const err = await response.json().catch(() => ({}))
    throw new HttpError(extractErrorMessage(err, response.status), response.status)
  }
  return response.json()
}

// Chamada autenticada com o token de LOGIN LOCAL (não confundir com o
// token de sessão Deriv usado em fetchWithAuth).
//
// O backend (requireLocalAuth) lê o header "x-local-authorization",
// não "Authorization" — este último já é usado pelo token de sessão
// Deriv nas rotas de trading.
//
// Lança HttpError (com .status) para o AuthContext conseguir
// distinguir 401 de uma falha de rede.
async function fetchWithLocalAuth(endpoint: string, options: RequestInit = {}) {
  const token = getLocalToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  }
  if (token) headers['x-local-authorization'] = `Bearer ${token}`

  const response = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers })
  if (!response.ok) {
    const err = await response.json().catch(() => ({}))
    throw new HttpError(extractErrorMessage(err, response.status), response.status)
  }
  return response.json()
}

// ── Copy Trade ───────────────────────────────────────────────
// O painel é definido no backend (GET /api/copy/panel); o frontend só desenha.

export type AppMode = 'copy_trader' | 'trade_bot'
export type CopyStep = 'pat_required' | 'pat_invalid' | 'choose_master' | 'following' | 'master'

export interface CopyMasterCard {
  id: string
  displayName: string
  position: number
  confidence: number | null
  profitTotal: number | null
  currency: string
  accountType: string
  followers: number
  copiedTrades: number
  lastTradeAt: number | null
}

export interface CopyTrade {
  at: number
  contractType: string
  symbol: string
  stake: number
  contractId: number | null
  status: 'open' | 'won' | 'lost' | 'failed'
  profit: number | null
  error: string | null
}

export interface CopyPanel {
  success: boolean
  generatedAt: number
  refreshAfterMs: number
  step: CopyStep
  user: { name: string; email: string }
  account: {
    accountId: string
    accountType: string
    currency: string
    balance: number | null
    patLast4: string
    patStatus: 'valid' | 'invalid'
  } | null
  following: {
    master: CopyMasterCard
    masterAvailable: boolean
    stakeMode: 'mirror' | 'fixed'
    stake: number | null
    since: number
    waitingFirstCopy: boolean
  } | null
  masterView: {
    masterId: string
    displayName: string
    position: number
    active: boolean
    status: string
    followers: number
    copiedTrades: number
    lastTradeAt: number | null
  } | null
  summary: {
    copies: number
    executed: number
    failed: number
    open: number
    wins: number
    losses: number
    winRate: number | null
    stakeTotal: number
    profit: number | null
  } | null
  recent: CopyTrade[]
  masters: CopyMasterCard[]
  messages: Array<{ level: 'info' | 'success' | 'warning' | 'error'; text: string }>
  actions: Array<{ id: string; label: string; method: string; path: string; confirm?: string }>
}

export interface CopyHistoryEntry {
  at: number
  masterId: string
  masterContractId: number
  contractType: string
  symbol: string
  stake: number
  ok: boolean
  contractId?: number
  error?: string
}

export interface CopyAccountOption {
  account_id: string
  account_type: 'demo' | 'real'
  currency: string
}

// Erro com o `code` do backend (PAT_REQUIRED, ACCOUNT_REQUIRED...) e,
// quando o PAT tem várias contas, a lista para o utilizador escolher.
export class CopyApiError extends HttpError {
  code?: string
  accounts?: CopyAccountOption[]
  constructor(message: string, status: number, code?: string, accounts?: CopyAccountOption[]) {
    super(message, status)
    this.name = 'CopyApiError'
    this.code = code
    this.accounts = accounts
  }
}

async function copyRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getLocalToken()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers['x-local-authorization'] = `Bearer ${token}`
  const res = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new CopyApiError(extractErrorMessage(body, res.status), res.status, body?.code, body?.accounts)
  }
  return body as T
}

const LOCAL_STRATEGIES: Strategy[] = [
  { id: '1', name: 'Gpt5.4', description: 'Estratégia principal', isActive: true },
  { id: '2', name: 'Martingale Pro', description: 'Estratégia de recuperação', isActive: false },
  { id: '3', name: 'Scalper V2', description: 'Trades rápidos', isActive: false },
]

export const api = {
  // ── Deriv OAuth (inalterado) ──────────────────────────────
  async startLogin(prompt?: 'registration'): Promise<{ authUrl: string }> {
    const qs = prompt ? `?prompt=${prompt}` : ''
    const res = await fetch(`${API_BASE_URL}/api/auth/login${qs}`, { credentials: 'include' })
    return res.json()
  },

  async validateToken(): Promise<{ valid: boolean }> {
    try {
      return await fetchWithAuth('/api/auth/validate')
    } catch {
      return { valid: false }
    }
  },

  async logout(): Promise<void> {
    try {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}`, 'Content-Type': 'application/json' },
      })
    } catch (e) {
      console.error('[API] Logout error:', e)
    } finally {
      // Não usar localStorage.clear(): apagava também os termos aceites, a
      // preferência de som e a sessão Deriv guardada. O AuthContext remove
      // só as chaves da sessão ativa.
      sessionStorage.clear()
    }
  },

  // ── Login local (entra ou cria a conta automaticamente) ───
  async register(payload: RegisterPayload): Promise<{ success: boolean; message: string; user: LocalUser }> {
    const res = await fetch(`${API_BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(extractErrorMessage(data, res.status))
    }
    return data
  },

  async loginLocal(email: string, password: string): Promise<LocalSessionResponse> {
    const res = await fetch(`${API_BASE_URL}/api/auth/login-local`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(extractErrorMessage(data, res.status))
    }
    return data
  },

  async getLocalMe(): Promise<{ success: boolean; user: LocalUser }> {
    return fetchWithLocalAuth('/api/auth/me')
  },

  // ── Admin: utilizadores locais ────────────────────────────
  async getAdminStats(): Promise<{ success: boolean; stats: AdminStats }> {
    return fetchWithLocalAuth('/api/admin/users/stats')
  },

  async getAdminUsers(): Promise<{ success: boolean; users: AdminUserRow[]; total: number }> {
    return fetchWithLocalAuth('/api/admin/users')
  },

  async setUserStatus(id: string, status: 'active' | 'blocked'): Promise<{ success: boolean; user: AdminUserRow }> {
    return fetchWithLocalAuth(`/api/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
  },

  // ── Admin: relatório de comissão (Deriv markup-statistics) ─
  // Aceita { month, year } OU { dateFrom, dateTo }. Se ambos forem
  // dados, month/year tem prioridade (é o que o backend também faz).
  //
  // Chamada dedicada (não usa fetchWithLocalAuth) para preservar o
  // código de erro DERIV_TOKEN_EXPIRED sem ele ser "engolido" pela
  // mensagem genérica de erro.
  async getMarkupStatistics(params: MarkupStatisticsParams): Promise<MarkupStatisticsData> {
    const qs = new URLSearchParams()
    if (params.month && params.year) {
      qs.set('month', String(params.month))
      qs.set('year', String(params.year))
    } else if (params.dateFrom && params.dateTo) {
      qs.set('date_from', params.dateFrom)
      qs.set('date_to', params.dateTo)
    }

    const token = getLocalToken()
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (token) headers['x-local-authorization'] = `Bearer ${token}`

    const res = await fetch(`${API_BASE_URL}/api/admin/markup-statistics?${qs.toString()}`, { headers })
    const data = await res.json().catch(() => ({}))

    if (!res.ok) {
      if (data?.error === 'DERIV_TOKEN_EXPIRED') {
        throw new DerivTokenExpiredError(
          data.message || 'O token da Deriv para o relatório de comissão expirou ou é inválido.',
        )
      }
      throw new Error(extractErrorMessage(data, res.status))
    }
    return data
  },

  // ── Notificações (broadcast, geridas no painel admin) ──────
  // Endpoint de leitura usado pelo dashboard (todos os utilizadores
  // autenticados) — devolve a lista completa; o "lido/não lido" é
  // controlado no frontend via localStorage (ver hooks/useNotifications.ts).
  async getNotifications(): Promise<{ success: boolean; notifications: AdminNotification[] }> {
    return fetchWithLocalAuth('/api/notifications')
  },

  // ── Admin: gestão de notificações ──────────────────────────
  async getAdminNotifications(): Promise<{ success: boolean; notifications: AdminNotification[] }> {
    return fetchWithLocalAuth('/api/admin/notifications')
  },

  async createNotification(payload: CreateNotificationPayload): Promise<{ success: boolean; notification: AdminNotification }> {
    return fetchWithLocalAuth('/api/admin/notifications', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async deleteNotification(id: string): Promise<{ success: boolean }> {
    return fetchWithLocalAuth(`/api/admin/notifications/${id}`, { method: 'DELETE' })
  },

  // ── Contas / trading (inalterado) ─────────────────────────
  async getAccounts(): Promise<{ data: Account[] }> {
    const res = await fetchWithAuth('/api/accounts')
    const raw = res?.data?.accounts || res?.data || []
    const accounts: Account[] = Array.isArray(raw)
      ? raw.map((a: Account) => ({
          ...a,
          balance: Number(a.balance ?? 0),
          is_virtual: a.is_virtual ?? a.account_type === 'demo',
        }))
      : []
    return { data: accounts }
  },

  async switchAccount(_accountId: string): Promise<{ success: boolean }> {
    return { success: true }
  },

  async getOTP(accountId: string): Promise<{ data: { wsUrl: string } }> {
    const res = await fetchWithAuth(`/api/accounts/${accountId}/otp`, { method: 'POST' })
    const wsUrl = res?.data?.wsUrl || res?.data?.url || res?.wsUrl || res?.url
    return { data: { wsUrl } }
  },

  async resetDemoBalance(accountId: string): Promise<{ data: Account }> {
    return fetchWithAuth(`/api/accounts/${accountId}/reset`, { method: 'POST' })
  },

  async getStrategies(): Promise<{ data: Strategy[] }> {
    return { data: LOCAL_STRATEGIES }
  },

  async getOnlineCount(): Promise<{ count: number }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/online-count`)
      return res.json()
    } catch {
      return { count: 0 }
    }
  },

  async checkAdmin(accountId: string): Promise<{ isAdmin: boolean }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/check`, {
        headers: { Authorization: `Bearer ${getToken()}`, 'x-cr': accountId },
      })
      return res.json()
    } catch {
      return { isAdmin: false }
    }
  },

  // ── Área escolhida depois do login ────────────────────────
  async setMode(mode: AppMode | null): Promise<{ success: boolean; mode: AppMode | null }> {
    return copyRequest('/api/auth/mode', { method: 'PUT', body: JSON.stringify({ mode }) })
  },

  // ── Copy Trade ────────────────────────────────────────────
  async getCopyPanel(): Promise<CopyPanel> {
    return copyRequest('/api/copy/panel')
  },

  async saveCopyPat(token: string, accountId?: string): Promise<{ success: boolean }> {
    return copyRequest('/api/copy/pat', { method: 'POST', body: JSON.stringify({ token, accountId }) })
  },

  async deleteCopyPat(): Promise<{ success: boolean }> {
    return copyRequest('/api/copy/pat', { method: 'DELETE' })
  },

  async followMaster(masterId: string, stake: number | null): Promise<{ success: boolean }> {
    return copyRequest('/api/copy/follow', { method: 'POST', body: JSON.stringify({ masterId, stake }) })
  },

  async unfollowMaster(): Promise<{ success: boolean }> {
    return copyRequest('/api/copy/unfollow', { method: 'POST' })
  },

  async getCopyHistory(limit = 100): Promise<{ success: boolean; history: CopyHistoryEntry[] }> {
    return copyRequest(`/api/copy/history?limit=${limit}`)
  },

  async getAccountLabels(): Promise<AccountLabels> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/labels`)
      return res.json()
    } catch {
      return { realLabel: 'Real', demoLabel: 'Demo' }
    }
  },

  async setAccountLabels(accountId: string, labels: Partial<AccountLabels>): Promise<AccountLabels> {
    const res = await fetch(`${API_BASE_URL}/api/admin/labels`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`,
        'x-cr': accountId,
      },
      body: JSON.stringify(labels),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(extractErrorMessage(err, res.status))
    }
    return res.json()
  },
}
