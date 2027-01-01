// 用户认证与云同步回归校验：后端接口/安全口径静态检查 + 前端认证与分桶同步动态测试 + 后端测试套件
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const project = path.resolve(frontend, '..')
const read = (p) => fs.readFileSync(path.isAbsolute(p) ? p : path.join(frontend, p), 'utf8')
const exists = (p) => fs.existsSync(path.isAbsolute(p) ? p : path.join(frontend, p))

let checks = 0
let errors = 0
function check(cond, msg) {
  checks += 1
  if (!cond) {
    errors += 1
    console.error('FAIL:', msg)
  }
}

// ---------------------------------------------------------------------------
// 1. 后端静态检查
// ---------------------------------------------------------------------------
const models = read(path.join(project, 'accounts/models.py'))
for (const token of ['class UserProfile', 'class AuthToken', 'class PhoneCode', 'email_verified', 'email_verified_at', 'PURPOSE_VERIFY', 'PURPOSE_RESET', 'PURPOSE_REGISTER', 'PURPOSE_BIND', 'phone_verified', 'phone_verified_at', 'uniq_profile_phone', 'class WrongBookItem', 'class PrintRecord', 'UniqueConstraint', 'related_name=\'wrong_items\'', 'related_name=\'print_records\'']) {
  check(models.includes(token), `accounts/models.py 包含 ${token}`)
}
const api = read(path.join(project, 'accounts/api.py'))
for (const token of [
  'create_user', 'authenticate', 'auth_login', 'auth_logout', 'check_password', 'set_password',
  'update_session_auth_hash', 'validate_password', 'ensure_csrf_cookie', 'get_token',
  '_rate_limit', 'transaction.atomic', 'sha256', 'FORBIDDEN_KEYS', 'ALLOWED_PATHS',
  'MAX_WRONG_ITEMS', 'MAX_PRINT_RECORDS', 'MAX_BODY_BYTES', 'MAX_RECORD_BYTES',
  'validate_email', 'if auth and not request.user.is_authenticated',
  'EmailMultiAlternatives', 'secrets.token_urlsafe', '_token_hash', 'send_verification_email', 'verify_email',
  'forgot_password', 'reset_password', 'VERIFY_TOKEN_TTL', 'RESET_TOKEN_TTL', 'email__iexact', 'email__iexact=email',
  'token_hash=_token_hash(raw)', 'if not email:', '如果该邮箱已注册',
  'PHONE_RE', '_normalize_phone', 'send_sms', 'send_phone_code', 'bind_phone', '_check_phone_code',
  '_new_phone_code', '_consume_phone_code', '_forgot_password_by_phone', '_reset_password_by_phone',
  '_resolve_login_user', '_dev_sms_hints', '如果该手机号已注册', 'PHONE_CODE_TTL', 'PHONE_CODE_MAX_ATTEMPTS',
]) {
  check(api.includes(token), `accounts/api.py 包含 ${token}`)
}
check(!api.includes('raw_password') && !api.includes("password = '"), 'accounts/api.py 无明文密码硬编码')
check(api.includes("EMAIL_VERIFY_SUBJECT = '【砚习】请验证你的邮箱'") && api.includes("PASSWORD_RESET_SUBJECT = '【砚习】重置密码'"), '邮件标题品牌统一为「砚习」')
check(!api.includes('习题练习'), 'accounts/api.py 无旧品牌「习题练习」')
check(api.includes("raise ApiException('用户名或密码错误', 400)"), '登录失败返回统一提示，不泄露账号是否存在')
check(api.includes("raise ApiException('请先登录', 401)") || api.includes("_json({'error': '请先登录'}, 401)"), '未登录访问云同步接口返回 401')

