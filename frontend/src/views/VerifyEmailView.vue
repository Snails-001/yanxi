<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useAuth } from '../composables/useAuth.js'

const route = useRoute()
const { user, verifyEmail } = useAuth()

const status = ref('working') // working | ok | error
const message = ref('')
const verifiedEmail = ref('')

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token.trim() : ''))

onMounted(async () => {
  if (!token.value) {
    status.value = 'error'
    message.value = '验证链接不完整，请登录后在「我的账号」重新发送验证邮件。'
    return
  }
  try {
    const data = await verifyEmail(token.value)
    verifiedEmail.value = (data && data.email) || ''
    status.value = 'ok'
  } catch (e) {
    status.value = 'error'
    message.value = (e && e.message) || '验证失败，请稍后重试'
  }
})
</script>

<template>
  <section class="page-head">
    <div class="wrap">
      <span class="eyebrow">Account</span>
      <h1>验证邮箱</h1>
      <p class="lead">验证注册邮箱后，账号可用于找回密码；验证链接 24 小时内有效且只能使用一次。</p>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="auth-card auth-status">
        <template v-if="status === 'working'">
          <h2 class="auth-title">正在验证…</h2>
          <p class="small muted">请稍候，正在核验验证链接。</p>
        </template>

        <template v-else-if="status === 'ok'">
          <h2 class="auth-title">邮箱验证成功</h2>
          <p class="notice notice--ok" role="status">
            {{ verifiedEmail || '你的邮箱' }} 已验证，可用于找回密码。
          </p>
          <div class="btn-row">
            <RouterLink v-if="user" to="/account" class="btn btn--solid">返回我的账号</RouterLink>
            <RouterLink v-else to="/login" class="btn btn--solid">去登录</RouterLink>
            <RouterLink to="/" class="btn btn--quiet">返回首页</RouterLink>
          </div>
        </template>

        <template v-else>
          <h2 class="auth-title">验证未完成</h2>
          <p class="form-error" role="alert">{{ message }}</p>
          <div class="btn-row">
            <RouterLink v-if="user" to="/account" class="btn btn--solid">去「我的账号」重新发送</RouterLink>
            <RouterLink v-else to="/login" class="btn btn--solid">去登录</RouterLink>
            <RouterLink to="/" class="btn btn--quiet">返回首页</RouterLink>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>
