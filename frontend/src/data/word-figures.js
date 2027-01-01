// 应用题示意图生成器：按题型（kind）与 facts 生成黑白线稿 SVG，供题目下方的解析区与打印答案页显示。
//   - 画布统一宽 360，高度按题型取 88–134；所有线条/文字用 currentColor（屏幕正文色，打印黑色）；
//   - 图上的数字全部来自 facts（个别派生量如牛吃草的生长量、组数各数位的选择数按定义算出）；
//   - 返回 { svg, caption }：svg 为完整 <svg> 字符串，caption 为图意说明（也写入 aria-label）；
//   - 由 data/word-problems.js 在生成题目时调用 wordFigure(picked) 附加到 figure 字段。
// 样式类（.wf / .wf-t / .wf-line ...）定义在 styles/main.css；verify:practice 校验每题都有完整可用的图。

const W = 360
const X0 = 30
const X1 = 330

// 同时转义单引号、双引号与尖括号，防止属性值逃逸与标签注入
const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
const r1 = (v) => Math.round(v * 10) / 10

const txt = (x, y, s, cls = 'wf-t', anchor = 'middle') =>
  `<text x="${r1(x)}" y="${r1(y)}" class="${cls}" text-anchor="${anchor}">${esc(s)}</text>`
const ln = (x1, y1, x2, y2, cls = 'wf-line') =>
  `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" class="${cls}"/>`
const dot = (x, y, r = 3.8, cls = 'wf-dot') => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" class="${cls}"/>`
const rec = (x, y, w, h, cls = 'wf-box') =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" class="${cls}"/>`
// 括注：x1..x2 的水平线在 y 处，两端竖线朝 dir（1 = 向下开口，-1 = 向上开口）
const brk = (x1, x2, y, dir = 1) => {
  const t = 4 * dir
  return `<path class="wf-thin" fill="none" d="M${r1(x1)} ${r1(y + t)} L${r1(x1)} ${r1(y)} L${r1(x2)} ${r1(y)} L${r1(x2)} ${r1(y + t)}"/>`
}
const arrow = (x1, x2, y) => {
  const d = x2 > x1 ? -1 : 1
  return ln(x1, y, x2, y) + ln(x2, y, x2 + 7 * d, y - 4) + ln(x2, y, x2 + 7 * d, y + 4)
}
// 一行 n 个等距标记的第 i 个的 x 坐标（i 从 0 起）
const rowX = (i, n, x1 = X0, x2 = X1) => (n <= 1 ? (x1 + x2) / 2 : x1 + ((x2 - x1) * i) / (n - 1))
const dotsRow = (n, y, { r = 3.8, hi = -1, soft = true, x1 = X0, x2 = X1 } = {}) => {
  let s = ''
  for (let i = 0; i < n; i += 1) {
    const isHi = i === hi
    s += dot(rowX(i, n, x1, x2), y, isHi ? r + 1.4 : r, isHi || !soft ? 'wf-dot' : 'wf-dot-soft')
  }
  return s
}

function fig(inner, h, caption) {
  // 画布高度取整，保证 viewBox 为整数（和差长方形图按宽高计算，可能带小数）
  const H = Math.ceil(h)
  return {
    svg: `<svg class="wf" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(caption)}" preserveAspectRatio="xMidYMid meet">${inner}</svg>`,
    caption,
  }
}

// ---------------- 排队与间隔类 ----------------

// 排队：一排圆点，实心圆是「他」
function figQueue(p) {
  const f = p.facts
  const total = f.v === 1 ? f.a + f.b - 1 : f.n
  const target = f.a - 1
  const r = total > 16 ? 3 : 3.8
  let s = dotsRow(total, 60, { r, hi: target })
  const xl = rowX(0, total)
  const xt = rowX(target, total)
  const xr = rowX(total - 1, total)
  s += brk(xl, xt, 40, 1) + txt((xl + xt) / 2, 32, `从前面数 第 ${f.a} 个`)
  if (f.v === 1) {
    s += brk(xt, xr, 80, -1) + txt((xt + xr) / 2, 94, `从后面数 第 ${f.b} 个`)
  } else {
    s += brk(xt, xr, 80, -1) + txt((xt + xr) / 2, 94, `后面 ${f.n - f.a} 人 + 他`)
  }
  const cap =
    f.v === 1
      ? `排队图：一排 ${total} 人，实心圆是他；从前面数到他是第 ${f.a} 个，从后面数到他是第 ${f.b} 个，他被数了两次。`
      : `排队图：一排 ${f.n} 人，实心圆是他，排第 ${f.a} 个；他前面有 ${f.a - 1} 人，后面有 ${f.n - f.a} 人。`
  return fig(s, 104, cap)
}

