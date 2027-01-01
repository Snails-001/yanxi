<script setup>
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useAuth } from '../composables/useAuth.js'

const route = useRoute()
const { resetPassword } = useAuth()

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token.trim() : ''))
const form = ref({ password: '', password2: '' })
const errors = ref({})
const formError = ref('')
const submitting = ref(false)
const done = ref(false)
const doneUsername = ref('')
const linkInvalid = ref(false)

const loginLink = computed(() => ({
  path: '/login',
  query: {
    ...(doneUsername.value ? { username: doneUsername.value } : {}),
    reset: '1',
  },
}))

async function submit() {
  if (submitting.value) return
  formError.value = ''
  errors.value = {}
  linkInvalid.value = false
  if (!token.value) {
    linkInvalid.value = true
    formError.value = '重置链接不完整，请重新申请找回密码。'
    return
  }
  const next = {}
  const password = form.value.password
  if (!password) {
    next.password = '请设置新密码'
  } else if (password.length < 8) {
    next.password = '新密码至少 8 位，不要使用常见密码或纯数字'
  } else if (password.length > 128) {
    next.password = '密码不能超过 128 位'
  }
  if (password !== form.value.password2) {
    next.password2 = '两次输入的新密码不一致'
  }
  errors.value = next
  if (Object.keys(next).length > 0) return
  submitting.value = true
  try {
    const data = await resetPassword(token.value, password, form.value.password2)
    doneUsername.value = (data && data.username) || ''
    done.value = true
    form.value = { password: '', password2: '' }
  } catch (e) {
    if (e && e.errors) {
      errors.value = { ...e.errors }
    } else {
      formError.value = (e && e.message) || '重置失败，请稍后重试'
      if (formError.value.includes('链接')) linkInvalid.value = true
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
      <h1>重置密码</h1>
      <p class="lead">为账号设置一个新密码；重置成功后旧密码立即失效，其他设备上的登录也会退出。</p>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="auth-card auth-status">
        <template v-if="done">
          <h2 class="auth-title">密码已重置</h2>
          <p class="notice notice--ok" role="status">
            <template v-if="doneUsername">账号「{{ doneUsername }}」的密码已更新。</template>
            <template v-else>密码已更新。</template>
            请使用新密码登录。
          </p>
          <div class="btn-row">
            <RouterLink :to="loginLink" class="btn btn--solid">去登录</RouterLink>
            <RouterLink to="/" class="btn btn--quiet">返回首页</RouterLink>
          </div>
        </template>

        <template v-else>
          <form @submit.prevent="submit" novalidate>
            <label class="field">
              <span class="field__label">新密码</span>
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
              <span class="field__label">确认新密码</span>
              <input
                v-model="form.password2"
                class="input"
                type="password"
                name="confirm-password"
                autocomplete="new-password"
                maxlength="128"
                placeholder="再输入一次新密码"
              />
              <span v-if="errors.password2" class="form-error">{{ errors.password2 }}</span>
            </label>
            <p v-if="formError" class="form-error" role="alert">{{ formError }}</p>
            <div class="btn-row" style="margin-top: 22px">
              <button type="submit" class="btn btn--solid" :disabled="submitting">
                {{ submitting ? '提交中…' : '重置密码' }}
              </button>
              <RouterLink v-if="linkInvalid || !token" to="/forgot-password" class="btn btn--quiet">
                重新申请找回密码
              </RouterLink>
              <RouterLink v-else to="/login" class="btn btn--quiet">返回登录</RouterLink>
            </div>
          </form>
        </template>
      </div>
    </div>
  </section>
</template>
