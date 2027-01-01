import { ref, computed } from 'vue'
import { scopedKey } from './session.js'

// 错题本：本地存储打底；登录账号后由 useCloudSync 与后端数据库双向同步。
// 存储键按当前账号分桶（游客用基础键，登录后用 `<base>:u<id>`），避免同一设备多账号串数据。
const STORAGE_KEY = 'practice-bank:wrongbook:v1'
const MAX_ITEMS = 5000

function loadFromKey(key) {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return [...new Set(parsed.filter((x) => typeof x === 'string' && x.length > 0 && x.length <= 80))]
      .slice(0, MAX_ITEMS)
  } catch (e) {
    return []
  }
}

function load() {
  return loadFromKey(scopedKey(STORAGE_KEY))
}

// 游客（未登录）桶的数据：登录时并入账号桶，避免未登录时积累的错题丢失
export function guestWrongIds() {
  return loadFromKey(STORAGE_KEY)
}

function save(ids) {
  try {
    window.localStorage.setItem(scopedKey(STORAGE_KEY), JSON.stringify(ids))
  } catch (e) {
    // 本地存储不可用时静默降级为仅当前会话有效
  }
}

const ids = ref(load())

export function useWrongBook() {
  const count = computed(() => ids.value.length)

  function has(id) {
    return ids.value.includes(id)
  }

  function add(id) {
    if (typeof id !== 'string' || !id || id.length > 80) return
    if (!has(id)) {
      ids.value = [...ids.value, id].slice(-MAX_ITEMS)
      save(ids.value)
    }
  }

  function remove(id) {
    if (has(id)) {
      ids.value = ids.value.filter((item) => item !== id)
      save(ids.value)
    }
  }

  function toggle(id) {
    if (has(id)) {
      remove(id)
    } else {
      add(id)
    }
  }

  function clear() {
    ids.value = []
    save(ids.value)
  }

  // 切换登录账号（存储桶变化）后重新读取当前桶的本地数据
  function reload() {
    ids.value = load()
  }

  return { ids, count, has, add, remove, toggle, clear, reload }
}
