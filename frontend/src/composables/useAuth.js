import { computed, reactive } from 'vue'
import { setActiveUserId } from './session.js'

// 登录态（模块级单例）：由 App.vue 启动时 ensureAuthReady() 恢复，路由守卫与头部共用。
const state = reactive({ user: null, ready: false })
let mePromise = null

export class ApiError extends Error {
  constructor(message, status = 0, errors = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors || null
  }
}

function readCookie(name) {
  if (typeof document === 'undefined' || typeof document.cookie !== 'string') return ''
  const parts = document.cookie.split(';')
  for (const part of parts) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    if (part.slice(0, idx).trim() === name) {
      const raw = part.slice(idx + 1).trim()
      try {
        return decodeURIComponent(raw)
      } catch (e) {
        return raw
      }
    }
  }
  return ''
}

let csrfPromise = null

// 确保拿到 CSRF Cookie（写请求前调用）；同一时刻只发一次 csrf 请求。
export async function ensureCsrf() {
  const existing = readCookie('csrftoken')
  if (existing) return existing
  if (typeof fetch !== 'function') return ''
  if (!csrfPromise) {
    csrfPromise = fetch('/api/auth/csrf/', {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    })
      .then((res) => (res && res.ok ? res.json() : null))
      .catch(() => null)
      .finally(() => {
        csrfPromise = null
      })
  }
  await csrfPromise
  return readCookie('csrftoken')
}

// 统一 API 请求：同源 Cookie、JSON 请求体、自动附带 X-CSRFToken，错误统一抛 ApiError。
export async function apiFetch(path, options = {}) {
  if (typeof fetch !== 'function') throw new ApiError('当前环境不支持网络请求')
  if (typeof path !== 'string' || !path.startsWith('/api/')) throw new ApiError('无效的接口地址')
  const method = String(options.method || 'GET').toUpperCase()
  const headers = { Accept: 'application/json', ...(options.headers || {}) }
  let body
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(options.body)
  }
  if (method !== 'GET' && method !== 'HEAD') {
    const token = await ensureCsrf()
    if (token) headers['X-CSRFToken'] = token
  }
  let res
  try {
    res = await fetch(path, { method, credentials: 'same-origin', headers, body })
  } catch (e) {
    throw new ApiError('网络异常，请确认后端服务已启动')
  }
  let data = null
  try {
    data = await res.json()
  } catch (e) {
    data = null
  }
  if (!res.ok) {
    const message = (data && (data.error || data.detail)) || `请求失败（${res.status}）`
    throw new ApiError(message, res.status, data && data.errors ? data.errors : null)
  }
  return data || {}
}

function normalizeUser(user) {
  if (!user || typeof user !== 'object') return null
  const id = Number(user.id)
  if (!Number.isFinite(id) || id <= 0) return null
  return {
    id,
    username: String(user.username || ''),
    email: String(user.email || ''),
    emailVerified: Boolean(user.email && user.emailVerified),
    phone: String(user.phone || ''),
    phoneVerified: Boolean(user.phone && user.phoneVerified),
    nickname: String(user.nickname || ''),
    grade: user.grade === null || user.grade === undefined ? null : Number(user.grade),
    isStaff: Boolean(user.isStaff),
    dateJoined: String(user.dateJoined || ''),
  }
}

function applyUser(user) {
  state.user = normalizeUser(user)
  setActiveUserId(state.user ? state.user.id : null)
}

// 首次进入站点时向后端确认登录态（只请求一次，并发调用共享同一个 Promise）。
export async function ensureAuthReady() {
  if (state.ready) return state.user
  if (!mePromise) {
    mePromise = (async () => {
      try {
        const data = await apiFetch('/api/auth/me/')
        applyUser(data && data.user ? data.user : null)
      } catch (e) {
        applyUser(null)
      } finally {
        state.ready = true
        mePromise = null
      }
      return state.user
    })()
  }
  return mePromise
}

export async function refreshMe() {
  state.ready = false
  mePromise = null
  return ensureAuthReady()
}

// 登录/注册成功后的跳转目标：仅允许站内路径，拒绝 //evil.com、/\evil.com、外部协议等开放重定向
export function safeRedirect(raw, fallback = '/account') {
  if (typeof raw !== 'string' || !raw) return fallback
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.includes('\\')) return fallback
  if (raw.startsWith('/login') || raw.startsWith('/register')) return fallback
  return raw
}