const accUrls = read(path.join(project, 'accounts/urls.py'))
for (const route of [
  'auth/csrf/', 'auth/register/', 'auth/login/', 'auth/logout/', 'auth/me/',
  'auth/password/', 'auth/password/forgot/', 'auth/password/reset/', 'auth/profile/',
  'auth/email/send-verification/', 'auth/email/verify/', 'auth/phone/send-code/', 'auth/phone/bind/',
  'wrongbook/', 'print-records/',
]) {
  check(accUrls.includes(route), `accounts/urls.py 注册路由 ${route}`)
}
check(exists(path.join(project, 'accounts/migrations/0001_initial.py')), 'accounts 初始迁移已生成')
check(
  fs.readdirSync(path.join(project, 'accounts/migrations')).some((f) => f.startsWith('0002_')),
  'accounts 邮箱验证迁移已生成',
)
check(
  fs.readdirSync(path.join(project, 'accounts/migrations')).some((f) => f.startsWith('0003_')),
  'accounts 手机号注册迁移已生成',
)
const smsPy = read(path.join(project, 'accounts/sms.py'))
for (const token of ['ConsoleSmsBackend', 'LocmemSmsBackend', 'HttpSmsBackend', 'def send_sms', 'def is_console_backend', 'SMS_HTTP_URL']) {
  check(smsPy.includes(token), `accounts/sms.py 包含 ${token}`)
}
const settings = read(path.join(project, 'mysite/settings.py'))
check(settings.includes("'accounts'"), 'settings 已注册 accounts 应用')
check(settings.includes('DATA_UPLOAD_MAX_MEMORY_SIZE = 4 * 1024 * 1024'), '请求体上限放宽到 4 MB')
check(settings.includes('SESSION_COOKIE_HTTPONLY = True'), 'Session Cookie HttpOnly')
check(settings.includes('SESSION_COOKIE_SAMESITE = \'Lax\''), 'Session Cookie SameSite=Lax')
check(settings.includes('CSRF_COOKIE_HTTPONLY = False'), 'CSRF Cookie 允许前端读取')
for (const token of ['DEFAULT_FROM_EMAIL', 'SITE_URL', 'DJANGO_EMAIL_HOST', 'DJANGO_EMAIL_PORT', 'DJANGO_EMAIL_USE_TLS', 'MAILERS = {\'default\': _mailer}', 'SMS_BACKEND', 'DJANGO_SMS_HTTP_URL', 'DJANGO_SMS_HTTP_TOKEN', 'DJANGO_SMS_HTTP_TIMEOUT']) {
  check(settings.includes(token), `settings 含邮件配置 ${token}`)
}
check(settings.includes("'砚习 <no-reply@localhost>'"), '默认发件人品牌统一为「砚习」')
check(read(path.join(project, 'mysite/urls.py')).includes("include('accounts.urls')"), '根路由挂载 accounts.urls')
const adminPy = read(path.join(project, 'accounts/admin.py'))
for (const token of ['UserProfileAdmin', 'WrongBookItemAdmin', 'PrintRecordAdmin', 'AuthTokenAdmin', 'PhoneCodeAdmin']) {
  check(adminPy.includes(token), `后台注册 ${token}`)
}

