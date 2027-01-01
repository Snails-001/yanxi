// 乘除练习生成器：乘法 / 除法 / 乘除混合 × 横式 / 竖式。
// 乘法：一位数乘数 b（1–9）× 被乘数 a（1–⌊max/b⌋），积不超过数值范围上限。
// 除法：除数 b（1–9）、被除数 a = b × q 且整除，商 q ≥ 1、被除数不超过数值范围上限。
// 为扩充题池、减少重复，乘数与被乘数（除数与被除数）都允许取 1，如 1×8、8×1、8÷1、8÷8、1÷1。
// 乘数或除数为 1 时不可能产生进位 / 退位，因此「必须进位 / 必须退位」规则下不含这类题。
import { hashStr, mulberry32, rulePasses, cycleGroups } from './arith.js'

export const muldivModes = [
  { value: 'mul', label: '乘法练习' },
  { value: 'div', label: '除法练习' },
  { value: 'mix', label: '乘除混合' },
]

export const muldivFormats = [
  { value: 'horizontal', label: '横式' },
  { value: 'vertical', label: '竖式' },
]

// 进位规则：any 不限 / carry 必须进位（除法为必须退位）/ no 不进位、不退位
export function muldivRuleLabel(mode, rule) {
  if (rule === 'any') return '不限'
  if (mode === 'mul') return rule === 'carry' ? '必须进位' : '不进位'
  if (mode === 'div') return rule === 'carry' ? '必须退位' : '不退位'
  return rule === 'carry' ? '必须进位或退位' : '不进位也不退位'
}

// 乘法逐位进位判定：按一位数乘数从个位起逐位相乘，某一位「数字 × 乘数 + 低位进位」满 10 即产生进位
export function mulCarries(a, b) {
  let x = a
  let carry = 0
  while (x > 0) {
    const digit = x % 10
    const prod = digit * b + carry
    if (prod >= 10) return true
    carry = 0
    x = Math.floor(x / 10)
  }
  return false
}

// 除法退位判定：除到某一位时当前数不够除（小于除数）且后面还有数字，需要与下一位合起来再除
export function divBorrows(a, b) {
  const digits = String(a).split('').map(Number)
  let rem = 0
  for (let i = 0; i < digits.length; i += 1) {
    const cur = rem * 10 + digits[i]
    if (i < digits.length - 1 && cur < b) return true
    rem = cur % b
  }
  return false
}

function randInt(rand, lo, hi) {
  return lo + Math.floor(rand() * (hi - lo + 1))
}

const MAX_TRY = 400

function tryMul(rand, max, rule) {
  for (let i = 0; i < MAX_TRY; i += 1) {
    const b = randInt(rand, 1, 9) // 一位数乘数（允许为 1）
    const aMax = Math.floor(max / b)
    if (aMax < 1) continue
    const a = randInt(rand, 1, aMax)
    const carry = mulCarries(a, b)
    if (rule === 'carry' && !carry) continue
    if (rule === 'no' && carry) continue
    return { a, op: '×', b, result: a * b }
  }
  return null
}

function tryDiv(rand, max, rule) {
  for (let i = 0; i < MAX_TRY; i += 1) {
    const b = randInt(rand, 1, 9) // 一位数除数（允许为 1）
    const qMax = Math.floor(max / b)
    if (qMax < 1) continue
    const q = randInt(rand, 1, qMax)
    const a = b * q
    const borrow = divBorrows(a, b)
    if (rule === 'carry' && !borrow) continue
    if (rule === 'no' && borrow) continue
    return { a, op: '÷', b, result: q }
  }
  return null
}

/**
 * 生成一套乘除练习。
 * @returns {{ problems: Array<{no:number,a:number,b:number,op:'×'|'÷',result:number}>, uniqueCount:number, poolCount:(number|null) }}
 */

// 与加减、连加连减同一套排题规则：算式按原样区分，调换乘数与被乘数的位置（如 2×8 与 8×2）
// 各算一道不同的题；除法把除数与商调换（如 12÷3 与 12÷4，被除数不变）同理，都已在题池中分别列出。
// 先把该设置下所有不同算式各出一次，用尽后才进入下一轮重复。题池很大（扫描超过上限）时改走随机抽样。
// 乘数/除数允许为 1 后，1 万以内乘除（含混合）的扫描量约 2.8 万 / 5.7 万，故上限取 60000。
const POOL_SCAN_LIMIT = 60000

