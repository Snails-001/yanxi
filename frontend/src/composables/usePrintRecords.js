import { ref, computed, shallowRef, onMounted, onBeforeUnmount } from 'vue'
import { scopedKey } from './session.js'

// 历史记录（内部沿用 print-records 键与接口名）：本地存储打底；登录账号后由 useCloudSync 与后端数据库双向同步。
// 打印时（以及点击「历史记录」面板的手动保存）把当前这套的题目与答案存档，
// 使重新生成（换一套）后仍能找回旧套的花心/花瓣算式、练习答案或试卷答案。
// 存储键按当前账号分桶（游客用基础键，登录后用 `<base>:u<id>`），避免同一设备多账号串数据。
const STORAGE_KEY = 'practice-bank:print-records:v1'
const MAX_RECORDS = 80
const MAX_BYTES = 2_500_000

export const RECORD_SUBJECTS = [
  { value: 'all', label: '全部' },
  { value: 'math', label: '数学' },
  { value: 'chinese', label: '语文' },
  { value: 'english', label: '英语' },
  { value: 'templates', label: '模板库' },
]

function subjectName(key) {
  const found = RECORD_SUBJECTS.find((s) => s.value === key)
  return found ? found.label : '其他'
}

// 允许的站内恢复路径；模板详情额外校验 id，禁止任意外部协议或未知路径跳转
const ALLOWED_PATHS = new Set([
  '/', '/math', '/chinese', '/english',
  '/math/paper', '/chinese/paper', '/english/paper',
  '/math/arith', '/chinese/hanzi', '/templates', '/contact',
])
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

export function sanitizeRoute(route) {
  if (!route || typeof route !== 'object') return null
  const path = typeof route.path === 'string' ? route.path : ''
  if (!ALLOWED_PATHS.has(path) && !/^\/templates\/[a-z0-9-]{1,40}$/.test(path)) return null
  const raw = route.query && typeof route.query === 'object' && !Array.isArray(route.query)
    ? route.query
    : {}
  const query = {}
  let count = 0
  for (const [k, v] of Object.entries(raw)) {
    if (count >= 40) break
    if (FORBIDDEN_KEYS.has(k) || !/^[a-zA-Z][a-zA-Z0-9_-]{0,24}$/.test(k)) continue
    if (v === null || v === undefined) continue
    const str = Array.isArray(v) ? v.slice(0, 10).map((x) => String(x).slice(0, 100)) : String(v)
    if (typeof str === 'string' ? str.length > 200 : false) continue
    query[k] = str
    count += 1
  }
  return { path, query }
}

// 自定义内容快照仅保留纯 JSON 基本类型，并限制深度、节点数与字符串长度；
// 键允许中文/带声调拼音等正常字符，但拒绝原型污染键与标签/属性注入字符
function sanitizeJson(value, depth = 0, budget = { nodes: 0, chars: 0 }) {
  if (depth > 4 || value === null || value === undefined) return null
  if (++budget.nodes > 2000) return null
  if (typeof value === 'string') {
    budget.chars += value.length
    return budget.chars > 200000 ? null : value.slice(0, 5000)
  }
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (Array.isArray(value)) {
    return value.slice(0, 1000).map((x) => sanitizeJson(x, depth + 1, budget)).filter((x) => x !== null)
  }
  if (typeof value === 'object') {
    const out = {}
    for (const [k, v] of Object.entries(value).slice(0, 1000)) {
      if (FORBIDDEN_KEYS.has(k) || !/^[\p{L}\p{N} #_.-]{1,80}$/u.test(k)) continue
      const clean = sanitizeJson(v, depth + 1, budget)
      if (clean !== null) out[k] = clean
    }
    return out
  }
  return null
}

const cleanText = (s, max = 300) => (typeof s === 'string' ? s.slice(0, max) : '')

function sanitizeRecord(r) {
  if (!r || typeof r !== 'object' || !r.id) return null
  const groups = Array.isArray(r.answerGroups)
    ? r.answerGroups.slice(0, 200).map((g) => ({
        label: cleanText(g && g.label, 120),
        items: Array.isArray(g && g.items)
          ? g.items.slice(0, 200).map((it) => cleanText(it, 400))
          : [],
      }))
    : []
  const route = sanitizeRoute(r.route)
  if (!route) return null
  return {
    id: cleanText(r.id, 80),
    createdAt: Number(r.createdAt) || Date.now(),
    subjectKey: cleanText(r.subjectKey, 24),
    subjectLabel: cleanText(r.subjectLabel, 24),
    source: cleanText(r.source, 32),
    title: cleanText(r.title, 200),
    summary: cleanText(r.summary, 500),
    route,
    printScope: cleanText(r.printScope, 120),
    answerGroups: groups,
    customData: sanitizeJson(r.customData),
    fingerprint: cleanText(r.fingerprint, 10000),
  }
}

function loadFromKey(key) {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.slice(0, MAX_RECORDS).map(sanitizeRecord).filter(Boolean)
  } catch (e) {
    return []
  }
}

function load() {
  return loadFromKey(scopedKey(STORAGE_KEY))
}

// 游客（未登录）桶的数据：登录时并入账号桶，避免未登录时保存的打印记录丢失
export function guestPrintRecords() {
  return loadFromKey(STORAGE_KEY)
}

// 按单条序列化字节数累加裁剪，避免循环内反复 JSON.stringify 整个列表造成 O(N²)
function trim(list) {
  const out = []
  let bytes = 2
  const limit = Math.min(list.length, MAX_RECORDS)
  for (let i = 0; i < limit; i += 1) {
    const item = list[i]
    let itemBytes = 0
    try {
      itemBytes = JSON.stringify(item).length + (out.length ? 1 : 0)
    } catch (e) {
      itemBytes = 0
    }
    if (out.length && bytes + itemBytes > MAX_BYTES) break
    out.push(item)
    bytes += itemBytes
  }
  return out.length ? out : list.slice(0, 1)
}

function save(list) {
  try {
    window.localStorage.setItem(scopedKey(STORAGE_KEY), JSON.stringify(list))
  } catch (e) {
    // 本地存储不可用时静默降级为仅当前会话有效
  }
}

function fingerprint(entry) {
  const q = entry.route && entry.route.query ? entry.route.query : {}
  const groups = (entry.answerGroups || []).map(
    (g) => `${g.label || ''}:${Array.isArray(g.items) ? g.items.join(',') : ''}`
  )
  return `${entry.source || ''}|${entry.subjectKey || ''}|${JSON.stringify(q)}|${groups.join(';')}`
}

function noteSaved(text) {
  savedNotice.value = text
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => {
    savedNotice.value = ''
    noticeTimer = null
  }, 2400)
}