// 间隔：n 个点，相邻两点之间是一个间隔（共 n-1 个）
function figGap(p) {
  const f = p.facts
  const { n, t, v } = f
  const unit = v === 1 ? '秒' : v === 2 ? '分钟' : '米'
  const noun = v === 1 ? '下钟声' : v === 2 ? '班车' : '根电线杆'
  let s = dotsRow(n, 58, { r: n > 16 ? 3 : 3.8 })
  const x0 = rowX(0, n)
  const x1 = rowX(n - 1, n)
  s += brk(x0, x1, 38, 1) + txt(180, 28, `共 ${n} ${noun}，有 ${n - 1} 个间隔`)
  const xa = rowX(0, n)
  const xb = rowX(1, n)
  s += brk(xa, xb, 78, -1) + txt(xa + 26, 92, `每段 ${t} ${unit}`)
  return fig(s, 102, `间隔图：${n} ${noun}排成一排，相邻两个之间是一个间隔，共 ${n - 1} 个间隔，每个间隔 ${t} ${unit}。`)
}

// 植树：线段上的树（两端都栽 / 两端都不栽）或圆形花坛
const treeMark = (x, y) =>
  `<path class="wf-fill" d="M${r1(x)} ${r1(y - 15)} L${r1(x + 5)} ${r1(y - 5)} L${r1(x - 5)} ${r1(y - 5)} Z"/>` +
  ln(x, y - 5, x, y)

function figTree(p) {
  const f = p.facts
  const { d, v } = f
  if (v === 3) {
    const k = f.L / f.d
    const cx = 180
    const cy = 58
    const rr = 42
    let s = `<circle cx="${cx}" cy="${cy}" r="${rr}" class="wf-line" fill="none"/>`
    for (let i = 0; i < k; i += 1) {
      const a = (Math.PI * 2 * i) / k - Math.PI / 2
      s += dot(cx + rr * Math.cos(a), cy + rr * Math.sin(a), k > 16 ? 2.5 : 3.2, 'wf-dot')
    }
    s += txt(180, 114, `圆形花坛：周长 ${f.L} 米，每隔 ${d} 米一棵`)
    return fig(s, 124, `圆形植树图：沿圆形花坛每隔 ${d} 米栽一棵，周长 ${f.L} 米，能栽 ${k} 棵（封闭图形棵数 = 间隔数）。`)
  }
  const segs = v === 4 ? f.n - 1 : f.L / f.d
  const both = v !== 2 && v !== 6
  const trees = v === 4 ? f.n : both ? segs + 1 : segs - 1
  const y = 62
  let s = ln(X0, y, X1, y)
  const dx = (X1 - X0) / segs
  for (let i = 0; i < trees; i += 1) {
    const idx = both ? i : i + 1
    s += treeMark(X0 + idx * dx, y)
  }
  s += txt(X0 + dx / 2, y - 20, `每段 ${d} 米`)
  s += brk(X0, X1, y + 22, -1)
  s += txt(180, y + 36, v === 4 ? `小路长 ? 米（共 ${segs} 个间隔）` : `小路长 ${f.L} 米（共 ${segs} 个间隔）`)
  const cap =
    v === 4
      ? `植树图：两端都栽，共 ${f.n} 棵树，有 ${f.n - 1} 个间隔，每个间隔 ${d} 米。`
      : `植树图：${both ? '两端都栽' : '两端都不栽'}，每隔 ${d} 米一棵，${f.L} 米的小路有 ${segs} 个间隔，共要栽 ${trees} 棵。`
  return fig(s, y + 46, cap)
}

// 爬楼：台阶，1 楼在地面，到 n 楼要上 n-1 层
function figStairs(p) {
  const f = p.facts
  const top = f.v === 1 ? f.n : f.b
  const stepH = Math.min(10, 68 / Math.max(1, top - 1))
  const stepW = Math.min(44, 272 / Math.max(1, top - 1))
  const x0 = 34
  const baseY = 96
  let d = `M${x0} ${baseY}`
  let x = x0
  for (let i = 1; i < top; i += 1) {
    const y = baseY - i * stepH
    d += ` L${r1(x)} ${r1(y)} L${r1(x + stepW)} ${r1(y)}`
    x += stepW
  }
  let s = `<path class="wf-line" fill="none" d="${d}"/>`
  s += txt(x0, baseY + 16, '1 楼')
  s += txt(x, baseY + 16, `${top} 楼`)
  if (f.v === 1) {
    s += txt(180, 18, `从 1 楼到 ${top} 楼要上 ${top - 1} 层楼梯`)
    s += txt(180, 32, `每层 ${f.s} 级台阶`)
  } else {
    s += txt(180, 18, `从 1 楼到 ${f.a} 楼：上 ${f.a - 1} 层，用 ${f.t} 分钟`)
    s += txt(180, 32, `从 1 楼到 ${f.b} 楼：上 ${f.b - 1} 层，用 ? 分钟`)
  }
  const cap =
    f.v === 1
      ? `爬楼图：从 1 楼到 ${top} 楼要上 ${top - 1} 层楼梯，每层 ${f.s} 级台阶。`
      : `爬楼图：从 1 楼到 ${f.a} 楼上了 ${f.a - 1} 层，用 ${f.t} 分钟；从 1 楼到 ${f.b} 楼要上 ${f.b - 1} 层。`
  return fig(s, 118, cap)
}