function enumerateMulDiv(mode, max, rule, limit = POOL_SCAN_LIMIT) {
  const mul = []
  const div = []
  let scanned = 0
  if (mode !== 'div') {
    for (let b = 1; b <= 9; b += 1) {
      const aMax = Math.floor(max / b)
      for (let a = 1; a <= aMax; a += 1) {
        scanned += 1
        if (scanned > limit) return null
        if (!rulePasses(rule, mulCarries(a, b))) continue
        mul.push({ a, op: '×', b, result: a * b })
      }
    }
  }
  if (mode !== 'mul') {
    for (let b = 1; b <= 9; b += 1) {
      const qMax = Math.floor(max / b)
      for (let q = 1; q <= qMax; q += 1) {
        scanned += 1
        if (scanned > limit) return null
        if (!rulePasses(rule, divBorrows(b * q, b))) continue
        div.push({ a: b * q, op: '÷', b, result: q })
      }
    }
  }
  return { mul, div }
}

function toProblem(picked, i) {
  const pre = `${picked.a}${picked.op}${picked.b}`
  return {
    no: i + 1,
    ...picked,
    answerText: `${pre} = ${picked.result}`,
    ansPrefix: `${pre} = `,
    ansText: String(picked.result),
  }
}

export function generateMulDiv({ mode = 'mul', max = 20, rule = 'any', count = 20, seed = 1 } = {}) {
  const seedStr = `muldiv|${mode}|${max}|${rule}|${seed}`
  const pool = enumerateMulDiv(mode, max, rule)
  let raw = null
  let poolCount = null
  if (pool) {
    // 分层：两个数都大于 1 的常规题优先，乘数 / 除数或被乘数 / 被除数为 1 的题排在后面，
    // 因此题量不超过常规题池时不会出现 ×1、÷1 这类简单题，常规题出完才补充。
    const tiersOf = (arr) => {
      const normal = []
      const one = []
      for (const p of arr) (p.a === 1 || p.b === 1 ? one : normal).push(p)
      return [normal, one]
    }
    const groups =
      mode === 'mix'
        ? [tiersOf(pool.mul), tiersOf(pool.div)]
        : [tiersOf(mode === 'mul' ? pool.mul : pool.div)]
    if (groups.some((tiers) => tiers.some((t) => t.length > 0))) {
      raw = cycleGroups(groups, seedStr, count)
      poolCount = pool.mul.length + pool.div.length
    }
  }
  if (!raw) {
    const rand = mulberry32(hashStr(seedStr))
    const mixFirst = rand() < 0.5

    const makeOne = (i, flip = false) => {
      if (mode === 'mul') return tryMul(rand, max, rule)
      if (mode === 'div') return tryDiv(rand, max, rule)
      const wantMul = ((i % 2 === 0) === mixFirst) !== flip
      return wantMul ? tryMul(rand, max, rule) : tryDiv(rand, max, rule)
    }

    raw = []
    const used = new Set()
    for (let i = 0; i < count; i += 1) {
      let picked = null
      // 先尽量不重复
      for (let t = 0; t < 80; t += 1) {
        const cand = makeOne(i)
        if (!cand) continue
        const key = `${cand.a}${cand.op}${cand.b}`
        if (used.has(key)) continue
        used.add(key)
        picked = cand
        break
      }
      // 该设置下不重复题目用尽：允许重复补足题量
      if (!picked) {
        for (let t = 0; t < 80 && !picked; t += 1) picked = makeOne(i)
      }
      if (!picked && mode === 'mix') {
        for (let t = 0; t < 80 && !picked; t += 1) picked = makeOne(i, true)
      }
      if (!picked) throw new Error(`无法生成乘除题目：mode=${mode} max=${max} rule=${rule}`)
      raw.push(picked)
    }
  }

  const problems = raw.map(toProblem)
  const uniqueCount = new Set(problems.map((p) => `${p.a}${p.op}${p.b}`)).size
  return { problems, uniqueCount, poolCount }
}
