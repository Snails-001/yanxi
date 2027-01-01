import { ref } from 'vue'

// 当前登录用户 id：null 表示未登录（游客）。
// 错题本与打印记录按账号分桶存 localStorage（`<key>:u<id>`），避免同一台设备上多账号串数据。
export const activeUserId = ref(null)

export function setActiveUserId(id) {
  const n = Number(id)
  activeUserId.value = id === null || id === undefined || !Number.isFinite(n) || n <= 0 ? null : n
}

export function scopedKey(base) {
  return activeUserId.value ? `${base}:u${activeUserId.value}` : base
}
