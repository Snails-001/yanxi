// 小册子印张预览栏：按住鼠标左键直接左右拖动预览图平移，替代横向滚动条滑块。
// 用法：<div class="imposition-scroll" v-drag-scroll> ... </div>
//
// 约束：
//  - 滚动条由 CSS 隐藏（scrollbar-width: none / ::-webkit-scrollbar），但容器必须仍是 scroll container：
//    拖动改的是 scrollLeft，caption 的 position: sticky; left: 0 与触屏原生横滑都依赖它。
//  - 表单元素 / 链接 / 按钮上不劫持事件，看拼音写词的 .pw-input 仍可正常点击输入。
//  - 触屏（pointerType === 'touch'）保持浏览器原生滑动，不做接管。
//  - 拖动结束后的第一个 click 在捕获阶段吞掉，避免拖过链接 / 按钮时误触发。

const INTERACTIVE = 'input, textarea, select, button, a, [contenteditable="true"]'

export const vDragScroll = {
  mounted(el) {
    let startX = 0
    let startScroll = 0
    let dragging = false
    let moved = false

    // 宽屏下印张已完整落在预览栏内（无横向余量）时不必拖动，也不显示抓手光标。
    // resize / ResizeObserver 用 rAF 节流，避免连续布局抖动时反复读 scrollWidth 触发回流。
    let raf = 0
    const observed = new Set()
    let ro = null

    function syncTargets() {
      if (!ro) return
      const next = new Set([el, ...Array.from(el.children)])
      for (const node of observed) {
        if (!next.has(node)) {
          ro.unobserve(node)
          observed.delete(node)
        }
      }
      for (const node of next) {
        if (!observed.has(node)) {
          ro.observe(node)
          observed.add(node)
        }
      }
    }

    function measure() {
      raf = 0
      syncTargets()
      el.classList.toggle('is-draggable', el.scrollWidth > el.clientWidth + 1)
    }

    const sync = () => {
      if (raf) return
      raf = requestAnimationFrame(measure)
    }

    function onDown(e) {
      if (e.button !== 0 || e.pointerType === 'touch' || dragging) return
      if (e.target instanceof Element && e.target.closest(INTERACTIVE)) return
      sync()
      if (el.scrollWidth <= el.clientWidth + 1) return
      dragging = true
      moved = false
      startX = e.clientX
      startScroll = el.scrollLeft
      el.classList.add('is-dragging')
      // 监听挂在 document 上，鼠标拖出预览栏后仍能继续平移
      document.addEventListener('pointermove', onMove)
      document.addEventListener('pointerup', onUp)
      document.addEventListener('pointercancel', onUp)
      e.preventDefault() // 阻止原生文本选择 / 图片拖拽
    }

    function onMove(e) {
      if (!dragging) return
      const dx = e.clientX - startX
      if (Math.abs(dx) > 3) moved = true
      el.scrollLeft = startScroll - dx
      if (moved) e.preventDefault()
    }

    function onUp() {
      if (!dragging) return
      dragging = false
      el.classList.remove('is-dragging')
      document.removeEventListener('pointermove', onMove)
      document.removeEventListener('pointerup', onUp)
      document.removeEventListener('pointercancel', onUp)
    }

    function onClick(e) {
      if (!moved) return
      moved = false
      e.preventDefault()
      e.stopPropagation()
    }

    ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null
    window.addEventListener('resize', sync)
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('click', onClick, true)
    sync()

    el.__dragScrollCleanup = () => {
      onUp()
      if (raf) cancelAnimationFrame(raf)
      ro?.disconnect()
      window.removeEventListener('resize', sync)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('click', onClick, true)
      el.classList.remove('is-draggable')
    }
  },
  unmounted(el) {
    el.__dragScrollCleanup?.()
    delete el.__dragScrollCleanup
  },
}