export function useAuth() {
  const user = computed(() => state.user)
  const ready = computed(() => state.ready)
  const isAuthenticated = computed(() => Boolean(state.user))

  async function login(username, password) {
    const data = await apiFetch('/api/auth/login/', {
      method: 'POST',
      body: { username: String(username || '').trim(), password: String(password || '') },
    })
    applyUser(data.user)
    state.ready = true
    return state.user
  }

  async function register(payload) {
    const data = await apiFetch('/api/auth/register/', { method: 'POST', body: payload })
    applyUser(data.user)
    state.ready = true
    return data
  }

  async function logout() {
    try {
      await apiFetch('/api/auth/logout/', { method: 'POST', body: {} })
    } finally {
      applyUser(null)
      state.ready = true
    }
  }

  async function changePassword(oldPassword, newPassword) {
    return apiFetch('/api/auth/password/', {
      method: 'POST',
      body: { old_password: String(oldPassword || ''), new_password: String(newPassword || '') },
    })
  }

  async function updateProfile(payload) {
    const data = await apiFetch('/api/auth/profile/', { method: 'POST', body: payload })
    applyUser(data.user)
    return data
  }

  // 给当前登录账号的邮箱发送验证邮件（24 小时内有效）
  async function sendVerifyEmail() {
    return apiFetch('/api/auth/email/send-verification/', { method: 'POST', body: {} })
  }

  // 核销邮箱验证令牌；若当前登录的就是该账号，同步刷新登录态里的 emailVerified
  async function verifyEmail(token) {
    const data = await apiFetch('/api/auth/email/verify/', {
      method: 'POST',
      body: { token: String(token || '') },
    })
    if (data && data.user) applyUser(data.user)
    else if (state.user) await refreshMe()
    return data
  }

  // 申请找回密码：无论邮箱是否注册，后端都返回同一句提示
  async function forgotPassword(email) {
    return apiFetch('/api/auth/password/forgot/', {
      method: 'POST',
      body: { email: String(email || '').trim() },
    })
  }

  // 用重置令牌设置新密码（30 分钟内有效、只能使用一次）
  async function resetPassword(token, password, password2) {
    return apiFetch('/api/auth/password/reset/', {
      method: 'POST',
      body: {
        token: String(token || ''),
        password: String(password || ''),
        password2: String(password2 || ''),
      },
    })
  }

  // 发送手机短信验证码：purpose='register'（注册，未登录）/ 'bind'（绑定手机，需登录）
  async function sendPhoneCode(phone, purpose = 'register') {
    return apiFetch('/api/auth/phone/send-code/', {
      method: 'POST',
      body: { phone: String(phone || '').trim(), purpose: String(purpose || 'register') },
    })
  }

  // 绑定 / 更换手机号（需先获取 bind 用途验证码；成功后同步刷新登录态里的 phone / phoneVerified）
  async function bindPhone(phone, code) {
    const data = await apiFetch('/api/auth/phone/bind/', {
      method: 'POST',
      body: { phone: String(phone || '').trim(), code: String(code || '').trim() },
    })
    if (data && data.user) applyUser(data.user)
    return data
  }

  // 手机号找回密码：向已注册该手机号的账号发送 6 位验证码（未注册也返回同样提示）
  async function forgotPasswordByPhone(phone) {
    return apiFetch('/api/auth/password/forgot/', {
      method: 'POST',
      body: { phone: String(phone || '').trim() },
    })
  }

  // 用手机号 + 短信验证码设置新密码（5 分钟内有效、只能使用一次）
  async function resetPasswordByPhone(phone, code, password, password2) {
    return apiFetch('/api/auth/password/reset/', {
      method: 'POST',
      body: {
        phone: String(phone || '').trim(),
        code: String(code || '').trim(),
        password: String(password || ''),
        password2: String(password2 || ''),
      },
    })
  }

  return {
    state,
    user,
    ready,
    isAuthenticated,
    login,
    register,
    logout,
    changePassword,
    updateProfile,
    sendVerifyEmail,
    verifyEmail,
    forgotPassword,
    resetPassword,
    sendPhoneCode,
    bindPhone,
    forgotPasswordByPhone,
    resetPasswordByPhone,
    refreshMe,
    ensureAuthReady,
  }
}