// ---------------------------------------------------------------------------
// 2. 前端静态检查
// ---------------------------------------------------------------------------
const auth = read('src/composables/useAuth.js')
for (const token of [
  'export async function apiFetch', "X-CSRFToken", "credentials: 'same-origin'", 'ensureCsrf',
  'export function safeRedirect', '/api/auth/csrf/', '/api/auth/login/', '/api/auth/register/',
  '/api/auth/logout/', '/api/auth/me/', '/api/auth/password/', '/api/auth/profile/',
  'ensureAuthReady', 'refreshMe', 'emailVerified',
  '/api/auth/email/send-verification/', '/api/auth/email/verify/',
  '/api/auth/password/forgot/', '/api/auth/password/reset/',
  'sendVerifyEmail', 'verifyEmail', 'forgotPassword', 'resetPassword',
  '/api/auth/phone/send-code/', '/api/auth/phone/bind/', 'sendPhoneCode', 'bindPhone',
  'forgotPasswordByPhone', 'resetPasswordByPhone', 'phoneVerified',
]) {
  check(auth.includes(token), `useAuth.js 包含 ${token}`)
}
check(!/https?:\/\//.test(auth), 'useAuth.js 使用同源相对路径，无硬编码后端域名')

const sessionSrc = read('src/composables/session.js')
check(sessionSrc.includes('export function scopedKey') && sessionSrc.includes(':u${'), 'session.js 按账号 id 生成分桶键')

const wrong = read('src/composables/useWrongBook.js')
check(wrong.includes('scopedKey(STORAGE_KEY)'), '错题本按账号分桶读写')
check(wrong.includes('guestWrongIds') && wrong.includes('function reload'), '错题本支持游客数据合并与分桶切换重载')
check(wrong.includes("'practice-bank:wrongbook:v1'"), '错题本保留游客基础键')

const rec = read('src/composables/usePrintRecords.js')
check(rec.includes('scopedKey(STORAGE_KEY)'), '打印记录按账号分桶读写')
check(rec.includes('guestPrintRecords') && rec.includes('function mergeRecords') && rec.includes('function reload'),
  '打印记录支持游客数据合并、云端合并与分桶切换重载')
check(rec.includes("'practice-bank:print-records:v1'"), '打印记录保留游客基础键')

const sync = read('src/composables/useCloudSync.js')
for (const token of ['export async function syncAll', 'export function initCloudSync', '/api/wrongbook/', '/api/print-records/', 'mergeRecords', 'guestWrongIds', 'guestPrintRecords', 'clearTimeout']) {
  check(sync.includes(token), `useCloudSync.js 包含 ${token}`)
}

const routerSrc = read('src/router/index.js')
for (const token of ["path: '/login'", "path: '/register'", "path: '/account'", "path: '/verify-email'", "path: '/forgot-password'", "path: '/reset-password'", 'requiresAuth: true', 'guestOnly: true', 'beforeEach', 'ensureAuthReady', "import('../views/LoginView.vue')", "import('../views/RegisterView.vue')", "import('../views/AccountView.vue')", "import('../views/VerifyEmailView.vue')", "import('../views/ForgotPasswordView.vue')", "import('../views/ResetPasswordView.vue')"]) {
  check(routerSrc.includes(token), `router 包含 ${token}`)
}
check(routerSrc.indexOf("path: '/login'") < routerSrc.indexOf('pathMatch'), '登录路由位于 404 兜底之前')
check(routerSrc.indexOf("path: '/reset-password'") < routerSrc.indexOf('pathMatch'), '找回密码路由位于 404 兜底之前')

for (const [file, needles] of [
  ['src/views/LoginView.vue', ['登录', 'useAuth', 'safeRedirect', 'type="password"', "/forgot-password", 'reset', '用户名 / 邮箱 / 手机号']],
  ['src/views/RegisterView.vue', ['注册', 'useAuth', 'password2', 'USERNAME_RE', 'safeRedirect', '请填写邮箱', 'emailSent', '邮箱注册', '手机号注册', 'sendPhoneCode', 'PHONE_RE', '获取验证码', 'devCode', 'auth-tab']],
  ['src/views/AccountView.vue', ['我的账号', '修改密码', '退出登录', '立即同步', 'syncAll', 'changePassword', 'updateProfile', 'emailVerified', 'sendVerifyEmail', '发送验证邮件', '重新发送', 'devVerifyUrl', 'phoneVerified', 'bindPhone', 'sendPhoneCode', '绑定手机号', '获取验证码', 'devPhoneCode', '更换绑定']],
  ['src/views/VerifyEmailView.vue', ['验证邮箱', 'verifyEmail', 'token']],
  ['src/views/ForgotPasswordView.vue', ['找回密码', 'forgotPassword', 'devUrl', 'dev-hint', '邮箱找回', '手机号找回', 'forgotPasswordByPhone', 'resetPasswordByPhone', 'codeSent', 'devCode', '重置密码']],
  ['src/views/ResetPasswordView.vue', ['重置密码', 'resetPassword', 'password2', 'forgot-password']],
]) {
  check(exists(file), `${file} 存在`)
  const text = read(file)
  for (const token of needles) check(text.includes(token), `${file} 包含 ${token}`)
}

const header = read('src/components/SiteHeader.vue')
check(header.includes('useAuth') && header.includes('to="/login"') && header.includes('to="/account"'), '顶部导航提供登录/账号入口')
check(header.indexOf('class="nav__link nav__record"') < header.indexOf('nav__user'), '账号入口位于打印记录按钮之后')
const app = read('src/App.vue')
check(app.includes('initCloudSync()') && app.includes('ensureAuthReady()'), 'App 启动时初始化云同步与登录态')
check(read('src/components/PrintRecordsPanel.vue').includes('syncState'), '打印记录面板展示同步状态')
check(read('src/data/site.js').includes('注册并登录后，错题本与历史记录会按账号同步保存到服务器'), 'FAQ 文案更新为账号云同步口径')
const footer = read('src/components/SiteFooter.vue')
const siteSrc = read('src/data/site.js')
check(footer.includes('footerNotes') && siteSrc.includes('export const footerNotes'), '页脚说明列读取 footerNotes')
for (const token of ['免登录即可练习', '跨设备同步', '邮箱或手机号注册', '缩放 100%']) {
  check(siteSrc.includes(token), `页脚说明包含「${token}」`)
}
check(!footer.includes('5173') && !footer.includes('/admin/') && !footer.includes('/api/'), '页脚不再展示开发环境信息')
const testsSrc = fs.readFileSync(path.join(frontend, '..', 'accounts/tests.py'), 'utf8')
for (const token of ['CsrfEnforcementTests', 'EmailVerificationTests', 'PasswordResetTests', 'PhoneRegisterTests', 'PhoneBindTests', 'PasswordResetByPhoneTests', 'BrokenEmailBackend', 'BrokenSmsBackend', 'django.core.mail.backends.locmem.EmailBackend', 'accounts.sms.LocmemSmsBackend']) {
  check(testsSrc.includes(token), `后端测试含 ${token}`)
}
check(settings.includes('DJANGO_EMAIL_BACKEND'), 'settings 支持环境变量切换邮件后端（测试/本地/生产）')

// ---------------------------------------------------------------------------
// 3. 前端动态测试（mock localStorage / document.cookie / fetch）
// ---------------------------------------------------------------------------
const store = new Map()
globalThis.window = {
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  },
}
// vue 的 runtime-dom 会在导入时检测 document 并调用 createElement('template')，这里补一个最小桩
globalThis.document = { cookie: '', createElement: () => ({ content: {}, innerHTML: '' }) }
const calls = []
const CSRF = 'csrf-test-token'
let loginShouldFail = false

