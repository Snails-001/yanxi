// 侧栏滚动隔离：滚轮停在侧栏上时只滚侧栏自己的选项区，不带动整个页面滚动。
//
// 两道防线：
//  1) CSS：.practice-side__scroll 加 overscroll-behavior: contain，滚动到顶 / 底后不再把滚动链传给页面；
//  2) 这里兜底 CSS 管不到的情况：侧栏内容未溢出（没有可滚动的余量）、指针落在侧栏底部操作条（不在滚动区内）。
// 指针在滚动区内且可滚动时不做任何拦截，保留原生滚动惯性；Ctrl+滚轮（浏览器缩放）同样放行。

const SIDE_SELECTOR = '.practice-side'
const SCROLLER_SELECTOR = '.practice-side__scroll'

function wheelPixels(e) {
  // deltaMode：0 像素 / 1 行 / 2 页
  if (e.deltaMode === 1) return e.deltaY * 16
  if (e.deltaMode === 2) return e.deltaY * window.innerHeight
  return e.deltaY
}

function onWheel(e) {
  if (e.ctrlKey || e.defaultPrevented) return
  const target = e.target instanceof Element ? e.target : null
  const side = target ? target.closest(SIDE_SELECTOR) : null
  if (!side) return

  const scroller = side.querySelector(SCROLLER_SELECTOR)
  if (!scroller) {
    e.preventDefault()
    return
  }

  const max = scroller.scrollHeight - scroller.clientHeight
  if (max <= 0) {
    // 侧栏内容没溢出：没有可滚动的内容，直接吞掉，避免滚到页面
    e.preventDefault()
    return
  }
  if (scroller.contains(target)) return // 滚动区内交给浏览器原生滚动

  // 指针在卡片内、滚动区外（如底部操作条）：把滚动量转给选项区
  e.preventDefault()
  const next = scroller.scrollTop + wheelPixels(e)
  scroller.scrollTop = Math.min(max, Math.max(0, next))
}

export function installScrollIsolation() {
  document.addEventListener('wheel', onWheel, { passive: false })
}
