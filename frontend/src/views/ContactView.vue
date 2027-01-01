<script setup>
import { computed, ref } from 'vue'
import { contact, faqs } from '../data/site.js'
import { apiFetch } from '../composables/useAuth.js'

const STORAGE_KEY = 'practice-bank:messages:v1'
const SUBMIT_URL = '/api/contact/messages/'
const MAX_MESSAGES = 30
const LIMITS = { name: 40, email: 120, content: 2000 }
const VALID_IDENTITIES = new Set(contact.identities.map((i) => i.value))
const VALID_TOPICS = new Set(contact.topics.map((t) => t.value))

function cleanMessage(m) {
  if (!m || typeof m !== 'object') return null
  if (typeof m.name !== 'string' || typeof m.email !== 'string' || typeof m.content !== 'string') return null
  return {
    id: Number(m.id) || Date.now(),
    name: m.name.slice(0, LIMITS.name),
    identity: VALID_IDENTITIES.has(m.identity) ? m.identity : contact.identities[0].value,
    email: m.email.slice(0, LIMITS.email),
    topic: VALID_TOPICS.has(m.topic) ? m.topic : contact.topics[0].value,
    content: m.content.slice(0, LIMITS.content),
    createdAt: typeof m.createdAt === 'string' ? m.createdAt.slice(0, 40) : '',
  }
}

function loadMessages() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed)
      ? parsed.slice(0, MAX_MESSAGES).map(cleanMessage).filter(Boolean)
      : []
  } catch (e) {
    return []
  }
}

const messages = ref(loadMessages())
const submitted = ref(false)
const submitting = ref(false)
const submitError = ref('')
const saveError = ref('')
const errors = ref({})

const form = ref({
  name: '',
  identity: 'parent',
  email: '',
  topic: 'content',
  content: '',
})

function saveMessages(list) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
    saveError.value = ''
    return true
  } catch (e) {
    saveError.value = '浏览器本地存储空间不足或不可用，本机留言记录未保存；请先删除部分旧留言再试。'
    return false
  }
}

function validate() {
  const next = {}
  const name = form.value.name.trim()
  const email = form.value.email.trim()
  const content = form.value.content.trim()
  if (!name) next.name = '请填写称呼'
  else if (name.length > LIMITS.name) next.name = `称呼不超过 ${LIMITS.name} 个字`
  if (!email) {
    next.email = '请填写邮箱'
  } else if (email.length > LIMITS.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    next.email = '邮箱格式不正确或过长'
  }
  if (!content) next.content = '请填写留言内容'
  else if (content.length < 10) next.content = '留言内容至少 10 个字，便于定位问题'
  else if (content.length > LIMITS.content) next.content = `留言内容不超过 ${LIMITS.content} 个字`
  errors.value = next
  return Object.keys(next).length === 0
}

async function submit() {
  submitted.value = false
  submitError.value = ''
  if (submitting.value) return
  if (!validate()) return
  const payload = {
    name: form.value.name.trim(),
    identity: VALID_IDENTITIES.has(form.value.identity)
      ? form.value.identity
      : contact.identities[0].value,
    email: form.value.email.trim(),
    topic: VALID_TOPICS.has(form.value.topic) ? form.value.topic : contact.topics[0].value,
    content: form.value.content.trim(),
  }
  submitting.value = true
  try {
    const data = await apiFetch(SUBMIT_URL, { method: 'POST', body: payload })
    const saved = data && data.message ? data.message : null
    const record = {
      id: saved ? Number(saved.id) || Date.now() : Date.now(),
      name: saved && typeof saved.name === 'string' ? saved.name : payload.name,
      identity: VALID_IDENTITIES.has(saved && saved.identity) ? saved.identity : payload.identity,
      email: saved && typeof saved.email === 'string' ? saved.email : payload.email,
      topic: VALID_TOPICS.has(saved && saved.topic) ? saved.topic : payload.topic,
      content: saved && typeof saved.content === 'string' ? saved.content : payload.content,
      createdAt:
        saved && typeof saved.createdAt === 'string' && saved.createdAt
          ? saved.createdAt
          : new Date().toLocaleString('zh-CN', { hour12: false }),
    }
    // 留言已真实写入服务器；本机列表只作「我的留言」备份展示，写本机失败不影响本次提交
    const next = [record, ...messages.value].slice(0, MAX_MESSAGES)
    if (saveMessages(next)) messages.value = next
    form.value.content = ''
    submitted.value = true
  } catch (err) {
    if (err && err.errors && typeof err.errors === 'object') {
      errors.value = { ...err.errors }
    }
    submitError.value = (err && err.message) || '留言提交失败，请稍后再试'
  } finally {
    submitting.value = false
  }
}