// 剪绳子：绳子分成 segs 段，剪口处画竖线（剪的次数 = 段数 - 1）
function figRope(p) {
  const f = p.facts
  let segs
  if (f.v === 2) segs = f.L / f.d
  else if (f.v === 4 || f.v === 5) segs = f.n + 1
  else segs = f.n
  const y = 50
  const h = 10
  const w = (X1 - X0) / segs
  let s = rec(X0, y, X1 - X0, h, 'wf-soft')
  for (let i = 1; i < segs; i += 1) {
    s += ln(X0 + i * w, y - 8, X0 + i * w, y + h + 8, segs > 12 ? 'wf-dash' : 'wf-line')
  }
  if (f.v === 2 && segs <= 8) {
    for (let i = 0; i < segs; i += 1) s += txt(X0 + (i + 0.5) * w, y + h + 22, `${f.d} 米`, 'wf-s')
  }
  s += txt(180, 24, f.v === 5 ? `剪了 ${f.n} 次` : `共 ${segs} 段`)
  s += txt(180, 90, `剪 ${segs - 1} 次`)
  if (f.v === 1) s += txt(180, 104, `每次 ${f.t} 分钟`)
  else if (f.v === 5) s += txt(180, 104, `每次 ${f.t} 秒`)
  else if (f.v === 2 && segs > 8) s += txt(180, 104, `每 ${f.d} 米剪一段`)
  const cap =
    f.v === 1
      ? `剪绳子图：剪成 ${f.n} 段要剪 ${f.n - 1} 次（剪的次数比段数少 1），每次 ${f.t} 分钟。`
      : f.v === 2
        ? `剪绳子图：${f.L} 米长的绳子每 ${f.d} 米剪一段，共 ${segs} 段，要剪 ${segs - 1} 次。`
        : f.v === 3
          ? `剪绳子图：剪成 ${f.n} 段要剪 ${f.n - 1} 次。`
          : f.v === 4
            ? `剪绳子图：剪了 ${f.n} 次，剪的次数比段数少 1，所以剪成 ${f.n + 1} 段。`
            : `剪绳子图：一共剪了 ${f.n} 次，每次 ${f.t} 秒。`
  return fig(s, 112, cap)
}

// 重叠：两条纸条叠在一起，重叠段加深
function figOverlap(p) {
  const f = p.facts
  const A = f.a
  const B = f.v === 1 ? f.b : f.a
  const C = f.v === 1 ? f.c : f.b
  const total = A + B - C
  const u = 300 / total
  const x0 = 30
  const y1 = 36
  const y2 = 62
  const h = 20
  const xA1 = x0 + A * u
  const xB0 = x0 + (A - C) * u
  let s = ''
  s += rec(x0, y1, A * u, h, 'wf-soft')
  s += rec(xB0, y2, B * u, h, 'wf-soft')
  s += rec(xB0, y1, C * u, h, 'wf-hatch')
  s += txt(x0 + (A * u) / 2, y1 - 6, `纸条① ${A} 厘米`)
  s += txt(xB0 + (B * u) / 2, y2 + h + 13, `纸条② ${B} 厘米`)
  s += txt(xB0 + (C * u) / 2, y2 + h + 27, `重叠 ${C} 厘米`)
  s += brk(x0, x0 + total * u, y2 + h + 38, -1)
  s += txt(180, y2 + h + 52, f.v === 1 ? '粘好后一共 ? 厘米' : '钉好后一共 ? 厘米')
  return fig(
    s,
    y2 + h + 60,
    `${f.v === 1 ? '重叠图' : '钉木板图'}：两张纸条（木板）分别长 ${A} 厘米和 ${B} 厘米，重叠部分 ${C} 厘米；总长 ${A} + ${B} - ${C} 厘米。`
  )
}

// 容斥：两个集合的韦恩图，交集写 c
function figInclusion(p) {
  const f = p.facts
  const { a, b, c, v } = f
  const L = v === 2 ? '苹果' : '绘画'
  const R = v === 2 ? '香蕉' : '书法'
  const v2 = v === 2
  const cy = v2 ? 78 : 64
  const rr = v2 ? 52 : 56
  const cx1 = 134
  const cx2 = 226
  let s = ''
  if (v2) {
    s += rec(18, 4, 324, 148, 'wf-dash') + txt(180, 20, `一共 ${f.N} 名同学`)
  }
  s += `<circle cx="${cx1}" cy="${cy}" r="${rr}" class="wf-line" fill="none"/>`
  s += `<circle cx="${cx2}" cy="${cy}" r="${rr}" class="wf-line" fill="none"/>`
  s += txt(112, cy - 8, L) + txt(112, cy + 8, `${a} 人`)
  s += txt(248, cy - 8, R) + txt(248, cy + 8, `${b} 人`)
  s += txt(180, cy + 4, `${c}`, 'wf-m wf-halo')
  if (v2) s += txt(180, 144, '圆外、框内：两种都不喜欢 ? 人', 'wf-s')
  else s += txt(180, 136, '两个小组一共 ? 人')
  return fig(
    s,
    v2 ? 160 : 146,
    v === 2
      ? `容斥图：一个框里有 ${f.N} 名同学，喜欢苹果 ${a} 人、喜欢香蕉 ${b} 人，中间重叠是两种都喜欢的 ${c} 人。`
      : `容斥图：绘画小组 ${a} 人、书法小组 ${b} 人，中间重叠是两个小组都参加的 ${c} 人。`
  )
}

