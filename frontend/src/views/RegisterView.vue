<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { safeRedirect, useAuth } from '../composables/useAuth.js'

const route = useRoute()
const router = useRouter()
const { register, sendPhoneCode } = useAuth()

const USERNAME_RE = /^[A-Za-z0-9_\u4e00-\u9fff]{3,20}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^1[3-9]\d{9}$/
const CODE_RE = /^\d{6}$/

const mode = ref(route.query.mode === 'phone' ? 'phone' : 'email')
const form = ref({
  username: '',
  nickname: '',
  grade: '',
  email: '',
  phone: '',
  code: '',
  password: '',
  password2: '',
})
const errors = ref({})
const error = ref('')
const submitting = ref(false)

// 短信验证码（手机号注册）
const codeNotice = ref('')
const codeError = ref('')
const devCode = ref('')
const sendingCode = ref(false)
const cooldown = ref(0)
let codeTimer = null

function clearCodeTimer() {
  if (codeTimer) {
    clearInterval(codeTimer)
    codeTimer = null
  }
}

function startCooldown() {
  clearCodeTimer()
  cooldown.value = 60
  codeTimer = setInterval(() => {
    cooldown.value -= 1
    if (cooldown.value <= 0) {
      cooldown.value = 0
      clearCodeTimer()
    }
  }, 1000)
}

onBeforeUnmount(clearCodeTimer)

function switchMode(next) {
  if (mode.value === next) return
  mode.value = next
  errors.value = {}
  error.value = ''
  codeNotice.value = ''
  codeError.value = ''
  devCode.value = ''
}

const redirect = computed(() => {
  const raw = route.query.redirect
  return typeof raw === 'string' && raw ? safeRedirect(raw) : ''
})

const loginLink = computed(() => ({
  path: '/login',
  query: redirect.value ? { redirect: redirect.value } : {},
}))

const cleanPhone = computed(() => form.value.phone.replace(/[\s-]/g, ''))

async function sendCode() {
  if (sendingCode.value || cooldown.value > 0) return
  codeNotice.value = ''
  codeError.value = ''
  devCode.value = ''
  const phone = cleanPhone.value
  const next = { ...errors.value }
  if (!PHONE_RE.test(phone)) {
    next.phone = '请输入正确的 11 位手机号'
    errors.value = next
    return
  }
  delete next.phone
  errors.value = next
  sendingCode.value = true
  try {
    const data = await sendPhoneCode(phone, 'register')
    codeNotice.value = `验证码已发送至 ${phone}，5 分钟内有效。`
    const raw = data && typeof data.devCode === 'string' ? data.devCode : ''
    devCode.value = /^\d{6}$/.test(raw) ? raw : ''
    startCooldown()
  } catch (e) {
    if (e && e.errors) {
      errors.value = { ...errors.value, ...e.errors }
      codeError.value = ''
    } else {
      codeError.value = (e && e.message) || '验证码发送失败，请稍后重试'
    }
  } finally {
    sendingCode.value = false
  }
}

function validate() {
  const next = {}
  const username = form.value.username.trim()
  if (mode.value === 'email') {
    if (!USERNAME_RE.test(username)) {
      next.username = '用户名需为 3–20 位中文、字母、数字或下划线'
    }
  } else if (username && !USERNAME_RE.test(username)) {
    next.username = '用户名需为 3–20 位中文、字母、数字或下划线'
  }
  if (form.value.nickname.trim().length > 30) {
    next.nickname = '昵称不能超过 30 个字符'
  }
  if (mode.value === 'email') {
    const email = form.value.email.trim()
    if (!email) {
      next.email = '请填写邮箱，用于邮箱验证与找回密码'
    } else if (!EMAIL_RE.test(email)) {
      next.email = '邮箱格式不正确'
    } else if (email.length > 254) {
      next.email = '邮箱过长'
    }
  } else {
    const phone = cleanPhone.value
    if (!phone) {
      next.phone = '请填写手机号'
    } else if (!PHONE_RE.test(phone)) {
      next.phone = '请输入正确的 11 位手机号'
    }
    const code = form.value.code.trim()
    if (!code) {
      next.code = '请填写短信验证码'
    } else if (!CODE_RE.test(code)) {
      next.code = '请输入 6 位数字验证码'
    }
  }
  if (!form.value.password) {
    next.password = '请设置密码'
  } else if (form.value.password.length < 8) {
    next.password = '密码至少 8 位，不要使用常见密码或纯数字'
  } else if (form.value.password.length > 128) {
    next.password = '密码不能超过 128 位'
  }
  if (form.value.password !== form.value.password2) {
    next.password2 = '两次输入的密码不一致'
  }
  errors.value = next
  return Object.keys(next).length === 0
}