function jsonResponse(status, payload) {
  return { ok: status >= 200 && status < 300, status, json: async () => payload }
}

globalThis.fetch = async (url, opts = {}) => {
  calls.push({ url, opts })
  if (url === '/api/auth/csrf/') {
    globalThis.document.cookie = `csrftoken=${CSRF}; Path=/`
    return jsonResponse(200, { csrfToken: CSRF })
  }
  if (url === '/api/auth/login/') {
    if (loginShouldFail) return jsonResponse(400, { error: '用户名或密码错误' })
    return jsonResponse(200, { user: { id: 42, username: 'demo', email: 'demo@example.com', nickname: '演示', grade: 3 } })
  }
  if (url === '/api/auth/me/') return jsonResponse(200, { user: null })
  if (url === '/api/auth/logout/') return jsonResponse(200, { ok: true })
  if (url === '/api/auth/email/send-verification/') return jsonResponse(200, { ok: true, email: 'demo@example.com', expiresIn: 86400 })
  if (url === '/api/auth/email/verify/') {
    return jsonResponse(200, { ok: true, email: 'demo@example.com', user: { id: 42, username: 'demo', email: 'demo@example.com', emailVerified: true, nickname: '演示', grade: 3 } })
  }
  if (url === '/api/auth/password/forgot/') {
    const body = String((opts && opts.body) || '')
    if (body.includes('"phone"')) return jsonResponse(200, { ok: true, message: '如果该手机号已注册，我们已发送验证码，请查收。', devCode: '654321' })
    return jsonResponse(200, { ok: true, message: '如果该邮箱已注册，我们已发送重置密码邮件，请查收。' })
  }
  if (url === '/api/auth/phone/send-code/') {
    return jsonResponse(200, { ok: true, phone: '13800138000', expiresIn: 300, cooldown: 60, devCode: '123456' })
  }
  if (url === '/api/auth/phone/bind/') {
    return jsonResponse(200, { ok: true, phone: '13800138000', user: { id: 42, username: 'demo', email: 'demo@example.com', emailVerified: true, phone: '13800138000', phoneVerified: true, nickname: '演示', grade: 3 } })
  }
  if (url === '/api/auth/password/reset/') return jsonResponse(200, { ok: true, username: 'demo' })
  return jsonResponse(200, { ok: true })
}

