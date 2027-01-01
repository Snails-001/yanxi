<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth.js'
import { syncAll, syncState } from '../composables/useCloudSync.js'
import { useWrongBook } from '../composables/useWrongBook.js'
import { usePrintRecords } from '../composables/usePrintRecords.js'

const route = useRoute()
const router = useRouter()
const {
  user,
  logout,
  updateProfile,
  changePassword,
  sendVerifyEmail,
  refreshMe,
  sendPhoneCode,
  bindPhone,
} = useAuth()
const { count: wrongCount } = useWrongBook()
const { count: recordCount } = usePrintRecords()

const PHONE_RE = /^1[3-9]\d{9}$/
const CODE_RE = /^\d{6}$/

const profileForm = ref({ nickname: '', email: '', grade: '' })
const profileErrors = ref({})
const profileNotice = ref('')
const savingProfile = ref(false)

const passwordForm = ref({ oldPassword: '', newPassword: '', confirm: '' })
const passwordErrors = ref({})
const passwordNotice = ref('')
const savingPassword = ref(false)

const verifyNotice = ref(
  route.query.verify === 'sent'
    ? '注册成功，验证邮件已发送至你的邮箱，请查收（24 小时内有效）。'
    : '',
)
const verifyError = ref('')
const devVerifyUrl = ref('')
const sendingVerify = ref(false)
const verifyCooldown = ref(0)
let verifyTimer = null

// 绑定 / 更换手机号
const phoneForm = ref({ phone: '', code: '' })
const phoneErrors = ref({})
const phoneNotice = ref(route.query.phone === 'verified' ? '手机号已验证，以后可以用手机号和密码登录。' : '')
const devPhoneCode = ref('')
const sendingPhoneCode = ref(false)
const bindingPhone = ref(false)
const phoneCooldown = ref(0)
let phoneTimer = null

const logouting = ref(false)

function clearVerifyTimer() {
  if (verifyTimer) {
    clearInterval(verifyTimer)
    verifyTimer = null
  }
}

function clearPhoneTimer() {
  if (phoneTimer) {
    clearInterval(phoneTimer)
    phoneTimer = null
  }
}

function startVerifyCooldown() {
  clearVerifyTimer()
  verifyCooldown.value = 60
  verifyTimer = setInterval(() => {
    verifyCooldown.value -= 1
    if (verifyCooldown.value <= 0) {
      verifyCooldown.value = 0
      clearVerifyTimer()
    }
  }, 1000)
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
  clearVerifyTimer()
  clearPhoneTimer()
})

async function sendBindCode() {
  if (sendingPhoneCode.value || phoneCooldown.value > 0) return
  phoneNotice.value = ''
  phoneErrors.value = {}
  devPhoneCode.value = ''
  const phone = phoneForm.value.phone.replace(/[\s-]/g, '')
  if (!PHONE_RE.test(phone)) {
    phoneErrors.value = { phone: '请输入正确的 11 位手机号' }
    return
  }
  sendingPhoneCode.value = true
  try {
    const data = await sendPhoneCode(phone, 'bind')
    phoneNotice.value = `验证码已发送至 ${phone}，5 分钟内有效。`
    const raw = data && typeof data.devCode === 'string' ? data.devCode : ''
    devPhoneCode.value = /^\d{6}$/.test(raw) ? raw : ''
    startPhoneCooldown()
  } catch (e) {
    phoneErrors.value = (e && e.errors) || { _: (e && e.message) || '验证码发送失败，请稍后重试' }
  } finally {
    sendingPhoneCode.value = false
  }
}