// ---------------- 数量关系类 ----------------

// 年龄：两条年龄条，多出的部分标年龄差
function figAge(p) {
  const f = p.facts
  let big
  let small
  let bigLabel
  let smallLabel
  let diffLabel
  let note
  if (f.v === 1) {
    big = f.a
    small = f.b
    bigLabel = `爸爸 ${f.a} 岁`
    smallLabel = `小明 ${f.b} 岁`
    diffLabel = `相差 ${f.a - f.b} 岁`
    note = `${f.x} 年后两人都长 ${f.x} 岁，年龄差不变`
  } else if (f.v === 2) {
    big = f.a
    small = f.b
    bigLabel = `妈妈 ${f.a} 岁`
    smallLabel = `女儿 ${f.b} 岁`
    diffLabel = `每份 ${f.b} 岁，共 ${f.a / f.b} 份`
    note = ''
  } else if (f.v === 3) {
    big = f.b + f.d
    small = f.b
    bigLabel = `爸爸 ${f.b + f.d} 岁`
    smallLabel = `小红 ${f.b} 岁`
    diffLabel = `爸爸大 ${f.d} 岁`
    note = `${f.x} 年后爸爸再长 ${f.x} 岁`
  } else {
    big = f.a
    small = f.b
    bigLabel = `哥哥 ${f.a} 岁`
    smallLabel = `弟弟 ${f.b} 岁`
    diffLabel = `相差 ${f.a - f.b} 岁`
    note = `${f.x} 年后两人各长 ${f.x} 岁，年龄和增加 ${f.x} × 2`
  }
  const x0 = 66
  const u = 250 / big
  const y1 = 48
  const y2 = 76
  const h = 18
  let s = ''
  s += rec(x0, y1, big * u, h, 'wf-soft')
  s += rec(x0, y2, small * u, h, 'wf-soft')
  if (f.v === 2) {
    const per = small * u
    for (let i = 1; i < big / small; i += 1) s += ln(x0 + i * per, y1, x0 + i * per, y1 + h, 'wf-dash')
  }
  s += txt(x0 - 6, y1 + 13, bigLabel, 'wf-s', 'end')
  s += txt(x0 - 6, y2 + 13, smallLabel, 'wf-s', 'end')
  s += brk(x0 + small * u, x0 + big * u, y1 - 7, 1)
  s += txt(x0 + small * u + (big - small) * u * 0.5 + 4, y1 - 13, diffLabel, 'wf-s')
  if (note) s += txt(180, 118, note, 'wf-s')
  return fig(
    s,
    128,
    f.v === 2
      ? `年龄图：${bigLabel}，${smallLabel}；把 ${f.a} 岁按每份 ${f.b} 岁分成 ${f.a / f.b} 份。`
      : `年龄图：${bigLabel}，${smallLabel}，多出的这一段就是 ${diffLabel}。${note ? note + '。' : ''}`
  )
}

// 倍数：1 份 + 若干份的格子图
function figMultiple(p) {
  const f = p.facts
  if (f.v === 4) {
    // c 个足球是篮球的 b 倍，每份 q 个（q = c / b），足球画 b 格，篮球 1 格
    const b = f.b
    const q = f.c / b
    const segW = Math.min(46, 250 / b)
    const x0 = 84
    const y1 = 40
    const y2 = 68
    let s = ''
    for (let i = 0; i < b; i += 1) s += rec(x0 + i * segW, y1, segW, 20, 'wf-soft')
    s += rec(x0, y2, segW, 20, 'wf-box')
    s += txt(x0 - 6, y1 + 14, `足球 ${f.c} 个`, 'wf-s', 'end')
    s += txt(x0 - 6, y2 + 14, '篮球 ? 个', 'wf-s', 'end')
    s += txt(x0 + (b * segW) / 2, y1 - 6, `${b} 份（每份同样多）`, 'wf-s')
    s += txt(180, 110, `足球是篮球的 ${b} 倍 → 把 ${f.c} 平均分成 ${b} 份`, 'wf-s')
    return fig(s, 120, `倍数图：足球 ${f.c} 个是篮球的 ${b} 倍，把足球平均分成 ${b} 份（每份 ${q} 个），篮球是其中的 1 份。`)
  }
  const a = f.a
  const b = f.b
  const segW = Math.min(46, 250 / b)
  const x0 = 84
  const y1 = 40
  const y2 = 68
  const left1 = f.v === 1 ? '苹果树' : f.v === 2 ? '五年级' : '小红'
  const left2 = f.v === 1 ? '梨树' : f.v === 2 ? '六年级' : '小明'
  let s = ''
  s += rec(x0, y1, segW, 20, 'wf-soft')
  s += txt(x0 + segW / 2, y1 + 14, `${a}`, 'wf-m')
  for (let i = 0; i < b; i += 1) s += rec(x0 + i * segW, y2, segW, 20, 'wf-soft')
  s += txt(x0 - 6, y1 + 14, `${left1}（1 份）`, 'wf-s', 'end')
  s += txt(x0 - 6, y2 + 14, `${left2}（${b} 份）`, 'wf-s', 'end')
  const totalSegs = f.v === 1 ? b : f.v === 2 ? b + 1 : b - 1
  const note =
    f.v === 1
      ? `求 ${b} 个 ${a} 是多少 → ${a} × ${b}`
      : f.v === 2
        ? `两个年级共 1 + ${b} = ${b + 1} 份`
        : `小明比小红多 ${b} - 1 = ${b - 1} 份`
  if (f.v === 3) {
    s += brk(x0 + segW, x0 + b * segW, y2 + 30, 1)
    s += txt(x0 + segW + ((b - 1) * segW) / 2, y2 + 46, `多 ${totalSegs} 份`, 'wf-s')
  } else {
    s += txt(180, 108, note, 'wf-s')
  }
  return fig(
    s,
    122,
    `倍数图：1 份是 ${a}，${f.v === 1 ? '梨树' : f.v === 2 ? '六年级' : '小明'}有这样的 ${b} 份。`
  )
}