const { apiFetch, ApiError, safeRedirect, useAuth } = await import('../src/composables/useAuth.js')
const { activeUserId, scopedKey, setActiveUserId } = await import('../src/composables/session.js')
const { useWrongBook, guestWrongIds } = await import('../src/composables/useWrongBook.js')
const { usePrintRecords, guestPrintRecords } = await import('../src/composables/usePrintRecords.js')

// 3.1 写请求前自动取 CSRF 并附带 X-CSRFToken
await apiFetch('/api/auth/login/', { method: 'POST', body: { username: 'demo', password: 'Str0ng-Pass-2027' } })
check(calls.length === 2 && calls[0].url === '/api/auth/csrf/' && calls[0].opts.method === 'GET', '首次写请求前先 GET /api/auth/csrf/')
const postCall = calls[1]
check(postCall.url === '/api/auth/login/' && postCall.opts.method === 'POST', '写请求打到目标接口')
check(postCall.opts.headers['X-CSRFToken'] === CSRF, '写请求附带 X-CSRFToken')
check(postCall.opts.headers['Content-Type'] === 'application/json', '写请求为 JSON')
check(postCall.opts.credentials === 'same-origin', '请求携带同源 Cookie')
check(postCall.opts.body === JSON.stringify({ username: 'demo', password: 'Str0ng-Pass-2027' }), '请求体序列化为 JSON 字符串')

// 3.2 已有 CSRF Cookie 时不再重复请求
calls.length = 0
await apiFetch('/api/auth/logout/', { method: 'POST', body: {} })
check(calls.length === 1 && calls[0].url === '/api/auth/logout/', '已有 CSRF Cookie 时不重复请求')
check(calls[0].opts.headers['X-CSRFToken'] === CSRF, '后续写请求仍附带 CSRF 头')

// 3.3 拒绝非 /api/ 路径（防止回退成任意外链请求）
let rejected = false
try {
  await apiFetch('https://evil.example/steal', { method: 'POST' })
} catch (e) {
  rejected = e instanceof ApiError
}
check(rejected, 'apiFetch 拒绝非 /api/ 前缀地址')

// 3.4 错误响应统一抛 ApiError
loginShouldFail = true
let failed = null
try {
  await useAuth().login('demo', 'wrong-password')
} catch (e) {
  failed = e
}
check(failed instanceof ApiError && failed.status === 400 && failed.message === '用户名或密码错误', '登录失败抛出带状态码与消息的 ApiError')
loginShouldFail = false

// 3.5 开放重定向防护
check(safeRedirect('/math?grade=3') === '/math?grade=3', '允许站内回跳路径')
check(safeRedirect('//evil.com') === '/account', '拒绝协议相对外链 //evil.com')
check(safeRedirect('https://evil.com') === '/account', '拒绝绝对外链')
check(safeRedirect('/\\evil.com') === '/account', '拒绝反斜杠绕过')
check(safeRedirect('/login') === '/account', '拒绝跳回登录页造成循环')
check(safeRedirect(undefined) === '/account', '缺省回跳到账号页')

// 3.6 登录态与账号分桶
const authApi = useAuth()
const loggedIn = await authApi.login('demo', 'Str0ng-Pass-2027')
check(loggedIn && loggedIn.id === 42 && authApi.user.value.username === 'demo', '登录成功写入用户信息')
check(activeUserId.value === 42 && scopedKey('k') === 'k:u42', '登录后切换为账号分桶键')
check(authApi.isAuthenticated.value === true, '登录后 isAuthenticated 为 true')
check(loggedIn.emailVerified === false, '未验证邮箱的 emailVerified 归一化为 false')

