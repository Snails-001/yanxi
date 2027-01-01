<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { safeRedirect, useAuth } from '../composables/useAuth.js'

const route = useRoute()
const router = useRouter()
const { login, user } = useAuth()

const form = ref({
  username: typeof route.query.username === 'string' ? route.query.username.slice(0, 20) : '',
  password: '',
})
const error = ref('')
const submitting = ref(false)
const notice = computed(() =>
  route.query.reset === '1' ? '密码已重置，请使用新密码登录。' : '',
)

const forgotLink = computed(() => ({
  path: '/forgot-password',
  query: form.value.username ? { username: form.value.username } : {},
}))

const redirect = computed(() => {
  const raw = route.query.redirect
  return typeof raw === 'string' && raw ? safeRedirect(raw) : ''
})

const registerLink = computed(() => ({
  path: '/register',
  query: redirect.value ? { redirect: redirect.value } : {},
}))

async function submit() {
  if (submitting.value) return
  error.value = ''
  const username = form.value.username.trim()
  const password = form.value.password
  if (!username || !password) {
    error.value = '请填写账号和密码'
    return
  }
  submitting.value = true
  try {
    await login(username, password)
    router.replace(safeRedirect(route.query.redirect))
  } catch (e) {
    error.value = e && e.message ? e.message : '登录失败，请稍后重试'
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  if (user.value) router.replace(safeRedirect(route.query.redirect))
})
</script>

<template>
  <section class="page-head">
    <div class="wrap">
      <span class="eyebrow">Account</span>
      <h1>登录</h1>
      <p class="lead">
        登录后，错题本与打印记录会保存到你的账号，换设备也能继续使用；未登录时数据只保存在本机浏览器。
      </p>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="auth-card">
        <form @submit.prevent="submit" novalidate>
          <label class="field">
            <span class="field__label">账号</span>
            <input
              v-model="form.username"
              class="input"
              type="text"
              name="username"
              autocomplete="username"
              maxlength="60"
              placeholder="用户名 / 邮箱 / 手机号"
            />
          </label>
          <label class="field">
            <span class="field__label">密码</span>
            <input
              v-model="form.password"
              class="input"
              type="password"
              name="password"
              autocomplete="current-password"
              maxlength="128"
              placeholder="请输入密码"
            />
          </label>
          <div class="auth-links">
            <RouterLink :to="forgotLink">忘记密码？</RouterLink>
          </div>
          <p v-if="notice" class="notice notice--ok" role="status" style="margin-top: 14px">{{ notice }}</p>
          <p v-if="error" class="form-error" role="alert">{{ error }}</p>
          <div class="btn-row" style="margin-top: 22px">
            <button type="submit" class="btn btn--solid" :disabled="submitting">
              {{ submitting ? '登录中…' : '登录' }}
            </button>
            <RouterLink :to="registerLink" class="btn btn--quiet">还没有账号？去注册</RouterLink>
          </div>
        </form>
      </div>
      <p class="small muted auth-foot">
        登录仅用于保存你的错题本与打印记录，不会读取本机上的其他内容。
      </p>
    </div>
  </section>
</template>