// 和差：两条线段（大数、小数），多出的一段标差
function figSumdiff(p) {
  const f = p.facts
  if (f.v === 3) {
    const W = (f.C / 2 - f.D) / 2
    const L = W + f.D
    // 同时限制长与宽的上限，避免窄长长方形把画布撑爆
    const u = Math.min(230 / L, 66 / W)
    const x0 = 64
    const y0 = 44
    const w = W * u
    const l = L * u
    let s = ''
    s += txt(180, 18, `周长 ${f.C} 厘米，长比宽多 ${f.D} 厘米`, 'wf-s')
    s += rec(x0, y0, l, w, 'wf-soft')
    s += txt(x0 - 6, y0 + w / 2 + 4, '宽', 'wf-s', 'end')
    s += txt(x0 + l / 2, y0 - 6, '长 ? 厘米', 'wf-s')
    s += txt(180, y0 + w + 20, '（长 + 宽）= 周长 ÷ 2，长 =（和 + 差）÷ 2', 'wf-s')
    return fig(s, y0 + w + 30, `和差图（长方形）：长比宽多 ${f.D} 厘米，周长 ${f.C} 厘米，长与宽的和是周长的一半 ${f.C / 2} 厘米。`)
  }
  const { S, D } = f
  const big = (S + D) / 2
  const small = (S - D) / 2
  const u = 250 / big
  const x0 = 60
  const y1 = 50
  const y2 = 80
  const h = 18
  let s = ''
  s += rec(x0, y1, big * u, h, 'wf-soft')
  s += rec(x0, y2, small * u, h, 'wf-soft')
  s += txt(x0 - 6, y1 + 13, '大数', 'wf-s', 'end')
  s += txt(x0 - 6, y2 + 13, '小数', 'wf-s', 'end')
  s += brk(x0 + small * u, x0 + big * u, y1 - 7, 1)
  s += txt(x0 + small * u + ((big - small) * u) / 2, y1 - 13, `差 ${D}`, 'wf-s')
  s += txt(180, 20, `和 ${S}：大数 + 小数 = ${S}`, 'wf-s')
  s += txt(180, 118, '（和 + 差）÷ 2 = 大数，（和 - 差）÷ 2 = 小数', 'wf-s')
  return fig(s, 126, `和差图：大数与小数的和是 ${S}，大数比小数多 ${D}（虚线括号这一段）。`)
}

// 一半：整条先分两半，剩下的一半再分，最后标出剩下的 r
function figHalf(p) {
  const f = p.facts
  const x0 = 30
  const w = (X1 - X0) / 2
  const y1 = 34
  const y2 = 66
  const h = 22
  const lastLabel = `剩 ${f.r}`
  let s = ''
  s += rec(x0, y1, w, h, 'wf-hatch')
  s += rec(x0 + w, y1, w, h, 'wf-box')
  s += txt(x0 + w / 2, y1 + 15, f.v === 1 ? '第一次剪去一半' : f.v === 2 ? '第一天吃一半' : f.v === 3 ? '第一天看一半' : '用去一半')
  s += txt(x0 + w + w / 2, y1 + 15, '剩下的一半')
  s += rec(x0 + w, y2, w / 2, h, 'wf-hatch')
  s += rec(x0 + w + w / 2, y2, w / 2, h, 'wf-box')
  s += txt(x0 + w + w / 4, y2 + 15, f.v === 3 ? `第二天看 ${f.d} 页` : f.v === 4 ? `多 ${f.d} 米` : '第二次剪去一半')
  s += txt(x0 + w + (w * 3) / 4, y2 + 15, `${lastLabel}${f.v === 1 ? ' 米' : f.v === 2 ? ' 个' : f.v === 3 ? ' 页' : ' 米'}`)
  s += ln(x0 + w + (w * 3) / 4, y2 + h, x0 + w + (w * 3) / 4, y2 + h + 12, 'wf-dash')
  s += txt(x0 + w + (w * 3) / 4, y2 + h + 26, '从最后剩下的倒推回去', 'wf-s')
  return fig(
    s,
    126,
    `一半图：整条的一半被取走，再在剩下的一半里分；最后剩下 ${f.r}${f.v === 1 || f.v === 4 ? ' 米' : f.v === 2 ? ' 个' : ' 页'}。`
  )
}