// 3.6.1 邮箱验证与找回密码接口
calls.length = 0
const verified = await authApi.verifyEmail('tok-verify')
check(calls.length === 1 && calls[0].url === '/api/auth/email/verify/', 'verifyEmail 调用邮箱验证接口')
check(calls[0].opts.method === 'POST' && calls[0].opts.body === JSON.stringify({ token: 'tok-verify' }), 'verifyEmail 提交 token')
check(verified.ok === true && authApi.user.value.emailVerified === true, '验证成功后同步刷新登录态 emailVerified')
calls.length = 0
await authApi.sendVerifyEmail()
check(calls.length === 1 && calls[0].url === '/api/auth/email/send-verification/' && calls[0].opts.method === 'POST', 'sendVerifyEmail 调用发送验证邮件接口')
calls.length = 0
const forgot = await authApi.forgotPassword(' demo@example.com ')
check(calls.length === 1 && calls[0].url === '/api/auth/password/forgot/', 'forgotPassword 调用找回密码接口')
check(calls[0].opts.body === JSON.stringify({ email: 'demo@example.com' }), 'forgotPassword 去除首尾空格后提交邮箱')
calls.length = 0
await authApi.resetPassword('tok-reset', 'New-Pass-2027', 'New-Pass-2027')
check(calls.length === 1 && calls[0].url === '/api/auth/password/reset/', 'resetPassword 调用重置密码接口')
check(
  calls[0].opts.body === JSON.stringify({ token: 'tok-reset', password: 'New-Pass-2027', password2: 'New-Pass-2027' }),
  'resetPassword 提交令牌与两次新密码',
)
check(forgot.ok === true, 'forgotPassword 返回后端提示')

// 3.6.2 手机号注册验证码、绑定手机与手机号找回密码接口
check(loggedIn.phone === '' && loggedIn.phoneVerified === false, '未绑定手机号的 phone / phoneVerified 归一化为空与 false')
calls.length = 0
const smsSent = await authApi.sendPhoneCode(' 13800138000 ', 'register')
check(calls.length === 1 && calls[0].url === '/api/auth/phone/send-code/', 'sendPhoneCode 调用发送短信验证码接口')
check(calls[0].opts.method === 'POST' && calls[0].opts.body === JSON.stringify({ phone: '13800138000', purpose: 'register' }), 'sendPhoneCode 提交手机号与用途')
check(smsSent.devCode === '123456', '开发模式返回 devCode 便于自测')
calls.length = 0
const bindCode = await authApi.sendPhoneCode('13800138000', 'bind')
check(calls[0].opts.body === JSON.stringify({ phone: '13800138000', purpose: 'bind' }), 'sendPhoneCode 支持 bind 用途')
check(bindCode.ok === true, 'bind 用途发送成功')
calls.length = 0
const bound = await authApi.bindPhone(' 13800138000 ', ' 654321 ')
check(calls.length === 1 && calls[0].url === '/api/auth/phone/bind/', 'bindPhone 调用绑定手机号接口')
check(calls[0].opts.body === JSON.stringify({ phone: '13800138000', code: '654321' }), 'bindPhone 提交手机号与验证码')
check(bound.user.phone === '13800138000' && authApi.user.value.phoneVerified === true, '绑定成功后同步刷新登录态 phone / phoneVerified')
calls.length = 0
const forgotPhone = await authApi.forgotPasswordByPhone(' 13800138000 ')
check(calls.length === 1 && calls[0].url === '/api/auth/password/forgot/', 'forgotPasswordByPhone 调用找回密码接口')
check(calls[0].opts.body === JSON.stringify({ phone: '13800138000' }), 'forgotPasswordByPhone 只提交手机号')
check(forgotPhone.ok === true && forgotPhone.message.includes('如果该手机号已注册'), '手机号找回返回统一提示')
check(forgotPhone.devCode === '654321', '手机号找回开发模式返回 devCode')
calls.length = 0
const phoneReset = await authApi.resetPasswordByPhone('13800138000', '654321', 'New-Pass-2027', 'New-Pass-2027')
check(calls.length === 1 && calls[0].url === '/api/auth/password/reset/', 'resetPasswordByPhone 调用重置密码接口')
check(
  calls[0].opts.body === JSON.stringify({ phone: '13800138000', code: '654321', password: 'New-Pass-2027', password2: 'New-Pass-2027' }),
  'resetPasswordByPhone 提交手机号、验证码与两次新密码',
)
check(phoneReset.ok === true, '手机号重置密码成功返回')
await authApi.logout()
check(authApi.user.value === null && activeUserId.value === null && scopedKey('k') === 'k', '退出后恢复游客态与基础键')

