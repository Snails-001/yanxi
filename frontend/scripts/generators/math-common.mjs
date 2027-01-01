// 数学题库生成器的公共工具：干扰项、选择题组装、应用题模板辅助。

import { choice, randInt, shuffle } from './utils.mjs'

// 统一保留两位小数，避免 3.14 × r² × h 之类运算产生 251.20000000000002 的浮点尾数
export function fmtNum(v) {
  return String(Math.round(Number(v) * 100) / 100)
}

export function numDistractors(ans, rand, deltas = [1, -1, 2, -2, 10, -10, 3, -3, 5, -5], min = -Infinity) {
  const right = fmtNum(ans)
  // 强制数值相加，防止误传字符串数组时出现 "9" + "10" = "910" 的拼接
  return deltas.map((d) => fmtNum(ans + Number(d))).filter((v) => v !== right && Number(v) >= min)
}

export function numChoice(correct, rand, deltas) {
  return choice(fmtNum(correct), numDistractors(Number(correct), rand, deltas), rand)
}

// 生成一道「四选一」数值题：stem 由 fn 给出，correct 为数值
export function makeNumChoice({ rand, stemFn, correct, knowledge, difficulty, analysis, deltas, min = -Infinity }) {
  const right = fmtNum(correct)
  const c = choice(right, numDistractors(Number(correct), rand, deltas, min), rand)
  if (!c) return null
  return {
    type: '选择题',
    difficulty,
    knowledge,
    stem: stemFn(),
    options: c.options,
    answer: c.answer,
    analysis: `${analysis}所以答案是 ${right}，选 ${c.answer}。`,
  }
}

// 选项围绕小数值（保留 1–2 位小数）
export function decChoice(correct, rand, step = 0.1) {
  const base = Math.round(Number(correct) * 100) / 100
  const ds = [step, -step, step * 2, -step * 2, step * 10, -step * 10, 0.5, -0.5]
  const pool = []
  for (const d of ds) {
    const v = Math.round((base + d) * 100) / 100
    if (v !== base && v >= 0) pool.push(String(v))
  }
  return choice(String(base), pool, rand)
}

// 情境库：应用题人名、物品、场所，保证题干多样
export const NAMES = ['小明', '小红', '小刚', '丽丽', '乐乐', '天天', '芳芳', '军军', '敏敏', '浩浩', '婷婷', '亮亮', '妞妞', '强强', '云云', '阳阳']
export const ITEMS = ['铅笔', '橡皮', '苹果', '练习本', '糖果', '橘子', '图书', '贴纸', '小棒', '积木', '鸡蛋', '面包', '气球', '彩笔', '桃子', '卡片']
export const PLACES = ['教室', '书架', '盒子', '书包', '篮子', '箱子', '抽屉', '柜台']

export function pickName(rand) {
  return NAMES[randInt(rand, 0, NAMES.length - 1)]
}
export function pickItem(rand) {
  return ITEMS[randInt(rand, 0, ITEMS.length - 1)]
}
export function pickPlace(rand) {
  return PLACES[randInt(rand, 0, PLACES.length - 1)]
}

// 把一组候选模板随机打乱后循环取用，保证题型内分布均衡
export function templatePicker(templates, rand) {
  const order = shuffle(templates.map((_, i) => i), rand)
  let pos = 0
  return function next() {
    const idx = order[pos % order.length]
    pos += 1
    return templates[idx]
  }
}

export function gReLU(val) {
  return Number(val.toFixed(2))
}