// 返回：两点之间去与回两条箭头
function figReturn(p) {
  const f = p.facts
  const v = f.v
  const to = v === 1 ? '学校' : '姥姥家'
  const xL = 54
  const xR = 306
  let s = ''
  s += dot(xL, 58, 4.5, 'wf-dot-soft') + dot(xR, 58, 4.5, 'wf-dot-soft')
  s += txt(xL, 78, '家') + txt(xR, 78, to)
  s += arrow(xL + 8, xR - 8, 38) + txt((xL + xR) / 2, 28, v === 1 ? `去：${f.d} 米` : `去：${f.t} 分钟`)
  s += arrow(xR - 8, xL + 8, 84) + txt((xL + xR) / 2, 102, v === 1 ? `回：${f.d} 米` : `回：比去少 ${f.k} 分钟`)
  return fig(
    s,
    v === 1 ? 110 : 112,
    v === 1
      ? `返回图：从家到学校 ${f.d} 米，放学沿原路回家再走 ${f.d} 米，往返一共 ${f.d} × 2 米。`
      : `返回图：去姥姥家用 ${f.t} 分钟，返回少用 ${f.k} 分钟，往返时间要把去和回相加。`
  )
}

// 钱：一条钱条或两条对比条，段内写去/剩
function figMoney(p) {
  const f = p.facts
  if (f.v === 4) {
    const x0 = 76
    const u = 250 / f.a
    let s = ''
    s += rec(x0, 38, f.a * u, 20, 'wf-soft')
    s += rec(x0, 66, (f.a - f.b) * u, 20, 'wf-soft')
    s += txt(x0 - 6, 52, `小明 ${f.a} 元`, 'wf-s', 'end')
    s += txt(x0 - 6, 80, '小红 ? 元', 'wf-s', 'end')
    s += brk(x0 + (f.a - f.b) * u, x0 + f.a * u, 96, -1)
    s += txt(x0 + (f.a - f.b) * u + (f.b * u) / 2, 112, `多 ${f.b} 元`)
    return fig(s, 122, `给钱图：小明有 ${f.a} 元，比小红多 ${f.b} 元，小红的钱是 ${f.a} - ${f.b} 元。`)
  }
  const total = f.v === 1 ? f.a : f.v === 2 ? f.c : f.a + f.b
  const parts =
    f.v === 1
      ? [
          { v: f.b, label: `去 ${f.b}`, cls: 'wf-hatch' },
          { v: f.a - f.b, label: '剩 ?', cls: 'wf-box' },
        ]
      : f.v === 2
        ? [
            { v: f.b, label: `去 ${f.b}`, cls: 'wf-hatch' },
            { v: f.c - f.b, label: '找 ?', cls: 'wf-box' },
          ]
        : [
            { v: f.a, label: `妈 ${f.a}`, cls: 'wf-soft' },
            { v: f.b, label: `爸 ${f.b}`, cls: 'wf-soft' },
          ]
  const u = 300 / total
  let x = 30
  let s = ''
  for (const pt of parts) {
    const w = pt.v * u
    s += rec(x, 44, w, 28, pt.cls)
    if (w >= 34) s += txt(x + w / 2, 62, pt.label, 'wf-s')
    x += w
  }
  s += brk(30, 330, 86, -1)
  s += txt(180, 102, f.v === 3 ? '一共 ? 元' : `一共 ${total} 元`)
  const cap =
    f.v === 1
      ? `给钱图：一共 ${f.a} 元，用去 ${f.b} 元（阴影部分），剩下的是要求的部分。`
      : f.v === 2
        ? `给钱图：付出 ${f.c} 元，用去 ${f.b} 元（阴影部分），剩下的是要找回的钱。`
        : `给钱图：妈妈给 ${f.a} 元、爸爸给 ${f.b} 元，两段合起来是现在的钱数。`
  return fig(s, 112, cap)
}