async function submit() {
  if (submitting.value) return
  error.value = ''
  if (!validate()) return
  submitting.value = true
  try {
    const base = {
      nickname: form.value.nickname.trim(),
      grade: form.value.grade === '' ? null : Number(form.value.grade),
      password: form.value.password,
      password2: form.value.password2,
    }
    const username = form.value.username.trim()
    const payload =
      mode.value === 'phone'
        ? {
            ...base,
            phone: cleanPhone.value,
            code: form.value.code.trim(),
            ...(username ? { username } : {}),
          }
        : { ...base, username, email: form.value.email.trim() }
    const data = await register(payload)
    if (redirect.value) {
      router.replace(redirect.value)
    } else {
      const query =
        mode.value === 'phone' ? { phone: 'verified' } : data && data.emailSent ? { verify: 'sent' } : {}
      router.replace({ path: '/account', query })
    }
  } catch (e) {
    if (e && e.errors) {
      errors.value = { ...e.errors }
      error.value = ''
    } else {
      error.value = e && e.message ? e.message : '注册失败，请稍后重试'
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="page-head">
    <div class="wrap">
      <span class="eyebrow">Account</span>
      <h1>注册账号</h1>
      <p class="lead">
        支持邮箱注册与手机号注册（需短信验证码）。注册后错题本与打印记录会按账号保存到服务器：登录同一账号即可在另一台设备继续使用。游客时期的数据会在注册后自动并入账号。
      </p>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="auth-card">
        <form @submit.prevent="submit" novalidate>
          <div class="auth-tabs" role="tablist" aria-label="注册方式">
            <button
              type="button"
              role="tab"
              class="auth-tab"
              :class="{ 'auth-tab--active': mode === 'email' }"
              :aria-selected="mode === 'email'"
              @click="switchMode('email')"
            >
              邮箱注册
            </button>
            <button
              type="button"
              role="tab"
              class="auth-tab"
              :class="{ 'auth-tab--active': mode === 'phone' }"
              :aria-selected="mode === 'phone'"
              @click="switchMode('phone')"
            >
              手机号注册
            </button>
          </div>

          <template v-if="mode === 'email'">
            <label class="field">
              <span class="field__label">用户名</span>
              <input
                v-model="form.username"
                class="input"
                type="text"
                name="username"
                autocomplete="username"
                maxlength="20"
                placeholder="3–20 位中文、字母、数字或下划线"
              />
              <span class="field__hint">登录时使用，注册后不可修改。</span>
              <span v-if="errors.username" class="form-error">{{ errors.username }}</span>
            </label>

            <label class="field">
              <span class="field__label">邮箱</span>
              <input
                v-model="form.email"
                class="input"
                type="email"
                name="email"
                autocomplete="email"
                maxlength="254"
                required
                placeholder="用于验证邮箱与找回密码"
              />
              <span class="field__hint">注册后会向该邮箱发送验证邮件；忘记密码时也通过它找回。</span>
              <span v-if="errors.email" class="form-error">{{ errors.email }}</span>
            </label>
          </template>

          <template v-else>
            <label class="field">
              <span class="field__label">手机号</span>
              <input
                v-model="form.phone"
                class="input"
                type="tel"
                name="phone"
                inputmode="numeric"
                autocomplete="tel"
                maxlength="11"
                required
                placeholder="请输入 11 位手机号"
                @input="form.phone = form.phone.replace(/\D/g, '')"
              />
              <span class="field__hint">用于接收注册验证码；忘记密码时也可通过该手机号找回。</span>
              <span v-if="errors.phone" class="form-error">{{ errors.phone }}</span>
            </label>

            <div class="field">
              <span class="field__label">短信验证码</span>
              <div class="code-row">
                <input
                  v-model="form.code"
                  class="input"
                  type="text"
                  name="code"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  maxlength="6"
                  placeholder="6 位验证码"
                  @input="form.code = form.code.replace(/\D/g, '')"
                />
                <button
                  type="button"
                  class="btn btn--quiet"
                  :disabled="sendingCode || cooldown > 0"
                  @click="sendCode"
                >
                  {{ sendingCode ? '发送中…' : cooldown > 0 ? `重新发送（${cooldown}s）` : '获取验证码' }}
                </button>
              </div>
              <span class="field__hint">验证码 6 位数字，5 分钟内有效，只能使用一次。</span>
              <p v-if="codeNotice" class="notice notice--ok code-notice" role="status">{{ codeNotice }}</p>
              <p v-if="devCode" class="dev-hint">开发模式验证码：{{ devCode }}（也已打印到后端控制台）</p>
              <p v-if="codeError" class="form-error" role="alert">{{ codeError }}</p>
              <span v-if="errors.code" class="form-error">{{ errors.code }}</span>
            </div>

            <label class="field">
              <span class="field__label">用户名（选填）</span>
              <input
                v-model="form.username"
                class="input"
                type="text"
                name="username"
                autocomplete="username"
                maxlength="20"
                placeholder="不填则默认使用手机号"
              />
              <span class="field__hint">登录时可用手机号或这里的用户名，注册后不可修改。</span>
              <span v-if="errors.username" class="form-error">{{ errors.username }}</span>
            </label>
          </template>

          <label class="field">
            <span class="field__label">昵称（选填）</span>
            <input v-model="form.nickname" class="input" type="text" name="nickname" maxlength="30" placeholder="显示在页面顶部，可不填" />
            <span v-if="errors.nickname" class="form-error">{{ errors.nickname }}</span>
          </label>

          <label class="field">
            <span class="field__label">年级（选填）</span>
            <select v-model="form.grade" class="select" name="grade">
              <option value="">暂不选择</option>
              <option v-for="g in 6" :key="g" :value="String(g)">{{ g }} 年级</option>
            </select>
            <span class="field__hint">用于后续按年级推荐练习，可在「我的账号」修改。</span>
            <span v-if="errors.grade" class="form-error">{{ errors.grade }}</span>
          </label>

          <label class="field">
            <span class="field__label">密码</span>
            <input
              v-model="form.password"
              class="input"
              type="password"
              name="new-password"
              autocomplete="new-password"
              maxlength="128"
              placeholder="至少 8 位，避免常见密码或纯数字"
            />
            <span v-if="errors.password" class="form-error">{{ errors.password }}</span>
          </label>

          <label class="field">
            <span class="field__label">确认密码</span>
            <input
              v-model="form.password2"
              class="input"
              type="password"
              name="confirm-password"
              autocomplete="new-password"
              maxlength="128"
              placeholder="再输入一次密码"
            />
            <span v-if="errors.password2" class="form-error">{{ errors.password2 }}</span>
          </label>

          <p v-if="error" class="form-error" role="alert">{{ error }}</p>

          <div class="btn-row" style="margin-top: 22px">
            <button type="submit" class="btn btn--solid" :disabled="submitting">
              {{ submitting ? '注册中…' : '注册并登录' }}
            </button>
            <RouterLink :to="loginLink" class="btn btn--quiet">已有账号？去登录</RouterLink>
          </div>
        </form>
      </div>
    </div>
  </section>
</template>
