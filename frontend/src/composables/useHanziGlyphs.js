import { reactive, watch } from 'vue'

// 汉字笔顺数据的按需加载与缓存：
// 每个汉字一份 /hanzi-data/<字>.json（字段 s = 按书写顺序排列的笔画轮廓 SVG path），
// 只有当前练习内容里出现、且题型需要显示字形时才请求；请求结果按字缓存在模块级 Map 中，
// 切换题型或修改内容时不会重复请求。加载失败或字库未收录时返回 null，由组件回退为普通字体显示。
// 为避免粘贴大量汉字时并发打爆请求队列，统一使用并发上限调度，并在内容变化时取消过期请求。

const MAX_CONCURRENT = 6
const cache = new Map()
const queue = []
let active = 0

function fetchStrokes(ch, signal) {
  if (cache.has(ch)) return cache.get(ch)
  const base = (import.meta.env && import.meta.env.BASE_URL) || '/'
  const url = `${base}hanzi-data/${encodeURIComponent(ch)}.json`
  const task = fetch(url, { signal })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => (data && Array.isArray(data.s) && data.s.length ? data.s : null))
    .catch((err) => {
      if (err && err.name === 'AbortError') cache.delete(ch)
      return null
    })
  cache.set(ch, task)
  return task
}

function pump() {
  while (active < MAX_CONCURRENT && queue.length) {
    const job = queue.shift()
    if (job.signal.aborted) {
      job.finish()
      continue
    }
    active += 1
    fetchStrokes(job.ch, job.signal)
      .then((strokes) => {
        if (!job.signal.aborted && strokes) job.glyphs.set(job.ch, strokes)
      })
      .finally(() => {
        job.finish()
        active -= 1
        pump()
      })
  }
}

// chars：ref 或函数，返回需要加载笔顺的汉字数组；返回 reactive Map<字, 笔画数组>
// （加载中或未收录的字不在 Map 中，模板按「用字体显示」兜底）
export function useHanziGlyphs(chars) {
  const glyphs = reactive(new Map())
  const pending = new Set()
  let controller = null

  watch(
    chars,
    (list) => {
      if (controller) controller.abort()
      controller = new AbortController()
      const signal = controller.signal
      const wanted = new Set(list || [])
      for (const ch of wanted) {
        if (glyphs.has(ch) || pending.has(ch)) continue
        pending.add(ch)
        queue.push({
          ch,
          glyphs,
          signal,
          finish: () => { pending.delete(ch) },
        })
      }
      pump()
    },
    { immediate: true }
  )

  return glyphs
}
