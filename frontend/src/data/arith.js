// 加减练习生成器：加法 / 减法 / 加减混合 × 横式口算 / 竖式计算。
// 可设数值范围、进位（退位）规则、题量、每行题数（列）与每页行数，按种子确定性生成，
// 同一组「配置 + 种子」结果固定；换一个种子即得到一套新题，可无限重新生成。

// 数值范围：操作数与结果都不超过该上限（减法不出现负数）
export const arithRanges = [
  { value: 10, label: '10 以内' },
  { value: 20, label: '20 以内' },
  { value: 50, label: '50 以内' },
  { value: 100, label: '100 以内' },
  { value: 1000, label: '1000 以内' },
  { value: 10000, label: '1 万以内' },
]

export const arithModes = [
  { value: 'add', label: '加法练习' },
  { value: 'sub', label: '减法练习' },
  { value: 'mix', label: '加减混合' },
]

export const arithFormats = [
  { value: 'horizontal', label: '横式口算' },
  { value: 'vertical', label: '竖式计算' },
]

// 进位规则：any 不限 / carry 必须进位（减法为必须退位）/ no 不进位（减法为不退位）
export const arithRules = ['any', 'carry', 'no']

export function ruleLabel(mode, rule) {
  if (rule === 'any') return '不限'
  if (mode === 'add') return rule === 'carry' ? '必须进位' : '不进位'
  if (mode === 'sub') return rule === 'carry' ? '必须退位' : '不退位'
  return rule === 'carry' ? '必须进位或退位' : '不进位也不退位'
}

export const arithCounts = [10, 20, 30, 40, 50, 100]
export const arithCols = [2, 3, 4, 5]
export const arithRows = [3, 4, 5, 6, 8, 10, 12, 15, 20, 25]

export const arithDefaults = {
  mode: 'add',
  format: 'horizontal',
  max: 20,
  rule: 'any',
  count: 20,
  cols: 4,
  rows: 5,
  seed: 1,
}

