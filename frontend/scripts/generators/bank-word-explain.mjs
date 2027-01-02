// bank 应用题解析增强：为扩充题库的应用题补齐「思路分析 + 分步解答 + 示意图」，
// 使题目练习（SubjectView）的讲解深度对齐应用题专项（MathArithView 的 WordExplain）。
//   - enrichWord(q) 在 generate-question-bank.mjs 里对每道应用题做情境匹配；
//   - 图式与 src/data/word-figures.js 同风格（宽 360 线稿、currentColor、wf-* 类名），
//     因此可直接进入 WordFigure 的白名单校验（svg/circle/line/path/rect/text）；
//   - 数字一律从题干文本提取（题干均出自规整模板，正则可靠），提取失败返回原题不挂 explain；
//   - explain = { idea, steps: [{ title, expr }], figure: { svg, caption } | null }。

const W = 360

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
const r1 = (v) => Math.round(v * 10) / 10
const f2 = (v) => Math.round(v * 100) / 100

const txt = (x, y, s, cls = 'wf-t', anchor = 'middle') =>
  `<text x="${r1(x)}" y="${r1(y)}" class="${cls}" text-anchor="${anchor}">${esc(s)}</text>`
const ln = (x1, y1, x2, y2, cls = 'wf-line') =>
  `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" class="${cls}"/>`
const dot = (x, y, r = 3.8, cls = 'wf-dot') => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" class="${cls}"/>`
const rec = (x, y, w, h, cls = 'wf-box') =>
  `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" class="${cls}"/>`
const brk = (x1, x2, y, dir = 1) => {
  const t = 4 * dir
  return `<path class="wf-thin" fill="none" d="M${r1(x1)} ${r1(y + t)} L${r1(x1)} ${r1(y)} L${r1(x2)} ${r1(y)} L${r1(x2)} ${r1(y + t)}"/>`
}
const rowX = (i, n, x1 = 40, x2 = 320) => (n <= 1 ? (x1 + x2) / 2 : x1 + ((x2 - x1) * i) / (n - 1))

function fig(inner, h, caption) {
  const H = Math.ceil(h)
  return {
    svg: `<svg class="wf" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(caption)}" preserveAspectRatio="xMidYMid meet">${inner}</svg>`,
    caption,
  }
}

// 从题干提取全部数字（含小数），按出现顺序
function nums(stem) {
  return [...String(stem).matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]))
}
const pick = (arr, i) => (arr.length > i ? arr[i] : null)

// 圆点行：a 个空心 + b 个实心（hi 段高亮），带括注
function dotsMixed(a, b, hiLabel, sumLabel, capText) {
  const n = a + b
  const r = n > 18 ? 3 : 3.8
  let s = ''
  for (let i = 0; i < n; i += 1) s += dot(rowX(i, n), 58, r, i < a ? 'wf-dot-soft' : 'wf-dot')
  s += brk(rowX(0, n), rowX(a - 1, n), 38, 1) + txt((rowX(0, n) + rowX(a - 1, n)) / 2, 30, `原有 ${a} 个`)
  s += brk(rowX(a, n), rowX(n - 1, n), 38, 1) + txt((rowX(a, n) + rowX(n - 1, n)) / 2, 30, hiLabel)
  s += brk(rowX(0, n), rowX(n - 1, n), 82, -1) + txt(180, 96, sumLabel)
  return fig(s, 106, capText)
}

// 分组方格图：total 个分成每行 per 个的格子组（两行以内展示，纯格子 + 文字说明）
function gridGroup(total, per, capText, restLabel = '') {
  const cols = Math.min(per, 9)
  const shown = Math.min(total, cols * 3)
  const rows = Math.ceil(shown / cols)
  const cw = 26, chh = 24
  const x0 = 180 - (cols * cw) / 2
  let s = ''
  for (let i = 0; i < shown; i += 1) {
    const cx = x0 + (i % cols) * cw
    const cy = 36 + Math.floor(i / cols) * chh
    s += rec(cx, cy, cw - 4, chh - 6)
  }
  if (total > shown) s += txt(x0 + cols * cw + 10, 36 + (rows - 1) * chh + 14, '…', 'wf-m', 'start')
  const bottomY = 36 + rows * chh + 14
  s += txt(180, bottomY, `共 ${total} 个，每 ${per} 个一份${restLabel}`)
  return fig(s, bottomY + 14, capText)
}

// 分组价格图：n 组，每组 price 元 → 总价
function groupPrice(n, price, unitName, capText) {
  const cols = Math.min(n, 9)
  const cw = Math.min(30, 280 / cols)
  let s = ''
  for (let i = 0; i < n; i += 1) {
    const cx = 180 - (cols * cw) / 2 + (i % cols) * (cw + 4)
    const cy = 34 + Math.floor(i / cols) * 30
    s += rec(cx, cy, cw, 22)
    s += txt(cx + cw / 2, cy + 15, unitName)
  }
  const rows = Math.ceil(n / cols)
  const bottomY = 34 + rows * 30 + 6
  s += txt(180, bottomY + 8, `每份 ${price} 元，共 ${n} 份`)
  s += brk(180 - (Math.min(n, cols) * (cw + 4)) / 2, 180 + (Math.min(n, cols) * (cw + 4)) / 2, bottomY + 18, -1)
  s += txt(180, bottomY + 32, `总价 = ${price} × ${n} = ${r1(price * n)} 元`)
  return fig(s, bottomY + 42, capText)
}

// 钱币差额图：物品 price 元，付 paid 元，找回
function moneyChange(price, paid, capText) {
  let s = rec(70, 40, 90, 46)
  s += txt(115, 68, `${price} 元`, 'wf-m')
  s += txt(115, 100, '物品价格')
  s += ln(200, 63, 240, 63) + ln(240, 63, 233, 58) + ln(240, 63, 233, 68)
  s += rec(250, 40, 70, 46)
  s += txt(285, 68, `${paid} 元`, 'wf-m')
  s += txt(285, 100, '付出的钱')
  s += brk(70, 320, 116, 1)
  s += txt(180, 134, `找回 = ${paid} − ${price} = ${r1(paid - price)} 元`)
  return fig(s, 144, capText)
}

// 长方形：标注长宽与周长/面积公式
function rectShape(l, w, mode, capText) {
  const rw = 150, rh = Math.max(56, Math.min(90, (w / l) * 150))
  const x0 = 180 - rw / 2, y0 = 34
  let s = rec(x0, y0, rw, rh)
  s += txt(180, y0 + rh / 2 + 4, `${l} 米`, 'wf-m')
  s += txt(x0 + rw / 2, y0 - 8, `宽 ${w} 米`)
  s += txt(x0 + rw + 30, y0 + rh / 2 + 4, `长 ${l} 米`)
  s += txt(180, y0 + rh + 34, mode === 'perim' ? `周长 =（${l} + ${w}）× 2 = ${r1((l + w) * 2)} 米` : `面积 = ${l} × ${w} = ${r1(l * w)} 平方米`)
  return fig(s, y0 + rh + 44, capText)
}

