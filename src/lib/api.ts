// NEXORA FOREX — Cliente API REST
import { API_BASE_URL, DERIV_APP_ID } from './env'
import type { Account, AccountLabels, AdminNotification } from './types'
export type { AdminNotification }

export interface Strategy { id: string; name: string; description?: string; isActive: boolean }
export interface BotStatusLocal {
  isRunning: boolean; currentStep: 'analyzing' | 'contract_open' | 'contract_closed' | 'idle'; progress: number
}
export type AppMode = 'copy_trader' | 'trade_bot' | 'binary_options'
export interface LocalUser {
  id: string; fullName: string; whatsapp: string; email: string; role: string; mode?: AppMode | null
}
export interface AdminUserRow {
  id: string; fullName: string; whatsapp: string; email: string
  role: 'user' | 'admin'; status: 'active' | 'blocked'; emailVerified: boolean
  createdAt: number; lastLoginAt: number | null; lastActiveAt: number | null
}
export interface AdminStats {
  total: number; active: number; inactive: number; blocked: number; verified: number
  unverified: number; neverLoggedIn: number; newToday: number; onlineNow: number; inactiveAfterDays: number
}
export interface MarkupStatisticsBreakdown {
  app_id: string; app_markup_usd: number; volume_usd: number; payout_usd: number
  contract_count: number; client_count: number
}
export interface MarkupCommissionSplit { kelvin: number; platform: number; kelvin_pct: number; platform_pct: number }
export interface MarkupStatisticsData {
  total_app_markup_usd: number; total_volume_usd: number; total_payout_usd: number
  total_contract_count: number; total_client_count: number; breakdown: MarkupStatisticsBreakdown[]
  date_from: string; date_to: string; commission_split: MarkupCommissionSplit
}
export interface MarkupStatisticsParams { month?: number; year?: number; dateFrom?: string; dateTo?: string }
export interface RegisterPayload { fullName: string; whatsapp: string; email: string; password: string }
export interface LocalSessionResponse { success: boolean; created?: boolean; token: string; user: LocalUser }
export interface CreateNotificationPayload { title: string; message: string }

export type CopyStep = 'pat_required' | 'pat_invalid' | 'choose_master' | 'following' | 'master'
export interface CopyMasterCard {
  id: string; displayName: string; position: number; confidence: number | null; profitTotal: number | null
  currency: string; accountType: string; followers: number; copiedTrades: number; lastTradeAt: number | null
}
export interface CopyTrade {
  at: number; contractType: string; symbol: string; stake: number; contractId: number | null
  status: 'open' | 'won' | 'lost' | 'failed'; profit: number | null; error: string | null
}
export interface CopyPanel {
  success: boolean; generatedAt: number; refreshAfterMs: number; step: CopyStep
  user: { name: string; email: string }
  account: {
    accountId: string; accountType: string; currency: string; balance: number | null
    patLast4: string; patStatus: 'valid' | 'invalid'
  } | null
  accountOptions?: Array<CopyAccountOption & { balance: number | null }> | null
  following: {
    master: CopyMasterCard; masterAvailable: boolean; stakeMode: 'mirror' | 'fixed'
    stake: number | null; since: number; waitingFirstCopy: boolean
  } | null
  masterView: {
    masterId: string; displayName: string; position: number; active: boolean; status: string
    followers: number; copiedTrades: number; lastTradeAt: number | null
  } | null
  summary: {
    copies: number; executed: number; failed: number; open: number; wins: number; losses: number
    winRate: number | null; stakeTotal: number; profit: number | null
  } | null
  recent: CopyTrade[]
  masters: CopyMasterCard[]
  messages: Array<{ level: 'info' | 'success' | 'warning' | 'error'; text: string }>
  actions: Array<{ id: string; label: string; method: string; path: string; confirm?: string }>
}
export interface CopyHistoryEntry {
  at: number; masterId: string; masterContractId: number; contractType: string; symbol: string
  stake: number; ok: boolean; contractId?: number; error?: string
}
export interface CopyAccountOption { account_id: string; account_type: 'demo' | 'real'; currency: string }

export interface AdminCopyMaster {
  id: string; displayName: string; email: string; position: number
  confidence: number | null; profitTotal: number | null
  active: boolean; status: string; accountType: string; accountId: string
  followers: number; copiedTrades: number; lastTradeAt: number | null
}
export interface AdminCopyCandidate {
  userId: string; fullName: string; email: string; accountType: string; accountId: string; last4: string
}
export interface CopyMasterInput {
  displayName?: string; position?: number; active?: boolean
  confidence?: number | null; profitTotal?: number | null
}

export class DerivTokenExpiredError extends Error {
  constructor(message: string) { super(message); this.name = 'DerivTokenExpiredError' }
}
export class HttpError extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.name = 'HttpError'; this.status = status }
}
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

const getToken = () => localStorage.getItem('token')
const getLocalToken = () => localStorage.getItem('localToken')
const JSON_HEADERS = { 'Content-Type': 'application/json' }

