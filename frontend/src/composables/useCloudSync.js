import { reactive, watch } from 'vue'
import { apiFetch, useAuth } from './useAuth.js'
import { guestWrongIds, useWrongBook } from './useWrongBook.js'
import { guestPrintRecords, usePrintRecords } from './usePrintRecords.js'

// 登录后把错题本与打印记录同步到后端数据库（按账号隔离）：
// - 登录/注册时：本地（含游客时期）与云端取并集/按指纹去重，再整体回传，云端与本地保持一致
// - 登录后的每次增删改：防抖 600ms 整体回传（PUT 全量替换）
// - 未登录：只读写本机 localStorage（游客桶）
export const syncState = reactive({
  status: 'idle', // idle | syncing | synced | error
  lastSyncedAt: 0,
  error: '',
})

let initialized = false
let silent = false // 同步过程中改本地数据时，不触发回传
let syncingPromise = null
const timers = { wrongbook: null, records: null }

function setError(e) {
  syncState.status = 'error'
  syncState.error = e && e.message ? e.message : '同步失败'
}

async function pullWrongBookInto(wb) {
  const remote = await apiFetch('/api/wrongbook/')
  const remoteIds = Array.isArray(remote.ids) ? remote.ids : []
  for (const id of remoteIds) wb.add(id) // add 内部会校验类型、去重、写回账号桶
}

async function pushWrongBook(ids) {
  await apiFetch('/api/wrongbook/', { method: 'PUT', body: { ids } })
}

async function pullRecordsInto(pr) {
  const remote = await apiFetch('/api/print-records/')
  const remoteRecords = Array.isArray(remote.records) ? remote.records : []
  pr.mergeRecords(remoteRecords) // 与云端按 fingerprint 去重合并、排序裁剪后写回本地
}

async function pushRecords(records) {
  await apiFetch('/api/print-records/', { method: 'PUT', body: { records } })
}

export async function syncAll() {
  const auth = useAuth()
  if (!auth.user.value) return syncState
  if (syncingPromise) return syncingPromise
  syncState.status = 'syncing'
  syncState.error = ''
  silent = true
  syncingPromise = (async () => {
    try {
      const wb = useWrongBook()
      const pr = usePrintRecords()
      await pullWrongBookInto(wb)
      await pushWrongBook(wb.ids.value.slice())
      await pullRecordsInto(pr)
      await pushRecords(pr.records.value.slice())
      syncState.status = 'synced'
      syncState.lastSyncedAt = Date.now()
    } catch (e) {
      setError(e)
    } finally {
      silent = false
      syncingPromise = null
    }
    return syncState
  })()
  return syncingPromise
}

function schedule(kind, task) {
  if (timers[kind]) clearTimeout(timers[kind])
  timers[kind] = setTimeout(async () => {
    timers[kind] = null
    const auth = useAuth()
    if (!auth.user.value) return
    try {
      await task()
      if (syncState.status !== 'error') {
        syncState.status = 'synced'
        syncState.lastSyncedAt = Date.now()
      }
    } catch (e) {
      setError(e)
    }
  }, 600)
}

// 在 App.vue 挂载时调用一次：注册登录切换与数据变更的同步监听
export function initCloudSync() {
  if (initialized) return
  initialized = true
  const auth = useAuth()
  const wb = useWrongBook()
  const pr = usePrintRecords()

  watch(
    () => (auth.user.value ? auth.user.value.id : null),
    async (uid, oldUid) => {
      silent = true
      wb.reload()
      pr.reload()
      if (uid && !oldUid) {
        // 游客 → 登录：未登录时积累的错题与打印记录并入当前账号（不丢数据）
        for (const id of guestWrongIds()) wb.add(id)
        pr.mergeRecords(guestPrintRecords())
      }
      silent = false
      if (!uid) {
        syncState.status = 'idle'
        syncState.error = ''
        return
      }
      syncState.status = 'idle'
      await syncAll()
    },
  )

  watch(
    () => wb.ids.value.join('\u0000'),
    () => {
      if (silent || !auth.user.value) return
      schedule('wrongbook', () => pushWrongBook(wb.ids.value.slice()))
    },
  )

  watch(
    () => pr.records.value.map((r) => r.id).join(','),
    () => {
      if (silent || !auth.user.value) return
      schedule('records', () => pushRecords(pr.records.value.slice()))
    },
  )
}