// 平行四边形：底 a 高 h
function paraShape(a, h, capText) {
  const x0 = 60, y0 = 92, w0 = 200, hh = Math.max(40, Math.min(64, (h / a) * 70)), skew = 34
  let s = `<path class="wf-line" fill="none" d="M${x0 + skew} ${y0 - hh} L${x0 + skew + w0} ${y0 - hh} L${x0 + w0} ${y0} L${x0} ${y0} Z"/>`
  s += `<path class="wf-thin" fill="none" d="M${x0 + skew} ${y0 - hh - 0} L${x0 + skew} ${y0}" stroke-dasharray="3 3"/>`
  s += txt(x0 + skew + w0 / 2, y0 - hh / 2, `底 ${a} 米`, 'wf-m')
  s += txt(x0 + skew - 14, y0 - hh / 2, `高 ${h} 米`)
  s += txt(180, y0 + 26, `面积 = 底 × 高 = ${a} × ${h} = ${r1(a * h)} 平方米`)
  return fig(s, y0 + 36, capText)
}

// 梯形：上底 a 下底 b 高 h
function trapShape(a, b, h, capText) {
  const y0 = 96, hh = 56, inset = 40
  const x0 = 180 - (b + 40) / 2
  let s = `<path class="wf-line" fill="none" d="M${x0 + inset} ${y0 - hh} L${x0 + inset + a} ${y0 - hh} L${x0 + b} ${y0} L${x0} ${y0} Z"/>`
  s += `<path class="wf-thin" fill="none" d="M${x0 + inset} ${y0 - hh} L${x0 + inset} ${y0}" stroke-dasharray="3 3"/>`
  s += txt(x0 + inset + a / 2, y0 - hh - 8, `上底 ${a} 米`)
  s += txt(180, y0 + 18, `下底 ${b} 米`)
  s += txt(x0 + inset - 16, y0 - hh / 2, `高 ${h} 米`)
  s += txt(180, y0 + 40, `面积 =（${a} + ${b}）× ${h} ÷ 2 = ${r1(((a + b) * h) / 2)} 平方米`)
  return fig(s, y0 + 50, capText)
}

// 三角形内角：已知两角 a b，求第三角
function triAngle(a, b, capText) {
  const x0 = 70, y0 = 96, w0 = 200
  let s = `<path class="wf-line" fill="none" d="M${x0} ${y0} L${x0 + w0} ${y0} L${x0 + w0 * 0.42} ${y0 - 62} Z"/>`
  s += txt(x0 + 26, y0 - 10, `${a}°`, 'wf-m')
  s += txt(x0 + w0 - 30, y0 - 10, `${b}°`, 'wf-m')
  s += txt(x0 + w0 * 0.42, y0 - 62, '?')
  s += txt(180, y0 + 22, `内角和 180°，第三个角 = 180° − ${a}° − ${b}° = ${180 - a - b}°`)
  return fig(s, y0 + 32, capText)
}

// 圆：半径 r 走 laps 圈
function circleShape(r, laps, capText) {
  const cx = 150, cy = 62, rr = 44
  let s = `<circle cx="${cx}" cy="${cy}" r="${rr}" class="wf-line" fill="none"/>`
  s += ln(cx, cy, cx + rr, cy, 'wf-thin')
  s += dot(cx, cy, 2.4)
  s += txt(cx + rr / 2, cy - 8, `r = ${r} 米`)
  s += txt(150, 128, `一圈周长 = 2 × 3.14 × ${r} = ${f2(2 * 3.14 * r)} 米`)
  s += txt(150, 146, `${laps} 圈 = ${f2(2 * 3.14 * r * laps)} 米`)
  return fig(s, 156, capText)
}

// 圆柱：底面半径 r 高 h（椭圆用 path 弧线表示，白名单仅 svg/circle/line/path/rect/text）
function cylinderShape(r, h, capText) {
  const cx = 130, rx = 46, ry = 13, y0 = 44, hh = Math.max(46, Math.min(74, h * 6))
  const ell = (cy) => `M${r1(cx - rx)} ${r1(cy)} A${rx} ${ry} 0 1 0 ${r1(cx + rx)} ${r1(cy)} A${rx} ${ry} 0 1 0 ${r1(cx - rx)} ${r1(cy)} Z`
  let s = `<path class="wf-line" fill="none" d="${ell(y0)}"/>`
  s += ln(cx - rx, y0, cx - rx, y0 + hh) + ln(cx + rx, y0, cx + rx, y0 + hh)
  s += `<path class="wf-line" fill="none" d="M${cx - rx} ${y0 + hh} A${rx} ${ry} 0 0 0 ${cx + rx} ${y0 + hh}"/>`
  s += txt(cx + rx + 14, y0 + hh / 2 + 4, `高 ${h} 分米`)
  s += txt(cx + rx - 10, y0 + 2, `r = ${r} 分米`)
  s += txt(150, y0 + hh + 34, `V = 3.14 × ${r} × ${r} × ${h} = ${f2(3.14 * r * r * h)}（立方分米）`)
  return fig(s, y0 + hh + 44, capText)
}

// 条形统计图：三根条
function barStat(items, vals, capText) {
  const bw = 44, gap = 34, x0 = 70, base = 96
  const maxV = Math.max(...vals)
  let s = ln(x0 - 10, base, x0 + 3 * bw + 2 * gap + 16, base)
  for (let i = 0; i < items.length; i += 1) {
    const bh = Math.max(12, (vals[i] / maxV) * 58)
    const bx = x0 + i * (bw + gap)
    s += rec(bx, base - bh, bw, bh)
    s += txt(bx + bw / 2, base - bh - 6, String(vals[i]), 'wf-m')
    s += txt(bx + bw / 2, base + 14, items[i])
  }
  return fig(s, base + 24, capText)
}

// 扇形统计图示意：两个百分比部分
function pieStat(p1, p2, capText) {
  const cx = 120, cy = 64, rr = 44
  const a1 = (p1 / 100) * 360
  const rad1 = (a1 * Math.PI) / 180 - Math.PI / 2
  const mid1 = (a1 / 2) * (Math.PI / 180) - Math.PI / 2
  let s = `<circle cx="${cx}" cy="${cy}" r="${rr}" class="wf-line" fill="none"/>`
  s += ln(cx, cy, cx + rr * Math.cos(rad1), cy + rr * Math.sin(rad1))
  s += ln(cx, cy, cx + rr * Math.cos(-Math.PI / 2), cy + rr * Math.sin(-Math.PI / 2))
  s += txt(cx + (rr / 2) * Math.cos(mid1), cy + (rr / 2) * Math.sin(mid1), `${p1}%`, 'wf-m')
  s += txt(cx + rr + 18, cy - 10, `体育 ${p1}%`)
  s += txt(cx + rr + 18, cy + 12, `艺术 ${p2}%`)
  s += txt(150, 134, `百分比差 × 总量 = 相差人数`)
  return fig(s, 144, capText)
}

// 和差线段图：两人一共 sum，甲比乙多 diff
function segSumDiff(sum, diff, capText) {
  const x0 = 60, x1 = 300
  const y1 = 44, y2 = 76
  const wBig = 200, wSmall = wBig - (diff / Math.max(1, sum - diff / 2)) * wBig * 0.4
  let s = rec(x0, y1, wBig, 20)
  s += txt(x0 + wBig / 2, y1 + 14, '小明（多）')
  s += rec(x0, y2, wSmall, 20)
  s += txt(x0 + wSmall / 2, y2 + 14, '小红')
  s += brk(x0, x0 + wBig, y1 - 10, 1) + txt(x0 + wBig / 2, y1 - 16, `一共 ${sum} 支`)
  s += brk(x0 + wSmall, x0 + wBig, y2 + 26, -1) + txt((x0 + wSmall + x0 + wBig) / 2, y2 + 40, `多 ${diff} 支`)
  s += txt(180, y2 + 62, `（和 + 差）÷ 2 = 较大数，（和 − 差）÷ 2 = 较小数`)
  return fig(s, y2 + 72, capText)
}