function extractErrorMessage(body: any, status: number): string {
  return body?.error?.message || body?.message ||
    (typeof body?.error === 'string' ? body.error : '') || `HTTP ${status}`
}

function localHeaders(): Record<string, string> {
  const token = getLocalToken()
  return token ? { ...JSON_HEADERS, 'x-local-authorization': `Bearer ${token}` } : { ...JSON_HEADERS }
}

async function fetchWithAuth(endpoint: string, options: RequestInit = {}) {
  const token = getToken()
  const headers: Record<string, string> = {
    ...JSON_HEADERS, 'Deriv-App-ID': DERIV_APP_ID, ...(options.headers as Record<string, string>),
  }
  if (token) headers['Authorization'] = `Bearer ${token}`
  const res = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers })
  if (!res.ok) {
    if (res.status === 401) { localStorage.removeItem('token'); window.location.href = '/' }
    const err = await res.json().catch(() => ({}))
    throw new HttpError(extractErrorMessage(err, res.status), res.status)
  }
  return res.json()
}

async function fetchWithLocalAuth(endpoint: string, options: RequestInit = {}) {
  const headers = { ...localHeaders(), ...(options.headers as Record<string, string>) }
  const res = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new HttpError(extractErrorMessage(err, res.status), res.status)
  }
  return res.json()
}

async function copyRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers: localHeaders() })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new CopyApiError(extractErrorMessage(body, res.status), res.status, body?.code, body?.accounts)
  }
  return body as T
}

async function publicPost(endpoint: string, payload: unknown) {
  const res = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(payload),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(extractErrorMessage(data, res.status))
  return data
}

const send = (method: string, body?: unknown): RequestInit =>
  ({ method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })

const LOCAL_STRATEGIES: Strategy[] = [
  { id: '1', name: 'Gpt5.4', description: 'Estratégia principal', isActive: true },
  { id: '2', name: 'Martingale Pro', description: 'Estratégia de recuperação', isActive: false },
  { id: '3', name: 'Scalper V2', description: 'Trades rápidos', isActive: false },
]

