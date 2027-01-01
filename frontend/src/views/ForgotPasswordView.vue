<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth.js'

const router = useRouter()
const { forgotPassword, forgotPasswordByPhone, resetPasswordByPhone } = useAuth()
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^1[3-9]\d{9}$/
const CODE_RE = /^\d{6}$/

const mode = ref('email')

// 邮箱找回
const email = ref('')
const error = ref('')
const notice = ref('')
const devUrl = ref('')
const submitting = ref(false)
const cooldown = ref(0)
let timer = null

// 手机号找回
const phone = ref('')
const code = ref('')
const password = ref('')
const password2 = ref('')
const phoneErrors = ref({})
const phoneError = ref('')
const phoneNotice = ref('')
const devCode = ref('')
const sending = ref(false)
const resetting = ref(false)
const phoneCooldown = ref(0)
const codeSent = ref(false)
let phoneTimer = null

function clearTimer() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

function startCooldown() {
  clearTimer()
  cooldown.value = 60
  timer = setInterval(() => {
    cooldown.value -= 1
    if (cooldown.value <= 0) {
      cooldown.value = 0
      clearTimer()
    }
  }, 1000)
}

function clearPhoneTimer() {
  if (phoneTimer) {
    clearInterval(phoneTimer)
    phoneTimer = null
  }
}

function startPhoneCooldown() {
  clearPhoneTimer()
  phoneCooldown.value = 60
  phoneTimer = setInterval(() => {
    phoneCooldown.value -= 1
    if (phoneCooldown.value <= 0) {
      phoneCooldown.value = 0
      clearPhoneTimer()
    }
  }, 1000)
}

onBeforeUnmount(() => {
  clearTimer()
  clearPhoneTimer()
})

function switchMode(next) {
  if (mode.value === next) return
  mode.value = next
  error.value = ''
  notice.value = ''
  devUrl.value = ''
  phoneError.value = ''
  phoneErrors.value = {}
}