// 按比分配线段图：按 a:b 分
function segRatio(a, b, total, capText) {
  const x0 = 60, w0 = 240
  const wa = (w0 * a) / (a + b)
  let s = rec(x0, 40, wa, 22) + rec(x0 + wa, 40, w0 - wa, 22)
  s += txt(x0 + wa / 2, 55, `甲 ${a} 份`, 'wf-m')
  s += txt(x0 + wa + (w0 - wa) / 2, 55, `乙 ${b} 份`, 'wf-m')
  s += brk(x0, x0 + w0, 26, 1) + txt(180, 20, `一共 ${total} 个，按 ${a} : ${b} 分`)
  s += txt(180, 84, `每份 = ${total} ÷（${a} + ${b}）= ${Math.floor(total / (a + b))} 个`)
  return fig(s, 94, capText)
}

// 方程逆推线段图：原有 x，又买来 more，一共 total
function segEquation(more, total, capText) {
  const x0 = 60, w0 = 240
  const wm = (w0 * more) / Math.max(1, total)
  const wx = w0 - wm
  let s = rec(x0, 40, wx, 22) + rec(x0 + wx, 40, wm, 22)
  s += txt(x0 + wx / 2, 55, 'x（原有）', 'wf-m')
  s += txt(x0 + wx + wm / 2, 55, `买来 ${more}`, 'wf-m')
  s += brk(x0, x0 + w0, 26, 1) + txt(180, 20, `一共 ${total} 个`)
  s += txt(180, 84, `x + ${more} = ${total}，x = ${total} − ${more} = ${r1(total - more)}`)
  return fig(s, 94, capText)
}

// 鸡兔同笼假设图：heads 头 legs 腿
function assumeFig(heads, legs, capText) {
  const n = Math.min(heads, 14)
  let s = ''
  for (let i = 0; i < n; i += 1) {
    const x = rowX(i, n)
    s += dot(x, 46, 4.2, 'wf-dot-soft')
    s += ln(x, 52, x - 3, 62, 'wf-thin') + ln(x, 52, x + 3, 62, 'wf-thin')
  }
  s += txt(180, 84, `假设全是鸡：${heads} × 2 = ${heads * 2} 条腿`)
  s += txt(180, 102, `实际 ${legs} 条，少 ${legs - heads * 2} 条`)
  s += txt(180, 120, `每换 1 只兔多 2 腿，兔 = ${legs - heads * 2} ÷ 2`)
  return fig(s, 130, capText)
}

// 平均数图：三根条 + 平均线
function avgStat(vals, avg, capText) {
  const bw = 40, gap = 30, x0 = 80, base = 96
  const maxV = Math.max(...vals, avg + 6)
  let s = ln(x0 - 10, base, x0 + vals.length * bw + (vals.length - 1) * gap + 16, base)
  for (let i = 0; i < vals.length; i += 1) {
    const bh = Math.max(12, (vals[i] / maxV) * 56)
    const bx = x0 + i * (bw + gap)
    s += rec(bx, base - bh, bw, bh)
    s += txt(bx + bw / 2, base - bh - 6, String(vals[i]), 'wf-m')
    s += txt(bx + bw / 2, base + 14, `第 ${i + 1} 天`)
  }
  const ay = base - (avg / maxV) * 56
  s += `<path class="wf-thin" fill="none" d="M${x0 - 12} ${r1(ay)} L${x0 + vals.length * bw + (vals.length - 1) * gap + 10} ${r1(ay)}" stroke-dasharray="4 3"/>`
  s += txt(x0 + vals.length * bw + (vals.length - 1) * gap + 30, r1(ay) + 4, `平均 ${avg}`, 'wf-m')
  return fig(s, base + 24, capText)
}

// 条形图「格数×每格人数」：两根条对比
function barCells(per, c1, c2, capText) {
  const bw = 52, x0 = 100, base = 92
  const h1 = Math.max(14, c1 * 8), h2 = Math.max(14, c2 * 8)
  let s = ln(x0 - 14, base, x0 + 2 * bw + 40, base)
  s += rec(x0, base - h1, bw, h1) + txt(x0 + bw / 2, base - h1 - 6, `${c1} 格`, 'wf-m') + txt(x0 + bw / 2, base + 14, '唱歌')
  s += rec(x0 + bw + 40, base - h2, bw, h2) + txt(x0 + bw * 1.5 + 40, base - h2 - 6, `${c2} 格`, 'wf-m') + txt(x0 + bw * 1.5 + 40, base + 14, '跳舞')
  s += txt(180, base + 34, `1 格代表 ${per} 人，相差（${c2} − ${c1}）格`)
  return fig(s, base + 44, capText)
}

// 正方形走圈图
function squareLap(s0, laps, capText) {
  const side = 84, x0 = 180 - side / 2, y0 = 30
  let sq = rec(x0, y0, side, side)
  sq += txt(180, y0 + side / 2 + 4, `边长 ${s0} 米`, 'wf-m')
  sq += txt(180, y0 + side + 24, `一圈 = ${s0} × 4 = ${s0 * 4} 米`)
  sq += txt(180, y0 + side + 42, `${laps} 圈 = ${s0 * 4 * laps} 米`)
  return fig(sq, y0 + side + 52, capText)
}

// 线段换算图（绳子米厘米）
function ropeUnit(m, cm, capText) {
  const x0 = 50, x1 = 310, y0 = 50
  let s = ln(x0, y0, x1, y0)
  s += ln(x0, y0 - 6, x0, y0 + 6) + ln(x1, y0 - 6, x1, y0 + 6)
  s += txt(180, y0 - 14, `全长 ${m} 米 ${cm} 厘米`)
  s += txt(180, y0 + 26, `= ${m * 100 + cm} 厘米`)
  s += txt(180, y0 + 50, `用去 ${cm} 厘米后还剩 ${m * 100} 厘米 = ${m} 米`)
  return fig(s, y0 + 60, capText)
}

// 正方体切割图：棱长 a 切两半增加两个面
function cubeCut(a, capText) {
  const x0 = 100, y0 = 30, sz = 76
  let s = rec(x0, y0, sz, sz)
  s += ln(x0 + sz / 2, y0, x0 + sz / 2, y0 + sz, 'wf-thin')
  s += txt(x0 + sz / 2 + 22, y0 + sz / 2 + 4, '切面', 'wf-t')
  s += txt(180, y0 + sz + 24, `棱长 ${a} 分米，切开后增加左右 2 个面`)
  s += txt(180, y0 + sz + 42, `增加 ${a} × ${a} × 2 = ${a * a * 2} 平方分米`)
  return fig(s, y0 + sz + 52, capText)
}

// 摸球可能性图：三种球按数量排
function ballsFig(red, blue, yellow, capText) {
  const data = [['红', red], ['蓝', blue], ['黄', yellow]].sort((x, y) => y[1] - x[1])
  let s = ''
  data.forEach(([name, n], i) => {
    const cx = 90 + i * 90
    const cnt = Math.min(n, 5)
    for (let k = 0; k < cnt; k += 1) s += dot(cx + k * 14 - (cnt - 1) * 7, 52, 6, 'wf-dot-soft')
    s += txt(cx, 80, `${name}球 ${n} 个`, 'wf-m')
  })
  s += txt(180, 112, `个数最多的可能性最大，个数最少的可能性最小`)
  return fig(s, 122, capText)
}

