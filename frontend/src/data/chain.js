// 连加连减练习生成器：三个数连加 / 连减 / 加减混合（a + b - c 或 a - b + c）。
// 每一步的中间结果与最终结果都不超过数值范围上限，且不小于 1（减法不出现 0 或负数）。
import { addCarries, subBorrows, hashStr, mulberry32, rulePasses, cycleGroups } from './arith.js'

export const chainModes = [
  { value: 'add', label: '连加练习' },
  { value: 'sub', label: '连减练习' },
  { value: 'mix', label: '连加连减混合' },
]

// 进位规则：any 不限 / carry 至少一步进位（减法为退位）/ no 每一步都不进位、不退位
export function chainRuleLabel(mode, rule) {
  if (rule === 'any') return '不限'
  if (mode === 'add') return rule === 'carry' ? '必须进位' : '不进位'
  if (mode === 'sub') return rule === 'carry' ? '必须退位' : '不退位'
  return rule === 'carry' ? '必须进位或退位' : '不进位也不退位'
}

// 10 以内连加/连减不存在「两步都进位/退位」的题：和满 10 后没有余量再加第三个正数，
// 被减数不够连续退位。这两组配置不提供「必须进位/退位」选项，生成器也回退为不限。
export function chainAllowedRules(mode, max) {
  if (Number(max) <= 10 && (mode === 'add' || mode === 'sub')) return ['any', 'no']
  return ['any', 'carry', 'no']
}

function randInt(rand, lo, hi) {
  return lo + Math.floor(rand() * (hi - lo + 1))
}

const MAX_TRY = 400

// 规则的进位/退位判定：flags 为每一步是否进位（加法步）或退位（减法步）
function matches(rule, flags) {
  const has = flags.some(Boolean)
  if (rule === 'carry') return has
  if (rule === 'no') return !has
  return true
}

// 连加：a + b + c，s1 = a + b，s2 = s1 + c，每一步都在 [2, max] 且不超过上限
function tryAdd(rand, max, rule) {
  for (let i = 0; i < MAX_TRY; i += 1) {
    const s1 = randInt(rand, 2, max - 1) // 留出第三个数的余量
    const a = randInt(rand, 1, s1 - 1)
    const b = s1 - a
    const s2 = randInt(rand, s1 + 1, max)
    const c = s2 - s1
    if (!matches(rule, [addCarries(a, b), addCarries(s1, c)])) continue
    return { a, op1: '+', b, op2: '+', c, mid: s1, result: s2 }
  }
  return null
}

// 连减：a - b - c，mid = a - b，result = mid - c >= 1
function trySub(rand, max, rule) {
  for (let i = 0; i < MAX_TRY; i += 1) {
    const a = randInt(rand, 3, max)
    const b = randInt(rand, 1, a - 2) // 保证 mid >= 2，还能再减一个正数
    const mid = a - b
    const c = randInt(rand, 1, mid - 1)
    if (!matches(rule, [subBorrows(a, b), subBorrows(mid, c)])) continue
    return { a, op1: '-', b, op2: '-', c, mid, result: mid - c }
  }
  return null
}

// 加减混合（先加后减）：a + b - c，s1 = a + b，result = s1 - c >= 1
function tryAddSub(rand, max, rule) {
  for (let i = 0; i < MAX_TRY; i += 1) {
    const s1 = randInt(rand, 2, max)
    const a = randInt(rand, 1, s1 - 1)
    const b = s1 - a
    const c = randInt(rand, 1, s1 - 1)
    if (!matches(rule, [addCarries(a, b), subBorrows(s1, c)])) continue
    return { a, op1: '+', b, op2: '-', c, mid: s1, result: s1 - c }
  }
  return null
}

// 加减混合（先减后加）：a - b + c，mid = a - b >= 1，result = mid + c <= max
function trySubAdd(rand, max, rule) {
  for (let i = 0; i < MAX_TRY; i += 1) {
    const a = randInt(rand, 2, max)
    const b = randInt(rand, 1, a - 1)
    const mid = a - b
    const room = max - mid
    if (room < 1) continue
    const c = randInt(rand, 1, room)
    if (!matches(rule, [subBorrows(a, b), addCarries(mid, c)])) continue
    return { a, op1: '-', b, op2: '+', c, mid, result: mid + c }
  }
  return null
}

const keyOf = (p) => `${p.a}${p.op1}${p.b}${p.op2}${p.c}`

// 与加减练习同一套排题规则：调换加数 / 减数的位置（如 3+5+2 与 5+3+2、9-2-3 与 9-3-2）
// 各算一道不同的题；先把该设置下所有不同算式各出一次，用尽后才进入下一轮重复。
// 候选扫描超过上限（题池很大）时返回 null，改走随机抽样。
const POOL_SCAN_LIMIT = 20000