async function submit() {
  if (submitting.value || cooldown.value > 0) return
  error.value = ''
  notice.value = ''
  devUrl.value = ''
  const value = email.value.trim()
  if (!value) {
    error.value = '请填写注册邮箱'
    return
  }
  if (!EMAIL_RE.test(value) || value.length > 254) {
    error.value = '邮箱格式不正确'
    return
  }
  submitting.value = true
  try {
    const data = await forgotPassword(value)
    notice.value = (data && data.message) || '如果该邮箱已注册，我们已发送重置密码邮件，请查收。'
    const raw = data && typeof data.devUrl === 'string' ? data.devUrl : ''
    devUrl.value = /^https?:\/\//.test(raw) ? raw : ''
    startCooldown()
  } catch (e) {
    error.value = (e && e.message) || '发送失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}

async function sendPhoneSms() {
  if (sending.value || phoneCooldown.value > 0) return
  phoneError.value = ''
  phoneNotice.value = ''
  phoneErrors.value = {}
  devCode.value = ''
  const value = phone.value.replace(/[\s-]/g, '')
  if (!PHONE_RE.test(value)) {
    phoneErrors.value = { phone: '请输入正确的 11 位手机号' }
    return
  }
  sending.value = true
  try {
    const data = await forgotPasswordByPhone(value)
    phone.value = value
    codeSent.value = true
    phoneNotice.value = (data && data.message) || '如果该手机号已注册，我们已发送验证码，请查收。'
    const raw = data && typeof data.devCode === 'string' ? data.devCode : ''
    devCode.value = /^\d{6}$/.test(raw) ? raw : ''
    startPhoneCooldown()
  } catch (e) {
    if (e && e.errors) phoneErrors.value = { ...e.errors }
    phoneError.value = (e && e.message) || '验证码发送失败，请稍后重试'
  } finally {
    sending.value = false
  }
}

async function submitPhoneReset() {
  if (resetting.value) return
  phoneError.value = ''
  phoneErrors.value = {}
  const value = phone.value.replace(/[\s-]/g, '')
  const next = {}
  if (!PHONE_RE.test(value)) next.phone = '请输入正确的 11 位手机号'
  if (!CODE_RE.test(code.value.trim())) next.code = '请输入 6 位数字验证码'
  if (!password.value) {
    next.password = '请设置新密码'
  } else if (password.value.length < 8) {
    next.password = '新密码至少 8 位，不要使用常见密码或纯数字'
  } else if (password.value.length > 128) {
    next.password = '密码不能超过 128 位'
  }
  if (password.value !== password2.value) {
    next.password2 = '两次输入的新密码不一致'
  }
  if (Object.keys(next).length) {
    phoneErrors.value = next
    return
  }
  resetting.value = true
  try {
    const data = await resetPasswordByPhone(value, code.value.trim(), password.value, password2.value)
    router.replace({
      path: '/login',
      query: { username: (data && data.username) || '', reset: '1' },
    })
  } catch (e) {
    if (e && e.errors) phoneErrors.value = { ...e.errors }
    else phoneError.value = (e && e.message) || '重置失败，请稍后重试'
  } finally {
    resetting.value = false
  }
}
</script>

<template>
  <section class="page-head">
    <div class="wrap">
      <span class="eyebrow">Account</span>
      <h1>找回密码</h1>
      <p class="lead">
        可以用注册邮箱或绑定的手机号找回：邮箱会收到一封重置密码邮件（链接 30 分钟内有效）；手机号会收到 6 位短信验证码（5 分钟内有效），填入后即可设置新密码。
      </p>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="auth-card">
        <div class="auth-tabs" role="tablist" aria-label="找回方式">
          <button
            type="button"
            role="tab"
            class="auth-tab"
            :class="{ 'auth-tab--active': mode === 'email' }"
            :aria-selected="mode === 'email'"
            @click="switchMode('email')"
          >
            邮箱找回
          </button>
          <button
            type="button"
            role="tab"
            class="auth-tab"
            :class="{ 'auth-tab--active': mode === 'phone' }"
            :aria-selected="mode === 'phone'"
            @click="switchMode('phone')"
          >
            手机号找回
          </button>
        </div>

        <form v-if="mode === 'email'" @submit.prevent="submit" novalidate>
          <label class="field">
            <span class="field__label">注册邮箱</span>
            <input
              v-model="email"
              class="input"
              type="email"
              name="email"
              autocomplete="email"
              maxlength="254"
              placeholder="请输入注册时填写的邮箱"
            />
          </label>
          <p v-if="notice" class="notice notice--ok" role="status" style="margin-top: 14px">{{ notice }}</p>
          <p v-if="devUrl" class="dev-hint" style="margin-top: 10px">
            开发模式：
            <a :href="devUrl" target="_blank" rel="noopener">直接打开重置密码链接</a>
            （同一封邮件也已打印到后端控制台）
          </p>
          <p v-if="error" class="form-error" role="alert">{{ error }}</p>
          <div class="btn-row" style="margin-top: 22px">
            <button type="submit" class="btn btn--solid" :disabled="submitting || cooldown > 0">
              {{ submitting ? '发送中…' : cooldown > 0 ? `重新发送（${cooldown}s）` : '发送重置邮件' }}
            </button>
            <RouterLink to="/login" class="btn btn--quiet">返回登录</RouterLink>
          </div>
        </form>

        <template v-else>
          <form @submit.prevent="sendPhoneSms" novalidate>
            <div class="field">
              <span class="field__label">注册手机号</span>
              <div class="code-row">
                <input
                  v-model="phone"
                  class="input"
                  type="tel"
                  inputmode="numeric"
                  autocomplete="tel"
                  maxlength="11"
                  placeholder="请输入绑定的手机号"
                  @input="phone = phone.replace(/\D/g, '')"
                />
                <button type="submit" class="btn btn--quiet" :disabled="sending || phoneCooldown > 0">
                  {{ sending ? '发送中…' : phoneCooldown > 0 ? `重新发送（${phoneCooldown}s）` : '获取验证码' }}
                </button>
              </div>
              <span v-if="phoneErrors.phone" class="form-error">{{ phoneErrors.phone }}</span>
            </div>
          </form>

          <p v-if="phoneNotice" class="notice notice--ok" role="status" style="margin-top: 14px">{{ phoneNotice }}</p>
          <p v-if="devCode" class="dev-hint" style="margin-top: 10px">
            开发模式验证码：{{ devCode }}（也已打印到后端控制台）
          </p>
          <p v-if="phoneError" class="form-error" role="alert">{{ phoneError }}</p>

          <form v-if="codeSent" @submit.prevent="submitPhoneReset" novalidate style="margin-top: 18px">
            <label class="field">
              <span class="field__label">短信验证码</span>
              <input
                v-model="code"
                class="input"
                type="text"
                inputmode="numeric"
                autocomplete="one-time-code"
                maxlength="6"
                placeholder="请输入 6 位验证码"
                @input="code = code.replace(/\D/g, '')"
              />
              <span v-if="phoneErrors.code" class="form-error">{{ phoneErrors.code }}</span>
            </label>
            <label class="field">
              <span class="field__label">新密码</span>
              <input
                v-model="password"
                class="input"
                type="password"
                autocomplete="new-password"
                maxlength="128"
                placeholder="至少 8 位，避免常见密码或纯数字"
              />
              <span v-if="phoneErrors.password" class="form-error">{{ phoneErrors.password }}</span>
            </label>
            <label class="field">
              <span class="field__label">确认新密码</span>
              <input
                v-model="password2"
                class="input"
                type="password"
                autocomplete="new-password"
                maxlength="128"
                placeholder="再输入一次新密码"
              />
              <span v-if="phoneErrors.password2" class="form-error">{{ phoneErrors.password2 }}</span>
            </label>
            <div class="btn-row" style="margin-top: 22px">
              <button type="submit" class="btn btn--solid" :disabled="resetting">
                {{ resetting ? '提交中…' : '重置密码' }}
              </button>
              <RouterLink to="/login" class="btn btn--quiet">返回登录</RouterLink>
            </div>
          </form>

          <div v-else class="btn-row" style="margin-top: 22px">
            <RouterLink to="/login" class="btn btn--quiet">返回登录</RouterLink>
          </div>
        </template>
      </div>
      <p class="small muted auth-foot">
        还没有账号？<RouterLink to="/register" class="text-link">去注册</RouterLink>。
        为保护账号安全，无论邮箱或手机号是否已注册，页面都会显示相同的发送提示。
      </p>
    </div>
  </section>
</template>