// 折线统计图：两点趋势（周一→周五）
function lineTrend(v1, v2, capText) {
  const x1 = 80, x2 = 280, base = 96
  const span = 56
  const y1 = base - span * 0.3
  const y2 = base - span * (v2 > v1 ? 1 : -0.3) - (v2 > v1 ? 0 : span * 0.3)
  const yv1 = base - 24, yv2 = base - 24 - Math.max(10, Math.min(60, Math.abs(v2 - v1) * 4))
  let s = ln(60, base, 300, base)
  s += dot(x1, yv1, 4) + dot(x2, yv2, 4)
  s += `<path class="wf-line" fill="none" d="M${x1} ${r1(yv1)} L${x2} ${r1(yv2)}"/>`
  s += txt(x1, yv1 - 10, `${v1} 个`, 'wf-m') + txt(x1, base + 14, '周一')
  s += txt(x2, yv2 - 10, `${v2} 个`, 'wf-m') + txt(x2, base + 14, '周五')
  const up = v2 > v1
  s += txt(180, base + 36, up ? `呈上升趋势，变化 ${v2} − ${v1} = ${v2 - v1} 个` : `呈下降趋势，变化 ${v1} − ${v2} = ${v1 - v2} 个`)
  return fig(s, base + 46, capText)
}

// 价格折扣条图：原价与现价对比
function priceCut(price, rate, capText) {
  const w0 = 190
  const wNow = (w0 * rate) / 100
  let s = rec(70, 38, w0, 22)
  s += txt(70 + w0 / 2, 53, `原价 ${price} 元`, 'wf-m')
  s += rec(70, 76, wNow, 22)
  s += txt(70 + wNow / 2, 91, `现价 ${r1(price * rate / 100)} 元`, 'wf-m')
  s += brk(70 + wNow, 70 + w0, 106, -1) + txt((70 + wNow + 70 + w0) / 2, 120, `降低的 ${100 - rate}%（${r1(price * (100 - rate) / 100)} 元）`)
  s += txt(180, 144, `现价 = 原价 × ${rate / 100} = ${r1(price * rate / 100)} 元`)
  return fig(s, 154, capText)
}

// 正方体面数图：一个 6 面，n 个
function cubeFaces(n, capText) {
  const sz = 52
  const cnt = Math.min(n, 4)
  let s = ''
  for (let i = 0; i < cnt; i += 1) {
    const x0 = 180 - (cnt * (sz + 14)) / 2 + i * (sz + 14)
    s += rec(x0, 36, sz, sz)
    s += txt(x0 + sz / 2, 36 + sz / 2 + 4, '6 面', 'wf-m')
  }
  s += txt(180, 36 + sz + 26, `每个正方体 6 个面，${n} 个就是 6 × ${n} = ${6 * n} 个面`)
  return fig(s, 36 + sz + 36, capText)
}

// 装满余数分组图（盒阵：每盒一行 d 格，动态每行盒数，剩余点画在盒阵下方）
function groupRemain(n, d, capText) {
  const full = Math.floor(n / d), rem = n % d
  const showBoxes = Math.min(full, 6)
  const bw = Math.min(d * 14 + 10, 100)
  const perRow = Math.max(1, Math.min(3, Math.floor(336 / (bw + 12))))
  const rows = Math.ceil(showBoxes / perRow)
  let s = ''
  for (let g = 0; g < showBoxes; g += 1) {
    const r = Math.floor(g / perRow), c = g % perRow
    const rowN = Math.min(perRow, showBoxes - r * perRow)
    const gx = 180 - (rowN * (bw + 12) - 12) / 2 + c * (bw + 12)
    const gy = 34 + r * 40
    s += rec(gx, gy, bw, 28)
    for (let k = 0; k < d; k += 1) s += dot(gx + 10 + k * 14, gy + 14, 4, 'wf-dot-soft')
    s += txt(gx + bw / 2, gy + 40, `第 ${g + 1} 盒`, 'wf-s')
  }
  // 剩余的点单独一行画在下方
  let remRowY = 34 + rows * 40 + 6
  if (rem > 0) {
    const rStart = 180 - (Math.min(rem, 8) * 14) / 2
    for (let k = 0; k < Math.min(rem, 8); k += 1) s += dot(rStart + k * 14, remRowY + 10, 4.5, 'wf-dot')
    s += txt(rStart + Math.min(rem, 8) * 14 + 14, remRowY + 14, `剩 ${rem} 个`, 'wf-s', 'start')
    remRowY += 24
  }
  const bottomY = remRowY + 14
  s += txt(180, bottomY, `${n} ÷ ${d} = ${full}（盒）……${rem}（个）`)
  s += txt(180, bottomY + 18, `装满 ${full} 盒，还剩 ${rem} 个${rem === 0 ? '（正好装完）' : '，不满一盒'}`)
  return fig(s, bottomY + 28, capText)
}

// 租船进一法图（船阵：动态每行船数；rem=0 时正好坐满不进一）
function rentBoat(n, cap, capText) {
  const full = Math.floor(n / cap), rem = n - full * cap
  const need = rem > 0 ? full + 1 : full
  const showBoats = Math.min(need, 6)
  const bw = Math.min(cap * 24 + 10, 110)
  const perRow = Math.max(1, Math.min(3, Math.floor(336 / (bw + 14))))
  const rows = Math.ceil(showBoats / perRow)
  let s = ''
  for (let g = 0; g < showBoats; g += 1) {
    const r = Math.floor(g / perRow), c = g % perRow
    const rowN = Math.min(perRow, showBoats - r * perRow)
    const gx = 180 - (rowN * (bw + 14) - 14) / 2 + c * (bw + 14)
    const gy = 34 + r * 42
    s += rec(gx, gy, bw, 30)
    const seats = g < full ? cap : rem
    for (let k = 0; k < Math.min(seats, cap); k += 1) {
      s += dot(gx + 12 + k * 24, gy + 15, 5, g < full ? 'wf-dot-soft' : 'wf-dot')
    }
    s += txt(gx + bw / 2, gy + 43, `第 ${g + 1} 条`, 'wf-s')
  }
  const bottomY = 34 + rows * 42 + 16
  s += txt(180, bottomY, `${n} ÷ ${cap} = ${full}（条）……${rem}（人）`)
  s += txt(180, bottomY + 18, rem > 0 ? `剩 ${rem} 人也要坐船，至少租 ${need} 条（进一法）` : `正好坐满 ${full} 条船`)
  return fig(s, bottomY + 28, capText)
}

// 植树两端都栽图
function treeLine(len, gap, capText) {
  const k = Math.min(Math.floor(len / gap) + 1, 15)
  let s = ln(50, 56, 310, 56)
  for (let i = 0; i < k; i += 1) {
    const x = 50 + ((310 - 50) * i) / (k - 1)
    s += `<path class="wf-fill" d="M${r1(x)} ${r1(42)} L${r1(x + 4)} ${r1(50)} L${r1(x - 4)} ${r1(50)} Z"/>` + ln(x, 50, x, 56)
  }
  s += brk(50, 310, 76, -1) + txt(180, 92, `${len} 米，每 ${gap} 米一棵，${Math.floor(len / gap)} 个间隔`)
  s += txt(180, 110, `两端都栽：棵数 = 间隔数 + 1 = ${Math.floor(len / gap) + 1}`)
  return fig(s, 120, capText)
}

// 组装 explain 的便捷函数
function mk(idea, steps, figure) {
  return { idea, steps, figure: figure || null }
}