async function savePhone() {
  if (bindingPhone.value) return
  phoneNotice.value = ''
  phoneErrors.value = {}
  const phone = phoneForm.value.phone.replace(/[\s-]/g, '')
  const code = phoneForm.value.code.trim()
  const next = {}
  if (!PHONE_RE.test(phone)) next.phone = '请输入正确的 11 位手机号'
  if (!CODE_RE.test(code)) next.code = '请输入 6 位数字验证码'
  if (Object.keys(next).length) {
    phoneErrors.value = next
    return
  }
  bindingPhone.value = true
  try {
    await bindPhone(phone, code)
    phoneForm.value.code = ''
    devPhoneCode.value = ''
    phoneNotice.value = `手机号 ${phone} 已绑定并验证，以后可以用手机号和密码登录。`
  } catch (e) {
    phoneErrors.value = (e && e.errors) || { _: (e && e.message) || '绑定失败，请稍后重试' }
  } finally {
    bindingPhone.value = false
  }
}

async function sendVerify() {
  if (sendingVerify.value || verifyCooldown.value > 0) return
  verifyNotice.value = ''
  verifyError.value = ''
  devVerifyUrl.value = ''
  sendingVerify.value = true
  try {
    const data = await sendVerifyEmail()
    if (data && data.alreadyVerified) {
      await refreshMe()
      verifyNotice.value = '该邮箱已完成验证，无需重复发送。'
    } else {
      const email = (data && data.email) || (user.value && user.value.email) || '你的邮箱'
      verifyNotice.value = `验证邮件已发送至 ${email}，请查收（24 小时内有效）。`
      const raw = data && typeof data.devUrl === 'string' ? data.devUrl : ''
      devVerifyUrl.value = /^https?:\/\//.test(raw) ? raw : ''
      startVerifyCooldown()
    }
  } catch (e) {
    verifyError.value = (e && e.message) || '发送失败，请稍后重试'
  } finally {
    sendingVerify.value = false
  }
}

function fillProfile(u) {
  profileForm.value = {
    nickname: u ? u.nickname : '',
    email: u ? u.email : '',
    grade: u && u.grade ? String(u.grade) : '',
  }
}

watch(
  user,
  (u) => {
    fillProfile(u)
    phoneForm.value.phone = u && u.phone ? u.phone : ''
    if (!u) router.replace('/login')
  },
  { immediate: true },
)

const displayName = computed(() => {
  const u = user.value
  if (!u) return ''
  return u.nickname || u.username
})

const gradeText = computed(() => {
  const u = user.value
  return u && u.grade ? `${u.grade} 年级` : '未设置'
})

async function saveProfile() {
  if (savingProfile.value) return
  profileNotice.value = ''
  profileErrors.value = {}
  const prevEmail = user.value ? user.value.email : ''
  savingProfile.value = true
  try {
    const data = await updateProfile({
      nickname: profileForm.value.nickname.trim(),
      email: profileForm.value.email.trim(),
      grade: profileForm.value.grade === '' ? null : Number(profileForm.value.grade),
    })
    const newEmail = data && data.user ? data.user.email : ''
    const emailChanged = newEmail.toLowerCase() !== prevEmail.toLowerCase()
    if (emailChanged) {
      verifyNotice.value = ''
      verifyError.value = ''
      devVerifyUrl.value = ''
      if (!newEmail) {
        profileNotice.value = '资料已保存，已清除邮箱。'
      } else if (data && data.emailSent) {
        profileNotice.value = `资料已保存，验证邮件已发送至 ${newEmail}，请查收；验证前邮箱状态为「未验证」。`
        startVerifyCooldown()
      } else {
        profileNotice.value = '资料已保存，但验证邮件发送失败，可在「账号信息」中重新发送验证邮件。'
      }
    } else {
      profileNotice.value = '资料已保存'
    }
    fillProfile(user.value)
  } catch (e) {
    profileErrors.value = (e && e.errors) || { _: (e && e.message) || '保存失败，请稍后重试' }
  } finally {
    savingProfile.value = false
  }
}