// ---- 确定性随机（FNV-1a 字符串哈希 + mulberry32） ----
export function hashStr(str) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function mulberry32(a) {
  let x = a >>> 0
  return function next() {
    x = (x + 0x6d2b79f5) | 0
    let t = Math.imul(x ^ (x >>> 15), 1 | x)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---- 进位 / 退位判定（按十进制逐位检查） ----
export function addCarries(a, b) {
  let x = a
  let y = b
  while (x > 0 || y > 0) {
    if ((x % 10) + (y % 10) >= 10) return true
    x = Math.floor(x / 10)
    y = Math.floor(y / 10)
  }
  return false
}

export function subBorrows(a, b) {
  let x = a
  let y = b
  while (y > 0) {
    if (x % 10 < y % 10) return true
    x = Math.floor(x / 10)
    y = Math.floor(y / 10)
  }
  return false
}

function randInt(rand, lo, hi) {
  return lo + Math.floor(rand() * (hi - lo + 1))
}

export function rulePasses(rule, flag) {
  if (rule === 'carry') return flag
  if (rule === 'no') return !flag
  return true
}

const MAX_TRY = 400

// ---- 题池展开与确定性排题 ----
// 算式按原样区分：调换两个数的位置（如 3+5 与 5+3、2×8 与 8×2）各算一道不同的题；
// 题池枚举到全部不同算式后按种子分轮取题，先把每个不同算式各出一次，用尽才进入下一轮，
// 因此重复只会发生在题池用尽之后，且同一道题最多重复 ⌈题量 / 池大小⌉ 次、分散在不同位置。
// 候选扫描超过上限时返回 null（题池很大时改走随机抽样，随机抽样本身几乎不会撞题）。
const POOL_SCAN_LIMIT = 20000

function enumerateArith(mode, max, rule, limit = POOL_SCAN_LIMIT) {
  const pool = []
  let scanned = 0
  if (mode !== 'sub') {
    for (let s = 2; s <= max; s += 1) {
      for (let a = 1; a < s; a += 1) {
        scanned += 1
        if (scanned > limit) return null
        const b = s - a
        if (!rulePasses(rule, addCarries(a, b))) continue
        pool.push({ a, b, op: '+', result: s })
      }
    }
  }
  if (mode !== 'add') {
    for (let a = 2; a <= max; a += 1) {
      for (let b = 1; b < a; b += 1) {
        scanned += 1
        if (scanned > limit) return null
        if (!rulePasses(rule, subBorrows(a, b))) continue
        pool.push({ a, b, op: '-', result: a - b })
      }
    }
  }
  return pool
}

// 与种子绑定的确定性洗牌下标
export function shuffledIndices(n, seedStr) {
  const rand = mulberry32(hashStr(seedStr))
  const idx = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    const t = idx[i]
    idx[i] = idx[j]
    idx[j] = t
  }
  return idx
}

// 分轮取题：每一轮把各组题池分别洗牌后交替取出（保证混合练习在任意题量下两种运算都出现），
// 一轮取完再开下一轮，直到凑满 count 题。
// 组可直接传候选数组，也可传「分层数组」（如 [常规题, 乘数或除数为 1 的题]）：每轮先按层序拼出该组的
// 本轮序列（高优先级层全部在前），再在组间交替，因此题量不超过常规题池时不会出现低优先级层的题。
// 多组（混合练习）时每组用带分组序号的种子洗牌，避免两组的对应位置同步：
// 例如乘除混合乘法池与除法池按下标一一对应（a×b 与 (a×b)÷b），若共用同一洗牌种子会成对出现「408×6、2448÷6」。
export function cycleGroups(groups, seedStr, count) {
  const active = groups
    .map((g) => (Array.isArray(g[0]) ? g : [g]))
    .map((tiers) => tiers.filter((t) => t.length > 0))
    .filter((tiers) => tiers.length > 0)
  if (!active.length) return []
  const multi = active.length > 1
  const out = []
  for (let round = 0; out.length < count; round += 1) {
    const lists = active.map((tiers, gi) => {
      const head = multi ? `${seedStr}|g${gi}` : seedStr
      return tiers
        .map((t, ti) => shuffledIndices(t.length, `${head}${tiers.length > 1 ? `|t${ti}` : ''}|r${round}`).map((i) => t[i]))
        .flat()
    })
    let k = 0
    while (out.length < count) {
      let progressed = false
      for (const list of lists) {
        if (k >= list.length) continue
        out.push(list[k])
        progressed = true
        if (out.length >= count) break
      }
      if (!progressed) break
      k += 1
    }
  }
  return out
}

// 加法：先定和（2..max），再随机拆成两个正整数；进位按逐位相加判定
function tryAdd(rand, max, rule) {
  for (let i = 0; i < MAX_TRY; i += 1) {
    const sum = randInt(rand, 2, max)
    const a = randInt(rand, 1, sum - 1)
    const b = sum - a
    const carry = addCarries(a, b)
    if (rule === 'carry' && !carry) continue
    if (rule === 'no' && carry) continue
    return { a, b, op: '+', result: sum }
  }
  return null
}

// 减法：被减数 2..max，减数 1..a-1（结果至少为 1，不出现 0 或负数）
function trySub(rand, max, rule) {
  for (let i = 0; i < MAX_TRY; i += 1) {
    const a = randInt(rand, 2, max)
    const b = randInt(rand, 1, a - 1)
    const borrow = subBorrows(a, b)
    if (rule === 'carry' && !borrow) continue
    if (rule === 'no' && borrow) continue
    return { a, b, op: '-', result: a - b }
  }
  return null
}

/**
 * 生成一套加减练习。
 * @returns {{ problems: Array<{no:number,a:number,b:number,op:'+'|'-',result:number}>, uniqueCount:number, poolCount:(number|null) }}
 *   poolCount 为该设置下不同算式的总数（题池展开成功时给出，否则为 null）
 */
export function generateArith({ mode = 'add', max = 20, rule = 'any', count = 20, seed = 1 } = {}) {
  const seedStr = `arith|${mode}|${max}|${rule}|${seed}`
  const keyOf = (p) => `${p.op}${p.a}_${p.b}`
  const pool = enumerateArith(mode, max, rule)
  let picked = null
  let poolCount = null
  if (pool) {
    // 调换两个数的位置（3+5 与 5+3）在题池中是两道不同的题，先全部各出一次再重复
    picked = cycleGroups(
      mode === 'mix'
        ? [pool.filter((p) => p.op === '+'), pool.filter((p) => p.op === '-')]
        : [pool],
      seedStr,
      count
    )
    poolCount = pool.length
  }
  if (!picked) {
    const rand = mulberry32(hashStr(seedStr))
    const chooseOp = () => {
      if (mode === 'add') return '+'
      if (mode === 'sub') return '-'
      return rand() < 0.5 ? '+' : '-'
    }
    const sample = (op) => (op === '+' ? tryAdd(rand, max, rule) : trySub(rand, max, rule))
    // 混合模式下若某种运算在规则下无解则由另一种兜底（各配置下两种都应有解，仅作保险）
    const sampleAny = () => {
      const op = chooseOp()
      return sample(op) || (mode === 'mix' ? sample(op === '+' ? '-' : '+') : null)
    }
    picked = []
    const used = new Set()
    for (let i = 0; i < count; i += 1) {
      let hit = null
      // 先尽量不重复
      for (let t = 0; t < 80; t += 1) {
        const cand = sampleAny()
        if (!cand) continue
        const key = keyOf(cand)
        if (used.has(key)) continue
        used.add(key)
        hit = cand
        break
      }
      // 该设置下不重复题目用尽：允许重复补足题量
      if (!hit) {
        for (let t = 0; t < 80 && !hit; t += 1) {
          hit = sampleAny()
        }
      }
      if (!hit) throw new Error(`无法生成题目：mode=${mode} max=${max} rule=${rule}`)
      picked.push(hit)
    }
  }

  const problems = picked.map((p, i) => ({ no: i + 1, ...p }))
  const uniqueCount = new Set(problems.map(keyOf)).size
  return { problems, uniqueCount, poolCount }
}

export function randomSeed() {
  return 100000 + Math.floor(Math.random() * 900000)
}

export function arithTitle({ mode = 'add', max = 20 } = {}) {
  const range = (arithRanges.find((r) => r.value === max) || arithRanges[0]).label
  const modeLabel = (arithModes.find((m) => m.value === mode) || arithModes[0]).label
  return `${range}${modeLabel}`
}