function enumerateChain(mode, max, rule, limit = POOL_SCAN_LIMIT) {
  const pool = []
  let scanned = 0
  if (mode === 'add') {
    // 连加：a + b + c
    for (let s1 = 2; s1 <= max - 1; s1 += 1) {
      for (let a = 1; a < s1; a += 1) {
        for (let s2 = s1 + 1; s2 <= max; s2 += 1) {
          scanned += 1
          if (scanned > limit) return null
          const b = s1 - a
          const c = s2 - s1
          if (!matches(rule, [addCarries(a, b), addCarries(s1, c)])) continue
          pool.push({ a, op1: '+', b, op2: '+', c, mid: s1, result: s2 })
        }
      }
    }
    return pool
  }
  if (mode === 'mix') {
    // a + b - c
    for (let s1 = 2; s1 <= max; s1 += 1) {
      for (let a = 1; a < s1; a += 1) {
        for (let c = 1; c < s1; c += 1) {
          scanned += 1
          if (scanned > limit) return null
          const b = s1 - a
          if (!matches(rule, [addCarries(a, b), subBorrows(s1, c)])) continue
          pool.push({ a, op1: '+', b, op2: '-', c, mid: s1, result: s1 - c })
        }
      }
    }
    // a - b + c
    for (let a = 2; a <= max; a += 1) {
      for (let b = 1; b < a; b += 1) {
        const mid = a - b
        for (let c = 1; c <= max - mid; c += 1) {
          scanned += 1
          if (scanned > limit) return null
          if (!matches(rule, [subBorrows(a, b), addCarries(mid, c)])) continue
          pool.push({ a, op1: '-', b, op2: '+', c, mid, result: mid + c })
        }
      }
    }
    return pool
  }
  // 连减：a - b - c
  for (let a = 3; a <= max; a += 1) {
    for (let b = 1; b <= a - 2; b += 1) {
      const mid = a - b
      for (let c = 1; c < mid; c += 1) {
        scanned += 1
        if (scanned > limit) return null
        if (!matches(rule, [subBorrows(a, b), subBorrows(mid, c)])) continue
        pool.push({ a, op1: '-', b, op2: '-', c, mid, result: mid - c })
      }
    }
  }
  return pool
}

function toProblem(picked, i) {
  const pre = `${picked.a}${picked.op1}${picked.b}${picked.op2}${picked.c}`
  return {
    no: i + 1,
    ...picked,
    answerText: `${pre} = ${picked.result}`,
    ansPrefix: `${pre} = `,
    ansText: String(picked.result),
  }
}

/**
 * 生成一套连加连减练习。
 * @returns {{ problems: Array<{no:number,a:number,op1:'+'|'-',b:number,op2:'+'|'-',c:number,mid:number,result:number}>, uniqueCount:number, poolCount:(number|null) }}
 */
export function generateChain({ mode = 'add', max = 20, rule = 'any', count = 20, seed = 1 } = {}) {
  const effectiveRule = chainAllowedRules(mode, max).includes(rule) ? rule : 'any'
  const seedStr = `chain|${mode}|${max}|${effectiveRule}|${seed}`
  const pool = enumerateChain(mode, max, effectiveRule)
  let raw = null
  let poolCount = null
  if (pool && pool.length) {
    raw = cycleGroups([pool], seedStr, count)
    poolCount = pool.length
  }
  if (!raw) {
    const rand = mulberry32(hashStr(seedStr))
    const mixFirst = rand() < 0.5

    const makeOne = (i, flip = false) => {
      if (mode === 'add') return tryAdd(rand, max, effectiveRule)
      if (mode === 'sub') return trySub(rand, max, effectiveRule)
      const wantAddSub = ((i % 2 === 0) === mixFirst) !== flip
      return wantAddSub
        ? tryAddSub(rand, max, effectiveRule)
        : trySubAdd(rand, max, effectiveRule)
    }

    raw = []
    const used = new Set()
    for (let i = 0; i < count; i += 1) {
      let picked = null
      // 先尽量不重复
      for (let t = 0; t < 80; t += 1) {
        const cand = makeOne(i)
        if (!cand) continue
        const key = keyOf(cand)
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
      if (!picked) throw new Error(`无法生成连加连减题目：mode=${mode} max=${max} rule=${effectiveRule}`)
      raw.push(picked)
    }
  }

  const problems = raw.map(toProblem)
  const uniqueCount = new Set(problems.map(keyOf)).size
  return { problems, uniqueCount, poolCount }
}