function removeMessage(id) {
  const next = messages.value.filter((m) => m.id !== id)
  if (!saveMessages(next)) {
    messages.value = loadMessages()
    return
  }
  messages.value = next
}

function topicLabel(value) {
  const found = contact.topics.find((t) => t.value === value)
  return found ? found.label : value
}

function identityLabel(value) {
  const found = contact.identities.find((t) => t.value === value)
  return found ? found.label : value
}

const hasMessages = computed(() => messages.value.length > 0)
</script>

<template>
  <div>
    <section class="page-head">
      <div class="wrap">
        <span class="eyebrow">Contact</span>
        <h1>联系</h1>
        <p class="lead">
          题库内容纠错、模板需求、合作咨询或网站问题，都可以通过下面的方式联系。内容纠错会优先处理。
        </p>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>联系方式</h2>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>项目</th>
                <th>内容</th>
                <th>说明</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in contact.channels" :key="item.label">
                <th>{{ item.label }}</th>
                <td>{{ item.value }}</td>
                <td class="muted">{{ item.note }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="small muted" style="margin-top: 14px">
          标注「待补充」的项目尚未填写正式信息，如需寄送材料请先邮件确认。
        </p>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="grid grid-2">
          <div>
            <div class="section-head">
              <h2>在线留言</h2>
            </div>

            <div v-if="submitted" class="notice notice--ok" style="margin-bottom: 20px">
              留言已提交成功，我们会通过邮箱尽快回复；右侧「我的留言」仅在本机保留一份记录，可随时删除。
            </div>
            <div v-if="submitError" class="notice" role="alert" style="margin-bottom: 20px">{{ submitError }}</div>
            <div v-if="saveError" class="notice" style="margin-bottom: 20px">{{ saveError }}</div>

            <form @submit.prevent="submit">
              <label class="field">
                <span class="field__label">称呼</span>
                <input v-model="form.name" class="input" type="text" placeholder="例如：李老师" />
                <span v-if="errors.name" class="form-error">{{ errors.name }}</span>
              </label>

              <label class="field">
                <span class="field__label">身份</span>
                <select v-model="form.identity" class="select">
                  <option v-for="item in contact.identities" :key="item.value" :value="item.value">
                    {{ item.label }}
                  </option>
                </select>
              </label>

              <label class="field">
                <span class="field__label">邮箱</span>
                <input v-model="form.email" class="input" type="email" placeholder="用于回复，请填写常用邮箱" />
                <span v-if="errors.email" class="form-error">{{ errors.email }}</span>
              </label>

              <label class="field">
                <span class="field__label">主题</span>
                <select v-model="form.topic" class="select">
                  <option v-for="item in contact.topics" :key="item.value" :value="item.value">
                    {{ item.label }}
                  </option>
                </select>
              </label>

              <label class="field">
                <span class="field__label">留言内容</span>
                <textarea
                  v-model="form.content"
                  class="textarea"
                  placeholder="请说明年级、学科与具体题目或页面位置，便于快速定位。"
                ></textarea>
                <span class="field__hint">10～{{ LIMITS.content }} 个字。</span>
                <span v-if="errors.content" class="form-error">{{ errors.content }}</span>
              </label>

              <div class="btn-row" style="margin-top: 22px">
                <button type="submit" class="btn btn--solid" :disabled="submitting">
                  {{ submitting ? '提交中…' : '提交留言' }}
                </button>
              </div>
            </form>
          </div>

          <div>
            <div class="section-head">
              <h2>我的留言</h2>
              <span class="more muted small">仅在本机保留记录，最多 {{ MAX_MESSAGES }} 条</span>
            </div>

            <div v-if="!hasMessages" class="empty">
              还没有留言记录。提交后会在此处显示，可随时删除。
            </div>

            <div v-else class="stack">
              <article v-for="m in messages" :key="m.id" class="card">
                <div class="card__meta">
                  {{ m.createdAt }} · {{ identityLabel(m.identity) }} · {{ topicLabel(m.topic) }}
                </div>
                <p class="card__body">{{ m.content }}</p>
                <p class="small muted" style="margin-top: 10px">
                  {{ m.name }} · {{ m.email }}
                </p>
                <div class="btn-row" style="margin-top: 12px">
                  <button type="button" class="btn btn--quiet" @click="removeMessage(m.id)">删除</button>
                </div>
              </article>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>常见问题</h2>
        </div>
        <div>
          <details v-for="item in faqs" :key="item.q" class="fold">
            <summary>{{ item.q }}</summary>
            <div class="fold__body">
              <p>{{ item.a }}</p>
            </div>
          </details>
        </div>
      </div>
    </section>
  </div>
</template>