async function savePassword() {
  if (savingPassword.value) return
  passwordNotice.value = ''
  passwordErrors.value = {}
  const { oldPassword, newPassword, confirm } = passwordForm.value
  if (!oldPassword || !newPassword) {
    passwordErrors.value = { newPassword: '请填写当前密码与新密码' }
    return
  }
  if (newPassword.length < 8) {
    passwordErrors.value = { newPassword: '新密码至少 8 位，不要使用常见密码或纯数字' }
    return
  }
  if (newPassword !== confirm) {
    passwordErrors.value = { confirm: '两次输入的新密码不一致' }
    return
  }
  savingPassword.value = true
  try {
    await changePassword(oldPassword, newPassword)
    passwordForm.value = { oldPassword: '', newPassword: '', confirm: '' }
    passwordNotice.value = '密码已更新，当前登录保持有效，其他设备需重新登录'
  } catch (e) {
    passwordErrors.value = (e && e.errors) || { _: (e && e.message) || '修改失败，请稍后重试' }
  } finally {
    savingPassword.value = false
  }
}

async function doSync() {
  if (syncState.status === 'syncing') return
  await syncAll()
}

async function doLogout() {
  if (logouting.value) return
  logouting.value = true
  try {
    await logout()
  } catch (e) {
    // 退出接口异常时也回到未登录态（本地登录态已清理）
  } finally {
    logouting.value = false
    router.push('/')
  }
}