// 买菜：单价 × 数量的格子，或带钱用去后还剩
function figGroceries(p) {
  const f = p.facts
  if (f.v === 3) {
    const total = f.m
    const cost = f.a * f.b
    const u = 300 / total
    const w1 = cost * u
    const w2 = total * u
    let s = ''
    s += rec(30, 46, w1, 26, 'wf-hatch') + rec(30 + w1, 46, w2 - w1, 26, 'wf-box')
    s += txt(30 + w1 / 2, 63, `用去 ${f.a}×${f.b}`, 'wf-s')
    if (w2 - w1 >= 40) s += txt(30 + w1 + (w2 - w1) / 2, 63, '剩 ?', 'wf-s')
    s += txt(180, 30, `带了 ${f.m} 元`, 'wf-s')
    s += brk(30, 330, 84, -1) + txt(180, 98, `买菜用去 ${f.a} × ${f.b} 元，还剩 ? 元`)
    return fig(s, 110, `买菜图：带了 ${f.m} 元，每千克 ${f.a} 元的白菜买 ${f.b} 千克，用去的是 ${f.a} × ${f.b} 元。`)
  }
  const rows =
    f.v === 1
      ? [{ n: f.b, price: f.a, label: '白菜' }]
      : [
          { n: f.b, price: f.a, label: '黄瓜' },
          { n: f.d, price: f.c, label: '西红柿' },
        ]
  let s = ''
  rows.forEach((r, ri) => {
    const y = 38 + ri * 36
    const cw = Math.min(42, 250 / r.n)
    for (let i = 0; i < r.n; i += 1) {
      s += rec(44 + i * cw, y, cw - 4, 24, 'wf-soft')
      s += txt(44 + i * cw + (cw - 4) / 2, y + 16, `${r.price}`, 'wf-m')
    }
    s += txt(38, y + 16, r.label, 'wf-s', 'end')
    s += txt(44 + r.n * cw + 6, y + 16, `${r.price} × ${r.n}`, 'wf-s', 'start')
  })
  s += txt(180, 114, f.v === 1 ? `每千克 ${f.a} 元，买 ${f.b} 千克，一共 ? 元` : '两种菜各求总价，再相加')
  return fig(
    s,
    122,
    f.v === 1
      ? `买菜图：每千克 ${f.a} 元，买 ${f.b} 千克（每格 1 千克），一共 ${f.a} × ${f.b} 元。`
      : `买菜图：黄瓜每千克 ${f.a} 元买 ${f.b} 千克，西红柿每千克 ${f.c} 元买 ${f.d} 千克，分别求总价再相加。`
  )
}

// ---------------- 经典模型类 ----------------

// 盈亏：两种分法各画一行格子（每格 1 人），行尾标多/少
function figProfit(p) {
  const f = p.facts
  const x = typeof p.answerValue === 'number' ? p.answerValue : 6
  const cw = Math.min(24, 250 / x)
  const y1 = 40
  const y2 = 84
  const h = 22
  let s = ''
  for (let i = 0; i < x; i += 1) {
    s += rec(28 + i * cw, y1, cw - 2, h, 'wf-soft')
    s += txt(28 + i * cw + (cw - 2) / 2, y1 + 15, `${f.a}`, 'wf-s')
    s += rec(28 + i * cw, y2, cw - 2, h, 'wf-soft')
    s += txt(28 + i * cw + (cw - 2) / 2, y2 + 15, `${f.b}`, 'wf-s')
  }
  const endX = 28 + x * cw
  s += txt(28, 28, `每人分 ${f.a} ${f.v === 1 ? '支' : '个'}：`, 'wf-s', 'start')
  s += txt(28, 72, `每人分 ${f.b} ${f.v === 1 ? '支' : '个'}：`, 'wf-s', 'start')
  s += txt(endX + 4, y1 + 15, `多 ${f.e}`, 'wf-s', 'start')
  if (f.v === 1) s += txt(endX + 4, y2 + 15, `少 ${f.f}`, 'wf-s', 'start')
  else s += txt(endX + 4, y2 + 15, `多 ${f.g}`, 'wf-s', 'start')
  s += txt(180, 124, f.v === 1 ? '两次相差 = 多 + 少，每人相差 = 两次每人分得之差' : '两次相差 = 多 - 多，每人相差 = 两次每人分得之差', 'wf-s')
  const cap =
    f.v === 1
      ? `盈亏图：每人分 ${f.a} 支多 ${f.e} 支，每人分 ${f.b} 支少 ${f.f} 支；两种分法相差 ${f.e} + ${f.f} 支，每人相差 ${f.b - f.a} 支。`
      : `盈亏图：每人分 ${f.a} 个多 ${f.e} 个，每人分 ${f.b} 个多 ${f.g} 个；两次多出的相差 ${f.e} - ${f.g} 个，每人相差 ${f.b - f.a} 个。`
  return fig(s, 132, cap)
}

// 鸡兔同笼：假设全是 2 只脚，与实际脚数比较
function figChicken(p) {
  const f = p.facts
  const animal = f.v === 1 ? '鸡' : f.v === 2 ? '摩托车' : '鹤'
  const other = f.v === 1 ? '兔' : f.v === 2 ? '汽车' : '龟'
  const legs = f.v === 2 ? f.wheels : f.legs
  const unit = f.v === 2 ? '辆' : '只'
  const foot = f.v === 2 ? '个轮子' : f.v === 1 ? '只脚' : '条腿'
  const n = Math.min(f.heads, 10)
  let s = ''
  for (let i = 0; i < n; i += 1) {
    const x = 40 + (i * 290) / Math.max(1, n - 1)
    s += `<circle cx="${r1(x)}" cy="38" r="7" class="wf-box" fill="none"/>`
    s += ln(x, 45, x, 52) + ln(x - 3, 45, x - 3, 52) + ln(x + 3, 45, x + 3, 52)
    s += txt(x, 66, '2', 'wf-s')
  }
  if (f.heads > n) s += txt(336, 42, '…', 'wf-t', 'end')
  s += txt(180, 20, `假设全是${animal}：${f.heads} × 2 = ${f.heads * 2}（${foot}）`, 'wf-s')
  s += txt(180, 88, `实际 ${legs} ${foot}，相差 ${legs} - ${f.heads * 2} = ${legs - f.heads * 2}（${foot}）`, 'wf-s')
  s += txt(180, 106, `每把 1 ${unit}${animal}换成${other}多 2 ${foot} → ${other} = 相差 ÷ 2`, 'wf-s')
  return fig(
    s,
    116,
    `假设图：${f.heads} ${unit}都按 2 ${foot}算，共 ${f.heads * 2} ${foot}，比实际 ${legs} ${foot}少 ${legs - f.heads * 2} ${foot}；每换 1 ${unit}${other}多 2 ${foot}。`
  )
}