// 3.7 错题本按账号分桶 + 游客数据合并
const wb = useWrongBook()
setActiveUserId(null)
wb.reload()
wb.clear()
wb.add('guest-q1')
check(store.get('practice-bank:wrongbook:v1') === JSON.stringify(['guest-q1']), '游客错题写入基础键')
check(guestWrongIds().join(',') === 'guest-q1', 'guestWrongIds 读取游客桶')
setActiveUserId(42)
wb.reload()
check(wb.ids.value.length === 0, '切到账号桶后读到账号自己的数据，不串游客数据')
wb.add('user-q1')
check(store.get('practice-bank:wrongbook:v1:u42') === JSON.stringify(['user-q1']), '登录后错题写入账号分桶键')
check(!JSON.parse(store.get('practice-bank:wrongbook:v1')).includes('user-q1'), '账号错题不写入游客桶')
setActiveUserId(null)
wb.reload()
check(wb.ids.value.join(',') === 'guest-q1', '退出后重新读到游客桶')
wb.clear()
setActiveUserId(42)
wb.reload()
wb.clear()

// 3.8 打印记录云端合并（同指纹保留较新、按时间倒序）
const pr = usePrintRecords()
setActiveUserId(null)
pr.reload()
pr.clearRecords()
const mk = (id, fp, ts) => ({
  id,
  createdAt: ts,
  subjectKey: 'math',
  subjectLabel: '数学',
  source: 'fun',
  title: `数学 · 趣味数学 · ${id}`,
  summary: '',
  route: { path: '/math/arith', query: { type: 'fun' } },
  printScope: '',
  answerGroups: [{ label: '答案', items: ['3+2=5'] }],
  customData: null,
  fingerprint: fp,
})
pr.mergeRecords([mk('pr-old', 'fp-1', 1000), mk('pr-new', 'fp-1', 2000), mk('pr-b', 'fp-2', 1500), { bad: true }])
check(pr.records.value.length === 2, '合并云端记录按 fingerprint 去重并丢弃非法项')
check(pr.records.value[0].id === 'pr-new', '同一指纹保留 createdAt 较新的一条')
check(pr.records.value[1].id === 'pr-b', '合并后按 createdAt 倒序排列')
check(JSON.parse(store.get('practice-bank:print-records:v1')).length === 2, '合并结果写回游客桶 localStorage')
check(guestPrintRecords().length === 2, 'guestPrintRecords 读取游客桶')
pr.clearRecords()

// ---------------------------------------------------------------------------
// 4. 后端测试套件（真实数据库 + CSRF + 限流 + 云同步）
// ---------------------------------------------------------------------------
const python = path.join(project, '.venv', 'Scripts', 'python.exe')
if (fs.existsSync(python)) {
  const res = spawnSync(python, ['manage.py', 'test', 'accounts', '-v', '0'], {
    cwd: project,
    encoding: 'utf8',
    timeout: 300000,
  })
  const ok = res.status === 0
  check(ok, `manage.py test accounts 通过：${ok ? '' : String(res.stderr || res.stdout).slice(-400)}`)
  if (!ok) console.error(String(res.stderr || res.stdout).slice(-1200))
} else {
  check(false, '未找到 .venv/Scripts/python.exe，无法运行后端测试')
}

console.log(`auth checks: ${checks}, errors: ${errors}`)
if (errors > 0) process.exit(1)