// ---------------- 情境匹配表 ----------------
// 每条：[matcher(q) → explain | null]，按顺序首个命中生效。
// matcher 里数字从 stem 提取，提取失败返回 null（不挂 explain）。
const RULES = [
  // —— 一年级 ——
  [(q) => /有 (\d+) 个\S+，又买来 (\d+) 个/.test(q.stem) && /一共/.test(q.stem), (q) => {
    const [a, b] = nums(q.stem)
    return mk('「又买来」表示增加，把原来的和买来的合起来，用加法。',
      [{ title: '原来的 + 买来的 = 一共的', expr: `${a} + ${b} = ${a + b}（个）` }],
      dotsMixed(a, b, `又买来 ${b} 个`, `一共 ${a + b} 个`, `合并图：原有 ${a} 个（空心），又买来 ${b} 个（实心），合起来是 ${a + b} 个。`))
  }],
  [(q) => /原有 (\d+) 个\S+，分给同学 (\d+) 个/.test(q.stem), (q) => {
    const [a, b] = nums(q.stem)
    return mk('「分给」表示减少，从总数里去掉一部分，用减法。',
      [{ title: '原有的 − 分掉的 = 剩下的', expr: `${a} − ${b} = ${a - b}（个）` }],
      dotsMixed(a - b, b, `分给同学 ${b} 个`, `还剩 ${a - b} 个`, `减去图：原有 ${a} 个，划掉右边分走的 ${b} 个，剩下 ${a - b} 个。`))
  }],
  [(q) => /桌上原来有 (\d+) 个\S+，先放上 (\d+) 个，又拿走 (\d+) 个/.test(q.stem), (q) => {
    const [a, b, c] = nums(q.stem)
    return mk('按事情发生的顺序算：先加上放上的，再减去拿走的。',
      [
        { title: `先放上 ${b} 个后的数量`, expr: `${a} + ${b} = ${a + b}（个）` },
        { title: `再拿走 ${c} 个后剩下的`, expr: `${a + b} − ${c} = ${a + b - c}（个）` },
      ],
      dotsMixed(a, b, `又放上 ${b} 个`, `拿走 ${c} 个后剩 ${a + b - c} 个`, `变化图：原有 ${a} 个，放上 ${b} 个变 ${a + b} 个，再拿走 ${c} 个剩 ${a + b - c} 个。`))
  }],
  [(q) => /车上原有 (\d+) 人|车上有 (\d+) 人/.test(q.stem) && /上来|下去/.test(q.stem), (q) => {
    const [n0, up, down] = nums(q.stem)
    const st = []
    st.push({ title: '到站后先上车的人数', expr: `${n0} + ${up} = ${n0 + up}（人）` })
    st.push({ title: '再减去下车的人数', expr: `${n0 + up} − ${down} = ${n0 + up - down}（人）` })
    return mk('上车人数增加用加法，下车人数减少用减法，按顺序两步算。', st,
      dotsMixed(n0, up, `上来 ${up} 人`, `下去 ${down} 人后剩 ${n0 + up - down} 人`, `乘车图：车上原有 ${n0} 人，上来 ${up} 人变 ${n0 + up} 人，下去 ${down} 人后剩 ${n0 + up - down} 人。`))
  }],
  [(q) => /买一个\S+花了 (\d+) 元，付了 (\d+) 元/.test(q.stem), (q) => {
    const [price, paid] = nums(q.stem)
    return mk('付出的钱比物品价格多出的部分就是找回的钱。',
      [{ title: '找回 = 付出 − 花掉', expr: `${paid} − ${price} = ${paid - price}（元）` }],
      moneyChange(price, paid, `找零图：物品 ${price} 元，付出 ${paid} 元，找回 ${paid - price} 元。`))
  }],
  [(q) => /搭一个正方体模型用了 (\d+) 块小积木，搭好后还多出 (\d+) 块/.test(q.stem), (q) => {
    const [a, b] = nums(q.stem)
    return mk('用掉的积木和多出来的积木合起来就是总积木数。',
      [{ title: '用掉的 + 多出的 = 一共的', expr: `${a} + ${b} = ${a + b}（块）` }],
      dotsMixed(a, b, `还多出 ${b} 块`, `一共 ${a + b} 块`, `合并图：搭模型用 ${a} 块（空心），还多出 ${b} 块（实心），一共 ${a + b} 块。`))
  }],
  // —— 二年级 ——
  [(q) => /把\S*摆成 (\d+) 行，每行 (\d+) 个/.test(q.stem), (q) => {
    const [rows, per] = nums(q.stem)
    const total = rows * per
    return mk('一共有几行、每行几个，就是求几个几相加，用乘法。',
      [
        { title: '乘法求总数（几个几）', expr: `${rows} × ${per} = ${total}（个）` },
      ],
      gridGroup(total, per, `阵列图：${rows} 行、每行 ${per} 个，共 ${total} 个，即 ${rows} × ${per}。`))
  }],
  [(q) => /有 (\d+) 个\S+，每 (\d+) 个装一袋，可以装几袋/.test(q.stem), (q) => {
    const [n, d] = nums(q.stem)
    return mk('平均分装：看总数里有多少个「每袋个数」，用除法。',
      [{ title: '总数 ÷ 每袋个数 = 袋数', expr: `${n} ÷ ${d} = ${Math.floor(n / d)}（袋）${n % d ? `……${n % d}（个）` : ''}` }],
      gridGroup(n, d, `分装图：${n} 个按每 ${d} 个一份，可以装 ${Math.floor(n / d)} 袋${n % d ? `，余 ${n % d} 个` : ''}。`))
  }],
  [(q) => /有 (\d+) 个\S+，每 (\d+) 个装一盒，最多能装满几盒/.test(q.stem), (q) => {
    const [n, d] = nums(q.stem)
    const full = Math.floor(n / d), rem = n % d
    return mk('装满的盒数看商，剩下的不够装一盒，只能空着（去尾法）。',
      [
        { title: '看总数里有多少个每盒个数', expr: `${n} ÷ ${d} = ${full}（盒）……${rem}（个）` },
        { title: '剩下的不够装满一盒，舍去', expr: `最多装满 ${full} 盒，还剩 ${rem} 个` },
      ],
      groupRemain(n, d, `装盒图：每 ${d} 个装一盒，装满 ${full} 盒，剩下 ${rem} 个不满一盒。`))
  }],
  [(q) => /的绳子长 (\d+) 米 (\d+) 厘米，用去 (\d+) 厘米/.test(q.stem), (q) => {
    const [m, cm] = nums(q.stem)
    return mk('单位不同先统一：把米换成厘米再相减。',
      [
        { title: '统一单位：米换厘米', expr: `${m} 米 = ${m * 100} 厘米，全长 ${m * 100 + cm} 厘米` },
        { title: '用去 cm 厘米后剩下', expr: `${m * 100 + cm} − ${cm} = ${m * 100}（厘米）` },
      ],
      ropeUnit(m, cm, `换算图：${m} 米 ${cm} 厘米 = ${m * 100 + cm} 厘米，用去 ${cm} 厘米剩 ${m * 100} 厘米。`))
  }],
  [(q) => /妈妈买了 (\d+) 个橘子，吃了 (\d+) 个，剩下的每天吃 (\d+) 个/.test(q.stem), (q) => {
    const [n, m, d] = nums(q.stem)
    const left = n - m
    return mk('先算剩下多少，再算剩下的能吃几天（两次平均分）。',
      [
        { title: '先算剩下的个数', expr: `${n} − ${m} = ${left}（个）` },
        { title: '再算可以吃的天数', expr: `${left} ÷ ${d} = ${Math.floor(left / d)}（天）${left % d ? `……${left % d}（个）` : ''}` },
      ],
      null)
  }],
  // —— 三年级 ——
  [(q) => /买了 (\d+) 盒\S+，每盒 (\d+) 元/.test(q.stem), (q) => {
    const [n, price] = nums(q.stem)
    return mk('总价 = 单价 × 数量，每盒的钱乘盒数。',
      [{ title: '单价 × 数量 = 总价', expr: `${price} × ${n} = ${price * n}（元）` }],
      groupPrice(n, price, '一盒', `总价图：每盒 ${price} 元，共 ${n} 盒，总价 ${price * n} 元。`))
  }],
  [(q) => /一块长方形菜地长 (\d+) 米、宽 (\d+) 米，围一圈/.test(q.stem), (q) => {
    const [l, w] = nums(q.stem)
    return mk('围一圈篱笆的长度就是长方形的周长。',
      [{ title: '周长 =（长 + 宽）× 2', expr: `（${l} + ${w}）× 2 = ${(l + w) * 2}（米）` }],
      rectShape(l, w, 'perim', `周长图：长 ${l} 米、宽 ${w} 米的长方形，围一圈是（${l} + ${w}）× 2 = ${(l + w) * 2} 米。`))
  }],
  [(q) => /有 (\d+) 个\S+，用掉 (\d+) 个后，把剩下的平均放进 (\d+) 个盒子/.test(q.stem), (q) => {
    const [total, used, per] = nums(q.stem)
    const left = total - used
    return mk('先减去用掉的，再把剩下的平均分，两步分开算。',
      [
        { title: '先算剩下的个数', expr: `${total} − ${used} = ${left}（个）` },
        { title: '再平均分到每盒', expr: `${left} ÷ ${per} = ${Math.floor(left / per)}（个）……${left % per}（个）` },
      ],
      gridGroup(left, per, `两步图：${total} 个用掉 ${used} 个剩 ${left} 个，平均放进 ${per} 个盒子每盒 ${Math.floor(left / per)} 个余 ${left % per} 个。`))
  }],
  [(q) => /一个正方形花坛边长 (\d+) 米，绕它走两圈/.test(q.stem), (q) => {
    const [s0] = nums(q.stem)
    return mk('先算一圈的长度（边长 × 4），再乘圈数。',
      [
        { title: '一圈的长度', expr: `${s0} × 4 = ${s0 * 4}（米）` },
        { title: '两圈的长度', expr: `${s0 * 4} × 2 = ${s0 * 8}（米）` },
      ],
      squareLap(s0, 2, `正方形图：边长 ${s0} 米，一圈 ${s0 * 4} 米，两圈 ${s0 * 8} 米。`))
  }],
  // —— 四年级 ——
  [(q) => /买了 (\d+) 箱\S+，每箱 (\d+) 个/.test(q.stem), (q) => {
    const [b, a] = nums(q.stem)
    return mk('每箱个数 × 箱数 = 总个数（几个几用乘法）。',
      [{ title: '每箱个数 × 箱数', expr: `${a} × ${b} = ${a * b}（个）` }],
      groupPrice(b, a, '一箱', `分组图：每箱 ${a} 个，共 ${b} 箱，一共 ${a * b} 个。`))
  }],
  [(q) => /把 (\d+) 个\S+平均装进 (\d+) 个盒子，每盒装多少个/.test(q.stem), (q) => {
    const [total, b] = nums(q.stem)
    return mk('把总数平均分成几份，求每份是多少，用除法。',
      [{ title: '总数 ÷ 份数 = 每份数', expr: `${total} ÷ ${b} = ${Math.floor(total / b)}（个）${total % b ? `……${total % b}（个）` : ''}` }],
      gridGroup(total, Math.ceil(total / b), `均分图：${total} 个平均装进 ${b} 个盒子，每盒 ${Math.floor(total / b)} 个。`))
  }],
  [(q) => /两个内角分别是 (\d+)° 和 (\d+)°，第三个内角/.test(q.stem), (q) => {
    const [a, b] = nums(q.stem)
    return mk('三角形三个内角的和是 180°，用 180° 减去两个已知角。',
      [{ title: '180° − 两个已知角', expr: `180° − ${a}° − ${b}° = ${180 - a - b}°` }],
      triAngle(a, b, `内角和图：三角形三个内角和为 180°，已知 ${a}° 和 ${b}°，第三个角是 ${180 - a - b}°。`))
  }],
  [(q) => /买书花了 ([\d.]+) 元，买本子花了 ([\d.]+) 元/.test(q.stem), (q) => {
    const [x, y] = nums(q.stem)
    return mk('两部分钱合起来就是总花费，用加法（注意小数点对齐）。',
      [{ title: '书钱 + 本子钱', expr: `${x} + ${y} = ${r1(x + y)}（元）` }],
      null)
  }],
  [(q) => /有 (\d+) 名同学去划船，每条船最多坐 (\d+) 人/.test(q.stem), (q) => {
    const [n, cap] = nums(q.stem)
    const full = Math.floor(n / cap), rem = n - full * cap
    const need = rem > 0 ? full + 1 : full
    const steps = [
      { title: '能坐满几条船', expr: `${n} ÷ ${cap} = ${full}（条）${rem ? `……${rem}（人）` : ''}` },
    ]
    if (rem > 0) {
      steps.push({ title: '剩下的人也要一条船（进一法）', expr: `${full} + 1 = ${need}（条）` })
    } else {
      steps.push({ title: '正好坐满，不需要多租', expr: `至少租 ${need} 条` })
    }
    const capTxt = rem > 0
      ? `租船图：每船坐 ${cap} 人，坐满 ${full} 条后剩 ${rem} 人，也要租一条，至少 ${need} 条。`
      : `租船图：每船坐 ${cap} 人，${n} 人正好坐满 ${full} 条船。`
    return mk('算出坐满的船数后，剩下的人也要坐一条船（进一法）；正好坐满就不必多租。', steps,
      rentBoat(n, cap, capTxt))
  }],
  [(q) => /在一条 (\d+) 米长的小路一边植树，每 (\d+) 米栽一棵/.test(q.stem), (q) => {
    const [len, gap] = nums(q.stem)
    const seg = Math.floor(len / gap)
    return mk('先算间隔数（路长 ÷ 间隔长），两端都栽时棵数比间隔数多 1。',
      [
        { title: '间隔数', expr: `${len} ÷ ${gap} = ${seg}（个）` },
        { title: '两端都栽：棵数 = 间隔 + 1', expr: `${seg} + 1 = ${seg + 1}（棵）` },
      ],
      treeLine(len, gap, `植树图：${len} 米小路每 ${gap} 米一段共 ${seg} 个间隔，两端都栽要 ${seg + 1} 棵。`))
  }],
  // —— 五年级 ——
  [(q) => /平行四边形草地底 (\d+) 米、高 (\d+) 米/.test(q.stem), (q) => {
    const [a, h] = nums(q.stem)
    return mk('平行四边形面积 = 底 × 高（沿高垂直量）。',
      [{ title: '底 × 高', expr: `${a} × ${h} = ${a * h}（平方米）` }],
      paraShape(a, h, `平行四边形图：底 ${a} 米、高 ${h} 米，面积 ${a * h} 平方米。`))
  }],
  [(q) => /买了 (\d+) 份\S+，每份 (\d+(?:\.\d+)?) 元/.test(q.stem), (q) => {
    const [n, price] = nums(q.stem)
    return mk('总价 = 单价 × 数量；单价带小数时按小数乘法算。',
      [{ title: '单价 × 数量 = 总价', expr: `${price} × ${n} = ${r1(price * n)}（元）` }],
      groupPrice(n, price, '一份', `价格图：每份 ${price} 元，共 ${n} 份，总价 ${r1(price * n)} 元。`))
  }],
  [(q) => /原有 (\d+) 个\S+，妈妈又买来 (\d+) 个后一共有 (\d+) 个/.test(q.stem), (q) => {
    const [x, more, total] = nums(q.stem)
    return mk('把原来的数量设为 x，按题意列出方程再解。',
      [
        { title: '列方程', expr: `x + ${more} = ${total}` },
        { title: '解方程（等式两边同减 more）', expr: `x = ${total} − ${more} = ${x}` },
      ],
      segEquation(more, total, `线段图：x（原有）+ 买来 ${more} 个 = 一共 ${total} 个，解得 x = ${x}。`))
  }],
  [(q) => /梯形菜地，上底 (\d+) 米、下底 (\d+) 米、高 (\d+) 米/.test(q.stem), (q) => {
    const [a, b, h] = nums(q.stem)
    return mk('梯形面积 =（上底 + 下底）× 高 ÷ 2。',
      [{ title: '（上底 + 下底）× 高 ÷ 2', expr: `（${a} + ${b}）× ${h} ÷ 2 = ${r1(((a + b) * h) / 2)}（平方米）` }],
      trapShape(a, b, h, `梯形图：上底 ${a} 米、下底 ${b} 米、高 ${h} 米，面积 ${r1(((a + b) * h) / 2)} 平方米。`))
  }],
  [(q) => /小明和小红一共有 (\d+) 支铅笔，小明比小红多 (\d+) 支/.test(q.stem), (q) => {
    const [sum, diff] = nums(q.stem)
    const big = Math.floor((sum + diff) / 2), small = sum - big
    return mk('和差问题：较大数 =（和 + 差）÷ 2，较小数 = 和 − 较大数。',
      [
        { title: '较大数（小明）', expr: `（${sum} + ${diff}）÷ 2 = ${big}（支）` },
        { title: '较小数（小红）', expr: `${sum} − ${big} = ${small}（支）` },
      ],
      segSumDiff(sum, diff, `线段图：两人共 ${sum} 支，小明多 ${diff} 支，用（和 + 差）÷ 2 求出小明 ${big} 支。`))
  }],
  [(q) => /笼子里鸡和兔共 (\d+) 个头、(\d+) 条腿/.test(q.stem), (q) => {
    const [heads, legs] = nums(q.stem)
    const rabbit = Math.floor((legs - heads * 2) / 2), chicken = heads - rabbit
    return mk('假设法：假设全是鸡算出腿数，与实际腿数的差除以 2 就是兔的只数。',
      [
        { title: '假设全是鸡的腿数', expr: `${heads} × 2 = ${heads * 2}（条）` },
        { title: '比实际少的腿数', expr: `${legs} − ${heads * 2} = ${legs - heads * 2}（条）` },
        { title: '兔的数量（每换一只多 2 腿）', expr: `（${legs} − ${heads * 2}）÷ 2 = ${rabbit}（只）` },
        { title: '鸡的数量', expr: `${heads} − ${rabbit} = ${chicken}（只）` },
      ],
      assumeFig(heads, legs, `假设图：${heads} 只都按 2 条腿算是 ${heads * 2} 条，比实际 ${legs} 条少 ${legs - heads * 2} 条，每换一只兔多 2 腿，兔 ${rabbit} 只、鸡 ${chicken} 只。`))
  }],
  [(q) => /三天最高气温分别是 (\d+) 度、(\d+) 度、(\d+) 度/.test(q.stem), (q) => {
    const [a, b, c] = nums(q.stem)
    const avg = r1((a + b + c) / 3)
    return mk('平均数 = 总数 ÷ 个数：先求三天气温总和，再除以 3。',
      [
        { title: '三天气温总和', expr: `${a} + ${b} + ${c} = ${a + b + c}（度）` },
        { title: '平均气温', expr: `${a + b + c} ÷ 3 = ${avg}（度）` },
      ],
      avgStat([a, b, c], avg, `平均线图：三天 ${a}、${b}、${c} 度，平均气温 ${avg} 度（虚线为平均水平）。`))
  }],
  [(q) => /条形统计图中 1 格代表 (\d+) 人，喜欢唱歌的画了 (\d+) 格，喜欢跳舞的画了 (\d+) 格/.test(q.stem), (q) => {
    const m = q.stem.match(/1 格代表 (\d+) 人，喜欢唱歌的画了 (\d+) 格，喜欢跳舞的画了 (\d+) 格/)
    const per = +m[1], c1 = +m[2], c2 = +m[3]
    return mk('先按「每格人数 × 格数」算出各项目人数，再求差。',
      [
        { title: '唱歌与跳舞的人数', expr: `${per} × ${c1} = ${per * c1}（人），${per} × ${c2} = ${per * c2}（人）` },
        { title: '相差人数', expr: `${per * c2} − ${per * c1} = ${per * (c2 - c1)}（人）` },
      ],
      barCells(per, c1, c2, `条形图：唱歌 ${c1} 格、跳舞 ${c2} 格，1 格 ${per} 人，跳舞比唱歌多 ${per * (c2 - c1)} 人。`))
  }],
  // —— 六年级 ——
  [(q) => /标价 (\d+) 元的衣服.*打(\d+)折/.test(q.stem) || /一件衣服标价 (\d+) 元.*打(\d+) 折/.test(q.stem), (q) => {
    const [price, rate] = nums(q.stem)
    return mk('打几折就是按原价的十分之几出售：原价 × 折数/10。',
      [{ title: '原价 × 折扣', expr: `${price} × ${rate / 10} = ${r1(price * rate / 10)}（元）` }],
      null)
  }],
  [(q) => /圆形花坛半径 (\d+) 米，绕花坛走 (\d+) 圈/.test(q.stem), (q) => {
    const [r, laps] = nums(q.stem)
    return mk('先算一圈的周长（2πr），再乘圈数。',
      [
        { title: '一圈的周长', expr: `2 × 3.14 × ${r} = ${f2(2 * 3.14 * r)}（米）` },
        { title: `${laps} 圈的总长`, expr: `${f2(2 * 3.14 * r)} × ${laps} = ${f2(2 * 3.14 * r * laps)}（米）` },
      ],
      circleShape(r, laps, `圆形花坛图：半径 ${r} 米，周长 ${f2(2 * 3.14 * r)} 米，走 ${laps} 圈共 ${f2(2 * 3.14 * r * laps)} 米。`))
  }],
  [(q) => /按 (\d+) : (\d+) 分给甲、乙/.test(q.stem), (q) => {
    // 题干形如「把 25 个篮球按 3 : 2 分给甲、乙两个班…」或「阳阳有 33 个橘子，按 2 : 1 分给甲、乙两人…」；
    // nums 全局提取会把 total 当作比例首项，必须用捕获组区分
    const m = q.stem.match(/(\d+) 个\S+?，?按 (\d+) : (\d+) 分给甲、乙/)
    if (!m) return null
    const total = +m[1], a = +m[2], b = +m[3]
    const per = (a + b) > 0 ? total / (a + b) : 0
    return mk('按比分配：先求总份数，再求每份的量，最后乘各自的份数。',
      [
        { title: '总份数', expr: `${a} + ${b} = ${a + b}（份）` },
        { title: '每份的量', expr: `${total} ÷ ${a + b} = ${r1(per)}（个）` },
        { title: '甲、乙各得', expr: `${r1(per)} × ${a} = ${r1(per * a)}（个），${r1(per)} × ${b} = ${r1(per * b)}（个）` },
      ],
      segRatio(a, b, total, `线段图：${total} 个按 ${a} : ${b} 分，共 ${a + b} 份，每份 ${r1(per)} 个。`))
  }],
  [(q) => /圆柱形水桶底面半径 (\d+) 分米、高 (\d+) 分米/.test(q.stem), (q) => {
    const [r, h] = nums(q.stem)
    return mk('圆柱体积 = 底面积 × 高 = πr² × h。',
      [
        { title: '底面积', expr: `3.14 × ${r} × ${r} = ${f2(3.14 * r * r)}（平方分米）` },
        { title: '体积（容积）', expr: `${f2(3.14 * r * r)} × ${h} = ${f2(3.14 * r * r * h)}（立方分米）` },
      ],
      cylinderShape(r, h, `圆柱图：底面半径 ${r} 分米、高 ${h} 分米，容积 ${f2(3.14 * r * r * h)} 立方分米。`))
  }],
  [(q) => /把一个棱长 (\d+) 分米的正方体切成两个相同的长方体/.test(q.stem), (q) => {
    const [a] = nums(q.stem)
    return mk('切一刀增加两个切面，每个切面都是棱长 a 的正方形。',
      [{ title: '新增两个正方形切面', expr: `${a} × ${a} × 2 = ${a * a * 2}（平方分米）` }],
      cubeCut(a, `切割图：棱长 ${a} 分米的正方体从中间切开，增加 2 个 ${a} × ${a} 的面，共 ${a * a * 2} 平方分米。`))
  }],
  [(q) => /参加课后服务，其中体育类占 (\d+)%、艺术类占 (\d+)%/.test(q.stem), (q) => {
    const [total, p1, p2] = nums(q.stem)
    return mk('先求两个百分比的差，再用总量乘百分比差。',
      [
        { title: '百分比差', expr: `${p1}% − ${p2}% = ${p1 - p2}%` },
        { title: '相差人数', expr: `${total} × ${p1 - p2}% = ${r1((total * (p1 - p2)) / 100)}（人）` },
      ],
      pieStat(p1, p2, `扇形图：体育占 ${p1}%、艺术占 ${p2}%，相差 ${p1 - p2}%，总量 ${total} 人相差 ${r1((total * (p1 - p2)) / 100)} 人。`))
  }],
  [(q) => /果园里有 (\d+) 行苹果树，每行 (\d+) 棵/.test(q.stem), (q) => {
    const [rows, m] = nums(q.stem)
    return mk('先算苹果树总棵数（行数 × 每行棵数），再与梨树比多少。',
      [
        { title: '苹果树总数', expr: `${m} × ${rows} = ${m * rows}（棵）` },
        { title: '苹果树比梨树多', expr: `${m * rows} − 5 = ${m * rows - 5}（棵）` },
      ],
      null)
  }],
  [(q) => /盒子里有 (\d+) 个红球、(\d+) 个蓝球、(\d+) 个黄球/.test(q.stem), (q) => {
    const [red, blue, yellow] = nums(q.stem)
    return mk('数量越多的球摸到的可能性越大，数量越少的可能性越小。',
      [{ title: '比较三种球的数量', expr: `按个数从多到少排列后直接比较` }],
      ballsFig(red, blue, yellow, `球图：红球 ${red} 个、蓝球 ${blue} 个、黄球 ${yellow} 个，个数最多的可能性最大。`))
  }],
  [(q) => /一个正方体有 6 个面，(\d+) 个正方体一共有多少个面/.test(q.stem), (q) => {
    const n = +q.stem.match(/，(\d+) 个正方体/)[1]
    return mk('每个正方体都有 6 个面，求几个正方体的总面数就是求几个 6，用乘法。',
      [{ title: '个数 × 每个的面数', expr: `${n} × 6 = ${n * 6}（个）` }],
      cubeFaces(n, `面数图：每个正方体 6 个面，${n} 个正方体共 ${n * 6} 个面。`))
  }],
  [(q) => /记录了一周借书情况：故事书 (\d+) 本、科普书 (\d+) 本、漫画书 (\d+) 本/.test(q.stem), (q) => {
    const m = q.stem.match(/故事书 (\d+) 本、科普书 (\d+) 本、漫画书 (\d+) 本/)
    const [a, b, c] = [+m[1], +m[2], +m[3]]
    return mk('求一周借书总数，把三类书的本数全部相加。',
      [{ title: '三类书相加', expr: `${a} + ${b} + ${c} = ${a + b + c}（本）` }],
      barStat(['故事', '科普', '漫画'], [a, b, c], `条形图：故事书 ${a} 本、科普书 ${b} 本、漫画书 ${c} 本，一共 ${a + b + c} 本。`))
  }],
  [(q) => /折线统计图记录.*周一 (\d+) 个，周五 (\d+) 个/.test(q.stem), (q) => {
    const [d1, d2] = nums(q.stem)
    const up = d2 > d1
    return mk('看折线的走势判断上升还是下降，变化量用两点数据相减。',
      [{ title: up ? '上升，变化量' : '下降，变化量', expr: up ? `${d2} − ${d1} = ${d2 - d1}（个）` : `${d1} − ${d2} = ${d1 - d2}（个）` }],
      lineTrend(d1, d2, `折线图：周一 ${d1} 个到周五 ${d2} 个，${up ? '上升' : '下降'} ${Math.abs(d2 - d1)} 个。`))
  }],
  [(q) => /原价 (\d+) 元，商场搞活动降价 (\d+)%/.test(q.stem), (q) => {
    const [price, cut] = nums(q.stem)
    return mk('降价的部分是原价的百分之几，现价 = 原价 ×（1 − 降幅）。',
      [
        { title: '现价占原价的比例', expr: `1 − ${cut}% = ${r1(1 - cut / 100)}` },
        { title: '现价', expr: `${price} × ${r1(1 - cut / 100)} = ${r1(price * (1 - cut / 100))}（元）` },
      ],
      priceCut(price, 100 - cut, `价格图：原价 ${price} 元降 ${cut}%，现价是原价的 ${r1(1 - cut / 100)}，即 ${r1(price * (1 - cut / 100))} 元。`))
  }],
  [(q) => /标价 (\d+) 元.*打\s*(\d+)\s*折/.test(q.stem), (q) => {
    const [price, rate] = nums(q.stem)
    return mk('打几折就是按原价的十分之几出售：原价 × 折数/10。',
      [{ title: '原价 × 折扣', expr: `${price} × ${rate / 10} = ${r1(price * rate / 10)}（元）` }],
      priceCut(price, rate * 10, `折扣图：标价 ${price} 元打${rate}折，现价 ${r1(price * rate / 10)} 元。`))
  }],
]

// 主入口：为 bank 应用题挂 explain；未匹配返回原对象。
export function enrichWord(q) {
  if (!q || q.type !== '应用题') return q
  for (const [test, make] of RULES) {
    let hit = false
    try {
      hit = test(q)
    } catch {
      hit = false
    }
    if (hit) {
      try {
        const explain = make(q)
        if (explain && explain.steps && explain.steps.length) return { ...q, explain }
      } catch {
        // 数字提取或构图失败则不挂 explain，题目本身不受影响
      }
      return q
    }
  }
  return q
}
