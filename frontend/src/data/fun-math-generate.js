// 趣味数学「数字开花」随机题生成：花心得数随机生成（题目），花瓣算式跟随花心自动生成（答案）。
// 花心数字、花瓣算式的字号与位置均来自 fun-math-layout.js（按原图文字包围盒实测标定），
// 底图本身保留原图线稿与上下层关系，视图只叠加文字，不覆盖花瓣轮廓。
import { FUN_MATH_LAYOUT } from './fun-math-layout.js'

function mulberry32(seed) {
  let a = (Number(seed) || 1) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const randInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1))

// 生成一条结果为 target 的 10 以内加减算式；used 用于尽量避开同朵花内重复。
// shortOnly=true 时操作数均 ≤ 9，避免两位数把第 4 张等式撑出波浪花瓣。
function makeExpression(target, rng, used, shortOnly = false) {
  const max = shortOnly ? 9 : 10
  const candidates = []
  for (let a = 0; a <= target; a++) candidates.push(`${a}+${target - a}`)
  for (let a = target; a <= max; a++) candidates.push(`${a}-${a - target}`)
  const fresh = candidates.filter((c) => !used.has(c))
  const pool = fresh.length ? fresh : candidates
  const pick = pool[randInt(rng, 0, pool.length - 1)]
  used.add(pick)
  return pick
}

// 同一张卡内花心得数互不相同：从 4..9 无放回抽取（5 朵花最多占 6 个值中的 5 个）。
function pickTargets(rng, count) {
  const pool = [4, 5, 6, 7, 8, 9]
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count)
}

// 生成一页题卡的花心与花瓣答案；fullEquation=true 时花瓣印完整等式（第 4 张原图风格）
export function generateFunMathPage(page, seed, usedCombos) {
  const layout = FUN_MATH_LAYOUT[page.no]
  if (!layout) return null
  const rng = mulberry32((Number(seed) || 1) * 1009 + page.no * 7919)
  const perFlower = layout.petals.length / layout.centers.length
  const fullEquation = Boolean(layout.fullEquation)
  let targets = pickTargets(rng, layout.centers.length)
  if (usedCombos) {
    // 同一套的几张卡之间尽量使用不同的花心组合（4..9 五花组合共 6 种，重复时重洗）
    const comboKey = () => [...targets].sort((a, b) => a - b).join(',')
    for (let tries = 0; tries < 6 && usedCombos.has(comboKey()); tries++) {
      targets = pickTargets(rng, layout.centers.length)
    }
    usedCombos.add(comboKey())
  }
  const flowers = layout.centers.map((c, fi) => {
    const target = targets[fi]
    const used = new Set()
    const petals = []
    for (let pi = 0; pi < perFlower; pi++) {
      const p = layout.petals[fi * perFlower + pi]
      const expr = makeExpression(target, rng, used, fullEquation)
      petals.push({ x: p.x, y: p.y, size: p.size, text: fullEquation ? `${expr}=${target}` : expr })
    }
    return { x: c.x, y: c.y, size: c.size, target, petals }
  })
  return { id: page.id, no: page.no, title: page.title, flowers, fullEquation }
}

export function generateFunMathPages(pages, seed) {
  const usedCombos = new Set()
  return pages.map((p) => generateFunMathPage(p, seed, usedCombos))
}