const records = ref(load())
const open = ref(false)
const printingId = ref('')
const pendingRestore = ref(null)
const savedNotice = ref('')
let noticeTimer = null
const subjectFilter = ref('all')
// 当前页注册的手动存档函数：由「打印记录」面板里的「保存当前页为记录」调用
const currentSaver = shallowRef(null)

export function registerCurrentSaver(fn) {
  currentSaver.value = fn
  return () => {
    if (currentSaver.value === fn) currentSaver.value = null
  }
}

// 页面在 setup 中调用一次，让「打印记录」面板能手动保存当前页的题目与答案
export function useCurrentPageSaver(fn) {
  let off = null
  onMounted(() => { off = registerCurrentSaver(fn) })
  onBeforeUnmount(() => { if (off) off() })
}

export function usePrintRecords() {
  const count = computed(() => records.value.length)
  const visibleRecords = computed(() =>
    subjectFilter.value === 'all'
      ? records.value
      : records.value.filter((r) => r.subjectKey === subjectFilter.value)
  )

  // 切换登录账号（存储桶变化）后重新读取当前桶的本地数据
  function reload() {
    records.value = load()
  }

  // 与云端记录合并：按 fingerprint 去重（同一套保留 createdAt 较新的一条），排序裁剪后写回本地
  function mergeRecords(remoteList) {
    const byFp = new Map()
    const incoming = [...records.value, ...(Array.isArray(remoteList) ? remoteList : [])]
    for (const item of incoming) {
      const clean = sanitizeRecord(item)
      if (!clean || !clean.title) continue
      const fp = clean.fingerprint || fingerprint(clean)
      clean.fingerprint = fp
      const prev = byFp.get(fp)
      if (!prev || clean.createdAt > prev.createdAt) byFp.set(fp, clean)
    }
    const merged = trim([...byFp.values()].sort((a, b) => b.createdAt - a.createdAt))
    records.value = merged
    save(merged)
    return merged
  }

  // 同一套题目重复保存不新增记录；换一套（seed / 套号 / 内容变化）必然生成新记录
  function addRecord(entry) {
    if (!entry || !entry.title) return null
    const safe = sanitizeRecord({
      id: `pr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: Date.now(),
      subjectKey: entry.subjectKey || 'math',
      subjectLabel: subjectName(entry.subjectKey),
      source: entry.source || '',
      title: entry.title,
      summary: entry.summary || '',
      route: entry.route || null,
      printScope: entry.printScope || '',
      answerGroups: entry.answerGroups || [],
      customData: entry.customData || null,
    })
    if (!safe || !safe.title) return null
    const fp = fingerprint(safe)
    safe.fingerprint = fp
    const latest = records.value[0]
    if (latest && latest.fingerprint === fp) {
      latest.createdAt = Date.now()
      save(records.value)
      noteSaved('当前页已在历史记录中')
      return null
    }
    records.value = trim([safe, ...records.value])
    save(records.value)
    noteSaved('已记入历史记录')
    return safe
  }

  function removeRecord(id) {
    records.value = records.value.filter((r) => r.id !== id)
    save(records.value)
  }

  function clearRecords() {
    records.value = []
    save(records.value)
  }

  function openPrintRecords() {
    open.value = true
  }

  function closePrintRecords() {
    open.value = false
    printingId.value = ''
  }

  return {
    records,
    count,
    open,
    openPrintRecords,
    closePrintRecords,
    visibleRecords,
    subjectFilter,
    printingId,
    pendingRestore,
    currentSaver,
    savedNotice,
    addRecord,
    removeRecord,
    clearRecords,
    mergeRecords,
    reload,
  }
}

export function formatRecordTime(ts) {
  const d = new Date(Number(ts) || Date.now())
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