// 牛吃草：原有草量 + 每天新长，两（三）条时间条对比
function figCow(p) {
  const f = p.facts
  const g = (f.n2 * f.d2 - f.n1 * f.d1) / (f.d2 - f.d1)
  const G = (f.n1 - g) * f.d1
  const d3 = typeof p.answerValue === 'number' ? p.answerValue : 0
  const maxV = Math.max(G + g * f.d1, G + g * f.d2, d3 ? G + g * d3 : 0)
  const u = 218 / maxV
  const x0 = 104
  const rows = [
    { n: f.n1, d: f.d1 },
    { n: f.n2, d: f.d2 },
  ]
  let s = ''
  rows.forEach((r, i) => {
    const y = 34 + i * 34
    const wG = G * u
    const wNew = g * r.d * u
    s += txt(x0 - 8, y + 15, `${r.n} 头牛吃 ${r.d} 天`, 'wf-s', 'end')
    s += rec(x0, y, wG, 22, 'wf-hatch')
    s += rec(x0 + wG, y, wNew, 22, 'wf-soft')
  })
  const y3 = 34 + 2 * 34
  s += txt(x0 - 8, y3 + 15, `${f.n3} 头牛吃 ? 天`, 'wf-s', 'end')
  s += rec(x0, y3, 218, 22, 'wf-dash')
  s += txt(x0 + 109, y3 + 15, '？', 'wf-t')
  s += txt(30, 18, `阴影 = 原有草 ${G} 份，空白 = 每天新长 ${g} 份 × 天数`, 'wf-s', 'start')
  s += txt(180, y3 + 42, '两条方案的总草量差 ÷ 天数差 = 每天新长量', 'wf-s')
  return fig(
    s,
    138,
    `牛吃草图：每天新长 ${g} 份草，原有草 ${G} 份；${f.n1} 头牛吃 ${f.d1} 天和 ${f.n2} 头牛吃 ${f.d2} 天的总草量相差 ${f.d2 - f.d1} 天的生长量。`
  )
}

// ---------------- 组数 ----------------

// 组数：数字卡片 + 数位表（每位有几种选法）
function figGrouping(p) {
  const f = p.facts
  const digits = f.digits
  const len = f.len
  const names = len === 3 ? ['百位', '十位', '个位'] : ['十位', '个位']
  const zero = digits.some((d) => d === 0)
  const choices = names.map((_, i) => (i === 0 && zero ? digits.length - 1 : digits.length - i))
  let s = ''
  s += txt(28, 20, '数字卡片', 'wf-s', 'start')
  digits.forEach((d, i) => {
    s += rec(28 + i * 34, 28, 28, 34, 'wf-box')
    s += txt(42 + i * 34, 50, `${d}`, 'wf-m')
  })
  const tx = 196
  const cw = 46
  names.forEach((name, i) => {
    const x = tx + i * cw
    s += txt(x + cw / 2 - 4, 34, name, 'wf-s')
    s += rec(x, 42, cw - 8, 30, 'wf-soft')
    s += txt(x + (cw - 8) / 2, 62, `${choices[i]} 种`, 'wf-s')
    if (i > 0) s += txt(x - 4, 62, '×', 'wf-t')
  })
  s += txt(180, 100, `${choices.join(' × ')} = ?（个）`)
  const blocked = zero && len === 3 ? '（0 不能在百位）' : zero ? '（0 不能在十位）' : ''
  return fig(
    s,
    112,
    `组数图：数字卡片 ${digits.join('、')}，组成没有重复数字的${len === 3 ? '三' : '两'}位数${blocked}；各数位分别有 ${choices.join('、')} 种选法。`
  )
}

const FIGURES = {
  queue: figQueue,
  gap: figGap,
  tree: figTree,
  stairs: figStairs,
  rope: figRope,
  overlap: figOverlap,
  inclusion: figInclusion,
  age: figAge,
  multiple: figMultiple,
  sumdiff: figSumdiff,
  half: figHalf,
  return: figReturn,
  money: figMoney,
  groceries: figGroceries,
  profit: figProfit,
  chicken: figChicken,
  cow: figCow,
  grouping: figGrouping,
}

// 某道应用题的示意图：未知题型返回 null（页面 v-if 兜底不渲染）
export function wordFigure(problem) {
  const fn = problem && FIGURES[problem.kind]
  if (!fn) return null
  try {
    const out = fn(problem)
    if (!out || !out.svg || out.svg.includes('NaN') || out.svg.includes('undefined')) return null
    return out
  } catch (e) {
    return null
  }
}