export const api = {
  async startLogin(prompt?: 'registration'): Promise<{ authUrl: string }> {
    const qs = prompt ? `?prompt=${prompt}` : ''
    const res = await fetch(`${API_BASE_URL}/api/auth/login${qs}`, { credentials: 'include' })
    return res.json()
  },
  async validateToken(): Promise<{ valid: boolean }> {
    try { return await fetchWithAuth('/api/auth/validate') } catch { return { valid: false } }
  },
  async logout(): Promise<void> {
    try {
      await fetch(`${API_BASE_URL}/api/auth/logout`, {
        method: 'POST', headers: { ...JSON_HEADERS, Authorization: `Bearer ${getToken()}` },
      })
    } catch (e) {
      console.error('[API] Logout error:', e)
    } finally {
      sessionStorage.clear()
    }
  },
  async register(payload: RegisterPayload): Promise<{ success: boolean; message: string; user: LocalUser }> {
    return publicPost('/api/auth/register', payload)
  },
  async loginLocal(email: string, password: string): Promise<LocalSessionResponse> {
    return publicPost('/api/auth/login-local', { email, password })
  },
  async getLocalMe(): Promise<{ success: boolean; user: LocalUser }> {
    return fetchWithLocalAuth('/api/auth/me')
  },

  // Admin: utilizadores
  async getAdminStats(): Promise<{ success: boolean; stats: AdminStats }> {
    return fetchWithLocalAuth('/api/admin/users/stats')
  },
  async getAdminUsers(): Promise<{ success: boolean; users: AdminUserRow[]; total: number }> {
    return fetchWithLocalAuth('/api/admin/users')
  },
  async setUserStatus(id: string, status: 'active' | 'blocked'): Promise<{ success: boolean; user: AdminUserRow }> {
    return fetchWithLocalAuth(`/api/admin/users/${id}/status`, send('PATCH', { status }))
  },

  // Admin: comissão
  async getMarkupStatistics(params: MarkupStatisticsParams): Promise<MarkupStatisticsData> {
    const qs = new URLSearchParams()
    if (params.month && params.year) {
      qs.set('month', String(params.month))
      qs.set('year', String(params.year))
    } else if (params.dateFrom && params.dateTo) {
      qs.set('date_from', params.dateFrom)
      qs.set('date_to', params.dateTo)
    }
    const res = await fetch(`${API_BASE_URL}/api/admin/markup-statistics?${qs}`, { headers: localHeaders() })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      if (data?.error === 'DERIV_TOKEN_EXPIRED') {
        throw new DerivTokenExpiredError(data.message || 'O token da Deriv expirou ou é inválido.')
      }
      throw new Error(extractErrorMessage(data, res.status))
    }
    return data
  },

  // Notificações
  async getNotifications(): Promise<{ success: boolean; notifications: AdminNotification[] }> {
    return fetchWithLocalAuth('/api/notifications')
  },
  async getAdminNotifications(): Promise<{ success: boolean; notifications: AdminNotification[] }> {
    return fetchWithLocalAuth('/api/admin/notifications')
  },
  async createNotification(payload: CreateNotificationPayload): Promise<{ success: boolean; notification: AdminNotification }> {
    return fetchWithLocalAuth('/api/admin/notifications', send('POST', payload))
  },
  async deleteNotification(id: string): Promise<{ success: boolean }> {
    return fetchWithLocalAuth(`/api/admin/notifications/${id}`, send('DELETE'))
  },

  // Admin: Copy Trade
  async getAdminCopyMasters(): Promise<{ masters: AdminCopyMaster[] }> {
    return fetchWithLocalAuth('/api/admin/copy/masters')
  },
  async getAdminCopyCandidates(): Promise<{ candidates: AdminCopyCandidate[] }> {
    return fetchWithLocalAuth('/api/admin/copy/candidates')
  },
  async getAdminCopyDemoAccounts(): Promise<{ accounts: { userId: string; email: string; fullName: string; accountId: string }[] }> {
    return fetchWithLocalAuth('/api/admin/copy/demo-accounts')
  },
  async removeCopyDemoAccount(userId: string) {
    return fetchWithLocalAuth(`/api/admin/copy/demo-accounts/${userId}`, send('DELETE'))
  },
  async getAdminCopyEngine(): Promise<{ listening: unknown }> {
    return fetchWithLocalAuth('/api/admin/copy/engine')
  },
  async createCopyMaster(input: CopyMasterInput & { userId: string }) {
    return fetchWithLocalAuth('/api/admin/copy/masters', send('POST', input))
  },
  async updateCopyMaster(id: string, patch: CopyMasterInput) {
    return fetchWithLocalAuth(`/api/admin/copy/masters/${id}`, send('PATCH', patch))
  },
  async deleteCopyMaster(id: string) {
    return fetchWithLocalAuth(`/api/admin/copy/masters/${id}`, send('DELETE'))
  },

  // Contas / trading
  async getAccounts(): Promise<{ data: Account[] }> {
    const res = await fetchWithAuth('/api/accounts')
    const raw = res?.data?.accounts || res?.data || []
    const accounts: Account[] = Array.isArray(raw)
      ? raw.map((a: Account) => ({
          ...a, balance: Number(a.balance ?? 0), is_virtual: a.is_virtual ?? a.account_type === 'demo',
        }))
      : []
    return { data: accounts }
  },
  async switchAccount(_accountId: string): Promise<{ success: boolean }> {
    return { success: true }
  },
  async getOTP(accountId: string): Promise<{ data: { wsUrl: string } }> {
    const res = await fetchWithAuth(`/api/accounts/${accountId}/otp`, { method: 'POST' })
    return { data: { wsUrl: res?.data?.wsUrl || res?.data?.url || res?.wsUrl || res?.url } }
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
    } catch { return { count: 0 } }
  },
  async checkAdmin(accountId: string): Promise<{ isAdmin: boolean }> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/check`, {
        headers: { Authorization: `Bearer ${getToken()}`, 'x-cr': accountId },
      })
      return res.json()
    } catch { return { isAdmin: false } }
  },

  // Área e Copy Trade do utilizador
  async setMode(mode: AppMode | null): Promise<{ success: boolean; mode: AppMode | null }> {
    return copyRequest('/api/auth/mode', send('PUT', { mode }))
  },
  async getCopyPanel(): Promise<CopyPanel> {
    return copyRequest('/api/copy/panel')
  },
  async saveCopyPat(token: string, accountId?: string): Promise<{ success: boolean }> {
    return copyRequest('/api/copy/pat', send('POST', { token, accountId }))
  },
  async switchCopyAccount(accountId: string): Promise<{ success: boolean }> {
    return copyRequest('/api/copy/account', send('POST', { accountId }))
  },
  async deleteCopyPat(): Promise<{ success: boolean }> {
    return copyRequest('/api/copy/pat', send('DELETE'))
  },
  async followMaster(masterId: string, stake: number | null): Promise<{ success: boolean }> {
    return copyRequest('/api/copy/follow', send('POST', { masterId, stake }))
  },
  async unfollowMaster(): Promise<{ success: boolean }> {
    return copyRequest('/api/copy/unfollow', send('POST'))
  },
  async getCopyHistory(limit = 100): Promise<{ success: boolean; history: CopyHistoryEntry[] }> {
    return copyRequest(`/api/copy/history?limit=${limit}`)
  },

  // Rótulos das contas
  async getAccountLabels(): Promise<AccountLabels> {
    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/labels`)
      return res.json()
    } catch { return { realLabel: 'Real', demoLabel: 'Demo' } }
  },
  async setAccountLabels(accountId: string, labels: Partial<AccountLabels>): Promise<AccountLabels> {
    return fetchWithLocalAuth('/api/admin/labels', {
      ...send('POST', labels),
      headers: { Authorization: `Bearer ${getToken()}`, 'x-cr': accountId },
    })
  },
}