function formatTime(ts) {
  const d = new Date(Number(ts) || Date.now())
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const syncText = computed(() => {
  switch (syncState.status) {
    case 'syncing':
      return '同步中…'
    case 'synced':
      return syncState.lastSyncedAt ? `已同步 · ${formatTime(syncState.lastSyncedAt)}` : '已同步'
    case 'error':
      return `同步失败：${syncState.error || '请稍后重试'}`
    default:
      return '尚未同步'
  }
})
</script>

<template>
  <section class="page-head">
    <div class="wrap">
      <span class="eyebrow">Account</span>
      <h1>我的账号</h1>
      <p class="lead">
        管理账号资料与密码；错题本和打印记录会在登录后自动同步到账号，换设备登录同一账号即可继续使用。
      </p>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div v-if="user" class="account-grid">
        <div class="account-card">
          <h2>账号信息</h2>
          <dl class="account-meta">
            <dt>用户名</dt>
            <dd>{{ user.username }}</dd>
            <dt>昵称</dt>
            <dd>{{ user.nickname || '未设置' }}</dd>
            <dt>年级</dt>
            <dd>{{ gradeText }}</dd>
            <dt>邮箱</dt>
            <dd>
              <template v-if="user.email">
                <span>{{ user.email }}</span>
                <span
                  class="email-badge"
                  :class="user.emailVerified ? 'email-badge--ok' : 'email-badge--warn'"
                >{{ user.emailVerified ? '已验证' : '未验证' }}</span>
              </template>
              <template v-else>未填写</template>
            </dd>
            <dt>手机号</dt>
            <dd>
              <template v-if="user.phone">
                <span>{{ user.phone }}</span>
                <span
                  class="email-badge"
                  :class="user.phoneVerified ? 'email-badge--ok' : 'email-badge--warn'"
                >{{ user.phoneVerified ? '已验证' : '未验证' }}</span>
              </template>
              <template v-else>未绑定</template>
            </dd>
            <dt>注册日期</dt>
            <dd>{{ user.dateJoined || '—' }}</dd>
          </dl>
          <div
            v-if="user.email && (!user.emailVerified || verifyNotice || verifyError || devVerifyUrl)"
            class="email-verify"
          >
            <template v-if="!user.emailVerified">
              <p class="small muted">
                邮箱验证后可用于找回密码；验证邮件 24 小时内有效。没收到可检查垃圾邮件或重新发送。
              </p>
              <button
                type="button"
                class="btn btn--quiet"
                :disabled="sendingVerify || verifyCooldown > 0"
                @click="sendVerify"
              >
                {{ sendingVerify ? '发送中…' : verifyCooldown > 0 ? `重新发送（${verifyCooldown}s）` : '发送验证邮件' }}
              </button>
            </template>
            <p v-if="verifyNotice" class="notice notice--ok" role="status">{{ verifyNotice }}</p>
            <p v-if="verifyError" class="form-error" role="alert">{{ verifyError }}</p>
            <p v-if="devVerifyUrl" class="dev-hint">
              开发模式：<a :href="devVerifyUrl" target="_blank" rel="noopener">直接打开邮箱验证链接</a>
              （同一封邮件也已打印到后端控制台）
            </p>
          </div>
          <div class="account-actions">
            <button type="button" class="btn btn--quiet" :disabled="logouting" @click="doLogout">
              {{ logouting ? '退出中…' : '退出登录' }}
            </button>
            <span class="small muted">退出后本机不再显示账号数据，重新登录即可恢复。</span>
          </div>
        </div>

        <div class="account-card">
          <h2>云同步</h2>
          <div class="sync-stats">
            <div>
              <strong>{{ wrongCount }}</strong>
              <span class="small muted"> 道错题</span>
            </div>
            <div>
              <strong>{{ recordCount }}</strong>
              <span class="small muted"> 条打印记录</span>
            </div>
          </div>
          <p class="small muted">同步状态：{{ syncText }}</p>
          <p class="small muted" style="margin-top: 8px">
            错题本与打印记录按账号保存在服务器；在一台设备上增删后会自动同步，登录另一台设备后自动拉取合并。
          </p>
          <div class="account-actions">
            <button
              type="button"
              class="btn btn--solid"
              :disabled="syncState.status === 'syncing'"
              @click="doSync"
            >
              {{ syncState.status === 'syncing' ? '同步中…' : '立即同步' }}
            </button>
            <RouterLink to="/math" class="btn btn--quiet">去做题</RouterLink>
          </div>
        </div>

        <div class="account-card">
          <h2>资料设置</h2>
          <form @submit.prevent="saveProfile" novalidate>
            <label class="field">
              <span class="field__label">昵称</span>
              <input v-model="profileForm.nickname" class="input" type="text" maxlength="30" placeholder="显示在页面顶部，可不填" />
              <span v-if="profileErrors.nickname" class="form-error">{{ profileErrors.nickname }}</span>
            </label>
            <label class="field">
              <span class="field__label">邮箱</span>
              <input v-model="profileForm.email" class="input" type="email" maxlength="254" placeholder="用于邮箱验证与找回密码" />
              <span class="field__hint">修改邮箱后需重新验证，系统会自动向新邮箱发送验证邮件；已绑定手机号时邮箱可以留空。</span>
              <span v-if="profileErrors.email" class="form-error">{{ profileErrors.email }}</span>
            </label>
            <label class="field">
              <span class="field__label">年级</span>
              <select v-model="profileForm.grade" class="select">
                <option value="">暂不选择</option>
                <option v-for="g in 6" :key="g" :value="String(g)">{{ g }} 年级</option>
              </select>
              <span v-if="profileErrors.grade" class="form-error">{{ profileErrors.grade }}</span>
            </label>
            <p v-if="profileErrors._" class="form-error" role="alert">{{ profileErrors._ }}</p>
            <p v-if="profileNotice" class="notice notice--ok" style="margin-top: 14px">{{ profileNotice }}</p>
            <div class="btn-row" style="margin-top: 18px">
              <button type="submit" class="btn btn--solid" :disabled="savingProfile">
                {{ savingProfile ? '保存中…' : '保存资料' }}
              </button>
            </div>
          </form>
        </div>

        <div class="account-card">
          <h2>修改密码</h2>
          <form @submit.prevent="savePassword" novalidate>
            <label class="field">
              <span class="field__label">当前密码</span>
              <input
                v-model="passwordForm.oldPassword"
                class="input"
                type="password"
                autocomplete="current-password"
                maxlength="128"
              />
              <span v-if="passwordErrors.old_password" class="form-error">{{ passwordErrors.old_password }}</span>
            </label>
            <label class="field">
              <span class="field__label">新密码</span>
              <input
                v-model="passwordForm.newPassword"
                class="input"
                type="password"
                autocomplete="new-password"
                maxlength="128"
                placeholder="至少 8 位，避免常见密码或纯数字"
              />
              <span v-if="passwordErrors.new_password" class="form-error">{{ passwordErrors.new_password }}</span>
              <span v-else-if="passwordErrors.newPassword" class="form-error">{{ passwordErrors.newPassword }}</span>
            </label>
            <label class="field">
              <span class="field__label">确认新密码</span>
              <input
                v-model="passwordForm.confirm"
                class="input"
                type="password"
                autocomplete="new-password"
                maxlength="128"
              />
              <span v-if="passwordErrors.confirm" class="form-error">{{ passwordErrors.confirm }}</span>
            </label>
            <p v-if="passwordErrors._" class="form-error" role="alert">{{ passwordErrors._ }}</p>
            <p v-if="passwordNotice" class="notice notice--ok" style="margin-top: 14px">{{ passwordNotice }}</p>
            <div class="btn-row" style="margin-top: 18px">
              <button type="submit" class="btn btn--solid" :disabled="savingPassword">
                {{ savingPassword ? '提交中…' : '更新密码' }}
              </button>
            </div>
          </form>
        </div>

        <div class="account-card">
          <h2>绑定手机号</h2>
          <p class="small muted" style="margin-bottom: 14px">
            绑定并验证手机号后，可以用手机号 + 密码登录，忘记密码时也可以通过短信验证码重置。
          </p>
          <form @submit.prevent="savePhone" novalidate>
            <label class="field">
              <span class="field__label">手机号</span>
              <input
                v-model="phoneForm.phone"
                class="input"
                type="tel"
                inputmode="numeric"
                autocomplete="tel"
                maxlength="11"
                :placeholder="user.phone ? '输入新手机号可更换绑定' : '请输入 11 位手机号'"
                @input="phoneForm.phone = phoneForm.phone.replace(/\D/g, '')"
              />
              <span v-if="phoneErrors.phone" class="form-error">{{ phoneErrors.phone }}</span>
            </label>
            <div class="field">
              <span class="field__label">短信验证码</span>
              <div class="code-row">
                <input
                  v-model="phoneForm.code"
                  class="input"
                  type="text"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  maxlength="6"
                  placeholder="6 位验证码"
                  @input="phoneForm.code = phoneForm.code.replace(/\D/g, '')"
                />
                <button
                  type="button"
                  class="btn btn--quiet"
                  :disabled="sendingPhoneCode || phoneCooldown > 0"
                  @click="sendBindCode"
                >
                  {{ sendingPhoneCode ? '发送中…' : phoneCooldown > 0 ? `重新发送（${phoneCooldown}s）` : '获取验证码' }}
                </button>
              </div>
              <span v-if="phoneErrors.code" class="form-error">{{ phoneErrors.code }}</span>
            </div>
            <p v-if="phoneErrors._" class="form-error" role="alert">{{ phoneErrors._ }}</p>
            <p v-if="phoneNotice" class="notice notice--ok" style="margin-top: 14px" role="status">{{ phoneNotice }}</p>
            <p v-if="devPhoneCode" class="dev-hint" style="margin-top: 8px">
              开发模式验证码：{{ devPhoneCode }}（也已打印到后端控制台）
            </p>
            <div class="btn-row" style="margin-top: 18px">
              <button type="submit" class="btn btn--solid" :disabled="bindingPhone">
                {{ bindingPhone ? '绑定中…' : user.phone ? '更换绑定' : '绑定手机号' }}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div v-else class="empty">
        正在确认登录状态… <RouterLink to="/login">去登录</RouterLink>
      </div>
    </div>
  </section>
</template>
