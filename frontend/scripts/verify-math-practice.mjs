// 校验数学专项练习的新题型：连加连减 / 乘除 / 时间单位换算 / 认识钟表 / 应用题。
import { addCarries, subBorrows } from '../src/data/arith.js'
import { chainModes, chainAllowedRules, generateChain } from '../src/data/chain.js'
import { muldivModes, mulCarries, divBorrows, generateMulDiv } from '../src/data/muldiv.js'
import { timeLevels, generateTimeConvert } from '../src/data/time-convert.js'
import { clockTicks, clockTickMinutes, clockAnswer, generateClock } from '../src/data/clock.js'
import {
  WORD_MIX,
  wordProblemTypes,
  wordProblemOptions,
  wordKindOptions,
  generateWordProblems,
} from '../src/data/word-problems.js'
import {
  wordGrades,
  wordKindsForGrade,
  wordGradeCap,
  wordFitsCap,
  wordStageOf,
} from '../src/data/word-grade.js'
import { wordModel, wordKidTip } from '../src/data/word-solutions.js'
import { readFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { practiceTypes, getPracticeSpec } from '../src/data/math-practice.js'
import {
  FUN_MATH_ALL,
  FUN_MATH_SHEET,
  funMathPages,
  funMathSelectionOptions,
  selectedFunMathPages,
  funMathSheetStyle,
  funMathImageStyle,
} from '../src/data/fun-math.js'
import { FUN_MATH_LAYOUT } from '../src/data/fun-math-layout.js'
import { generateFunMathPage, generateFunMathPages } from '../src/data/fun-math-generate.js'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

const errors = []
const ranges = [10, 20, 50, 100, 1000, 10000]
const counts = [10, 20, 30, 40, 50, 100]
const seeds = [1, 7, 42, 123456]

// 题池展开成功时的排题检查：不同算式数 = min(题量, 池大小)；重复只出现在题池用尽之后，
// 同一道题最多重复 ⌈题量 / 池大小⌉ 次（重复均匀分散）
function checkPoolFill({ problems, uniqueCount, poolCount }, count, keyFn, tag) {
  if (poolCount === null || poolCount === undefined) return
  if (uniqueCount !== Math.min(count, poolCount)) {
    errors.push(`${tag} 题池用尽判定错误：唯一 ${uniqueCount} 池 ${poolCount}`)
  }
  const keys = problems.map(keyFn)
  const head = keys.slice(0, Math.min(count, poolCount))
  if (new Set(head).size !== head.length) errors.push(`${tag} 题池未用尽就出现重复`)
  const freq = new Map()
  for (const k of keys) freq.set(k, (freq.get(k) || 0) + 1)
  const maxFreq = Math.ceil(count / poolCount)
  for (const [k, n] of freq) {
    if (n > maxFreq) errors.push(`${tag} 重复分布不均 ${k} 出现 ${n} 次 > ${maxFreq}`)
  }
}

// ---------- 连加连减 ----------
const chainModesV = chainModes.map((m) => m.value)
let chainChecked = 0
for (const mode of chainModesV) {
  for (const max of ranges) {
    for (const rule of chainAllowedRules(mode, max)) {
      for (const seed of seeds) {
        for (const count of counts) {
          const { problems, uniqueCount, poolCount } = generateChain({ mode, max, rule, count, seed })
          const tag = `链 ${mode}/${max}/${rule}/${seed}/${count}`
          if (problems.length !== count) {
            errors.push(`${tag} 题量不符 ${problems.length}`)
            continue
          }
          const keys = new Set()
          problems.forEach((p, idx) => {
            chainChecked += 1
            if (p.no !== idx + 1) errors.push(`${tag} 题号不连续 #${idx}`)
            if (!Number.isInteger(p.a) || !Number.isInteger(p.b) || !Number.isInteger(p.c)) {
              errors.push(`${tag} 非整数 ${JSON.stringify(p)}`)
            }
            if (mode === 'add' && (p.op1 !== '+' || p.op2 !== '+')) errors.push(`${tag} 连加混入减法`)
            if (mode === 'sub' && (p.op1 !== '-' || p.op2 !== '-')) errors.push(`${tag} 连减混入加法`)
            if (mode === 'mix' && p.op1 === p.op2) errors.push(`${tag} 混合两步运算相同`)
            const mid = p.op1 === '+' ? p.a + p.b : p.a - p.b
            const result = p.op2 === '+' ? mid + p.c : mid - p.c
            if (mid !== p.mid) errors.push(`${tag} 中间结果算错 ${p.a}${p.op1}${p.b}=${mid} vs ${p.mid}`)
            if (result !== p.result) errors.push(`${tag} 结果算错`)
            for (const v of [p.a, p.b, p.c, mid, p.result]) {
              if (v < 1 || v > max) errors.push(`${tag} 越界 ${v} > ${max} 或 < 1: ${JSON.stringify(p)}`)
            }
            const f1 = p.op1 === '+' ? addCarries(p.a, p.b) : subBorrows(p.a, p.b)
            const f2 = p.op2 === '+' ? addCarries(mid, p.c) : subBorrows(mid, p.c)
            if (rule === 'carry' && !(f1 || f2)) errors.push(`${tag} 应进位/退位未满足: ${JSON.stringify(p)}`)
            if (rule === 'no' && (f1 || f2)) errors.push(`${tag} 应不进位/退位却出现: ${JSON.stringify(p)}`)
            keys.add(`${p.a}${p.op1}${p.b}${p.op2}${p.c}`)
            if (p.answerText !== `${p.a}${p.op1}${p.b}${p.op2}${p.c} = ${p.result}`) {
              errors.push(`${tag} answerText 不一致: ${p.answerText}`)
            }
          })
          if (keys.size !== uniqueCount) errors.push(`${tag} uniqueCount 错误 ${uniqueCount} vs ${keys.size}`)
          checkPoolFill({ problems, uniqueCount, poolCount }, count, (p) => `${p.a}${p.op1}${p.b}${p.op2}${p.c}`, tag)
        }
      }
    }
  }
}
// 10 以内连加/连减不提供「必须进位/退位」，显式传入时回退为不限且不抛错
for (const mode of ['add', 'sub']) {
  if (chainAllowedRules(mode, 10).includes('carry')) errors.push(`10 以内 ${mode} 不应提供 carry 规则`)
  const r = generateChain({ mode, max: 10, rule: 'carry', count: 10, seed: 5 })
  if (r.problems.length !== 10) errors.push(`10 以内 ${mode} carry 回退失败`)
}
// 确定性
for (const mode of chainModesV) {
  const a = JSON.stringify(generateChain({ mode, max: 100, rule: 'any', count: 30, seed: 9 }))
  const b = JSON.stringify(generateChain({ mode, max: 100, rule: 'any', count: 30, seed: 9 }))
  const c = JSON.stringify(generateChain({ mode, max: 100, rule: 'any', count: 30, seed: 10 }))
  if (a !== b) errors.push(`链确定性失败 ${mode}`)
  if (a === c) errors.push(`链不同种子结果相同 ${mode}`)
}

// ---------- 乘除 ----------
const muldivModesV = muldivModes.map((m) => m.value)
let muldivChecked = 0
for (const mode of muldivModesV) {
  for (const max of ranges) {
    for (const rule of ['any', 'carry', 'no']) {
      for (const seed of seeds) {
        for (const count of counts) {
          const { problems, uniqueCount, poolCount } = generateMulDiv({ mode, max, rule, count, seed })
          const tag = `乘除 ${mode}/${max}/${rule}/${seed}/${count}`
          if (problems.length !== count) {
            errors.push(`${tag} 题量不符 ${problems.length}`)
            continue
          }
          if (mode === 'mul' && problems.some((p) => p.op !== '×')) errors.push(`${tag} 乘法混入除法`)
          if (mode === 'div' && problems.some((p) => p.op !== '÷')) errors.push(`${tag} 除法混入乘法`)
          if (mode === 'mix') {
            const ops = new Set(problems.map((p) => p.op))
            if (count >= 2 && ops.size !== 2) errors.push(`${tag} 混合未同时出现乘除`)
          }
          const keys = new Set()
          problems.forEach((p, idx) => {
            muldivChecked += 1
            if (p.no !== idx + 1) errors.push(`${tag} 题号不连续 #${idx}`)
            if (!Number.isInteger(p.a) || !Number.isInteger(p.b) || !Number.isInteger(p.result)) {
              errors.push(`${tag} 非整数 ${JSON.stringify(p)}`)
            }
            if (p.b < 1 || p.b > 9) errors.push(`${tag} 乘数/除数应在 1–9: ${p.b}`)
            if (p.a < 1) errors.push(`${tag} 被乘数/被除数应 ≥ 1: ${p.a}`)
            if (p.op === '×') {
              if (p.a * p.b !== p.result) errors.push(`${tag} 乘法算错 ${p.a}×${p.b}=${p.result}`)
              if (p.result > max || p.a > max) errors.push(`${tag} 积/被乘数越界 ${p.a}×${p.b}`)
              const carry = mulCarries(p.a, p.b)
              if (rule === 'carry' && !carry) errors.push(`${tag} 应进位未进位 ${p.a}×${p.b}`)
              if (rule === 'no' && carry) errors.push(`${tag} 应不进位却进位 ${p.a}×${p.b}`)
            } else {
              if (p.a % p.b !== 0 || p.a / p.b !== p.result) errors.push(`${tag} 除法不整除 ${p.a}÷${p.b}=${p.result}`)
              if (p.result < 1) errors.push(`${tag} 商非正 ${p.a}÷${p.b}`)
              if (p.a > max) errors.push(`${tag} 被除数越界 ${p.a}`)
              const borrow = divBorrows(p.a, p.b)
              if (rule === 'carry' && !borrow) errors.push(`${tag} 应退位未退位 ${p.a}÷${p.b}`)
              if (rule === 'no' && borrow) errors.push(`${tag} 应不退位却退位 ${p.a}÷${p.b}`)
            }
            keys.add(`${p.a}${p.op}${p.b}`)
            if (p.answerText !== `${p.a}${p.op}${p.b} = ${p.result}`) errors.push(`${tag} answerText 不一致`)
          })
          if (keys.size !== uniqueCount) errors.push(`${tag} uniqueCount 错误 ${uniqueCount} vs ${keys.size}`)
          checkPoolFill({ problems, uniqueCount, poolCount }, count, (p) => `${p.a}${p.op}${p.b}`, tag)
        }
      }
    }
  }
}
// 进位 / 退位判定自检
const mulCarryCases = [
  [3, 4, true],
  [12, 3, false],
  [24, 3, true],
  [11, 9, false],
  [25, 4, true],
]
for (const [a, b, want] of mulCarryCases) {
  if (mulCarries(a, b) !== want) errors.push(`mulCarries(${a},${b}) 应为 ${want}`)
}
const divBorrowCases = [
  [36, 4, true],
  [84, 2, false],
  [12, 2, true],
  [60, 3, false],
  [105, 5, true],
]
for (const [a, b, want] of divBorrowCases) {
  if (divBorrows(a, b) !== want) errors.push(`divBorrows(${a},${b}) 应为 ${want}`)
}
for (const mode of muldivModesV) {
  const a = JSON.stringify(generateMulDiv({ mode, max: 100, rule: 'any', count: 30, seed: 9 }))
  const b = JSON.stringify(generateMulDiv({ mode, max: 100, rule: 'any', count: 30, seed: 9 }))
  const c = JSON.stringify(generateMulDiv({ mode, max: 100, rule: 'any', count: 30, seed: 10 }))
  if (a !== b) errors.push(`乘除确定性失败 ${mode}`)
  if (a === c) errors.push(`乘除不同种子结果相同 ${mode}`)
}

// 换位 / 调换位置算不同题目 + 乘数（除数）允许为 1：
// 20 以内乘法共 54 道不同算式（含 1×8、8×1、1×1、20×1；2×8 与 8×2、3×4 与 4×3 各算一道），
// 40 题可完全不重复，100 题出满 54 道且同题最多 2 次；50 以内乘法 139 道。
{
  const r = generateMulDiv({ mode: 'mul', max: 20, rule: 'any', count: 40, seed: 1 })
  if (r.poolCount !== 54) errors.push(`20 以内乘法题池应为 54，实际 ${r.poolCount}`)
  if (r.uniqueCount !== 40) errors.push(`20 以内乘法 40 题应完全不重复，实际 ${r.uniqueCount}`)
  const full = generateMulDiv({ mode: 'mul', max: 20, rule: 'any', count: 100, seed: 7 })
  if (full.poolCount !== 54 || full.uniqueCount !== 54) {
    errors.push(`20 以内乘法 100 题应出满 54 道不同算式，实际 ${full.poolCount}/${full.uniqueCount}`)
  }
  const fullExprs = new Set(full.problems.map((p) => `${p.a}×${p.b}`))
  for (const e of ['2×8', '8×2', '3×4', '4×3']) {
    if (!fullExprs.has(e)) errors.push(`20 以内乘法应包含换位题 ${e}`)
  }
  for (const e of ['1×1', '1×8', '8×1', '1×9', '20×1']) {
    if (!fullExprs.has(e)) errors.push(`20 以内乘法应包含乘数或被乘数为 1 的题 ${e}`)
  }
  const freq = new Map()
  for (const p of full.problems) {
    const k = `${p.a}×${p.b}`
    freq.set(k, (freq.get(k) || 0) + 1)
  }
  for (const [k, n] of freq) if (n > 2) errors.push(`20 以内乘法 100 题重复过多 ${k} 出现 ${n} 次`)
  const r50 = generateMulDiv({ mode: 'mul', max: 50, rule: 'any', count: 100, seed: 1 })
  if (r50.poolCount !== 139 || r50.uniqueCount !== 100) {
    errors.push(`50 以内乘法题池应为 139 且 100 题不重复，实际 ${r50.poolCount}/${r50.uniqueCount}`)
  }
  // 分层优先：先出两个数都大于 1 的常规题（20 以内乘法共 26 道），常规题出完才补充含 1 的题
  if (!r.problems.slice(0, 26).every((p) => p.a >= 2 && p.b >= 2)) {
    errors.push('20 以内乘法 40 题应先把 26 道常规题出完再补充含 1 的题')
  }
  const withOne = r.problems.filter((p) => p.a === 1 || p.b === 1).length
  if (withOne !== 14) errors.push(`20 以内乘法 40 题应有 14 道含 1 的题，实际 ${withOne}`)
  // 乘除混合：常规题池 26 + 34 = 60 道，40 题应全部为常规题，且乘除不按下标成对（a×b、(a×b)÷b）
  const mix = generateMulDiv({ mode: 'mix', max: 20, rule: 'any', count: 40, seed: 1 })
  if (mix.problems.some((p) => p.a === 1 || p.b === 1)) errors.push('20 以内乘除混合 40 题应全部为常规题')
  if (
    mix.problems.some(
      (p, i, arr) => p.op === '×' && arr[i + 1] && arr[i + 1].op === '÷' && arr[i + 1].a === p.result && arr[i + 1].b === p.b
    )
  ) {
    errors.push('乘除混合不应出现相邻的 a×b 与 (a×b)÷b 成对题')
  }
}
// 除法调换除数与商（12÷3 与 12÷4）各算一道；除数允许为 1（8÷1、8÷8、1÷1）；20 以内除法共 54 道不同算式
{
  const r = generateMulDiv({ mode: 'div', max: 20, rule: 'any', count: 100, seed: 1 })
  if (r.poolCount !== 54) errors.push(`20 以内除法题池应为 54，实际 ${r.poolCount}`)
  if (r.uniqueCount !== 54) errors.push(`20 以内除法 100 题应出满 54 道不同算式，实际 ${r.uniqueCount}`)
  const exprs = new Set(r.problems.map((p) => `${p.a}÷${p.b}`))
  for (const e of ['12÷3', '12÷4', '8÷1', '8÷8', '1÷1']) {
    if (!exprs.has(e)) errors.push(`20 以内除法应包含 ${e}`)
  }
  const r40 = generateMulDiv({ mode: 'div', max: 20, rule: 'any', count: 40, seed: 1 })
  if (r40.uniqueCount !== 40) errors.push('20 以内除法 40 题应完全不重复')
}
// 乘数 / 除数为 1 时不进位也不退位：「必须进位（退位）」规则下不含这类题，「不进位（不退位）」规则下可以出现
{
  const mustMul = generateMulDiv({ mode: 'mul', max: 20, rule: 'carry', count: 100, seed: 3 })
  if (mustMul.problems.some((p) => p.b === 1 || p.a === 1)) {
    errors.push('「必须进位」乘法不应出现乘数或被乘数为 1 的题')
  }
  if (mustMul.poolCount !== 19) errors.push(`20 以内「必须进位」乘法题池应为 19，实际 ${mustMul.poolCount}`)
  const noMul = generateMulDiv({ mode: 'mul', max: 20, rule: 'no', count: 30, seed: 3 })
  if (!noMul.problems.some((p) => p.b === 1)) errors.push('「不进位」乘法应包含乘数为 1 的题')
  const mustDiv = generateMulDiv({ mode: 'div', max: 20, rule: 'carry', count: 100, seed: 3 })
  if (mustDiv.problems.some((p) => p.b === 1)) errors.push('「必须退位」除法不应出现除数为 1 的题')
  if (mustDiv.poolCount !== 19) errors.push(`20 以内「必须退位」除法题池应为 19，实际 ${mustDiv.poolCount}`)
}
// 连加连减调换加数位置算不同题目：10 以内连加共 120 道不同算式，100 题应全不重复
{
  const r = generateChain({ mode: 'add', max: 10, rule: 'any', count: 100, seed: 1 })
  if (r.poolCount !== 120) errors.push(`10 以内连加题池应为 120，实际 ${r.poolCount}`)
  if (r.uniqueCount !== 100) errors.push(`10 以内连加 100 题应全不重复，实际 ${r.uniqueCount}`)
  // 题量 = 池大小时应恰好出满全部不同算式（2+3+4 与 3+2+4 各一道）
  const full = generateChain({ mode: 'add', max: 10, rule: 'any', count: 120, seed: 1 })
  if (full.uniqueCount !== 120) errors.push(`10 以内连加 120 题应出满 120 道不同算式，实际 ${full.uniqueCount}`)
  const exprs = new Set(full.problems.map((p) => `${p.a}+${p.b}+${p.c}`))
  if (!exprs.has('2+3+4') || !exprs.has('3+2+4')) errors.push('连加应把 2+3+4 与 3+2+4 算作不同的题')
}

// ---------- 时间单位换算 ----------
const UNIT_SEC = { 天: 86400, 时: 3600, 分: 60, 秒: 1 }
const UNIT_ORDER = ['天', '时', '分', '秒']
function parseUnits(str) {
  const re = /(\d+)(天|时|分|秒)/g
  const out = []
  let m
  let consumed = 0
  while ((m = re.exec(str))) {
    if (m.index !== consumed) return null
    consumed = re.lastIndex
    out.push({ value: Number(m[1]), unit: m[2] })
  }
  if (consumed !== str.length || !out.length) return null
  return out
}
const secsOf = (parts) => parts.reduce((s, p) => s + p.value * UNIT_SEC[p.unit], 0)
let timeChecked = 0
for (const level of timeLevels.map((l) => l.value)) {
  for (const seed of seeds) {
    for (const count of counts) {
      const { problems, uniqueCount } = generateTimeConvert({ level, count, seed })
      const tag = `时间 ${level}/${seed}/${count}`
      if (problems.length !== count) {
        errors.push(`${tag} 题量不符 ${problems.length}`)
        continue
      }
      const keys = new Set()
      problems.forEach((p, idx) => {
        timeChecked += 1
        if (p.no !== idx + 1) errors.push(`${tag} 题号不连续 #${idx}`)
        const parts = p.answerText.split(' = ')
        if (parts.length !== 2) {
          errors.push(`${tag} answerText 格式异常: ${p.answerText}`)
          return
        }
        const lhs = parseUnits(parts[0])
        const rhs = parseUnits(parts[1])
        if (!lhs || !rhs) {
          errors.push(`${tag} 单位解析失败: ${p.answerText}`)
          return
        }
        if (secsOf(lhs) !== secsOf(rhs)) errors.push(`${tag} 换算不等: ${p.answerText}`)
        // 单位结构：复合单位内部必须相邻（如 时+分、分+秒、天+时）；单侧单位必须出现在另一侧
        const adjacent = (arr) =>
          arr.every(
            (p, k) => k === 0 || Math.abs(UNIT_ORDER.indexOf(p.unit) - UNIT_ORDER.indexOf(arr[k - 1].unit)) === 1
          )
        if (lhs.length > 1 && !adjacent(lhs)) errors.push(`${tag} 左侧复合单位不相邻: ${p.answerText}`)
        if (rhs.length > 1 && !adjacent(rhs)) errors.push(`${tag} 右侧复合单位不相邻: ${p.answerText}`)
        if (lhs.length === 1 && rhs.length === 1) {
          if (Math.abs(UNIT_ORDER.indexOf(lhs[0].unit) - UNIT_ORDER.indexOf(rhs[0].unit)) !== 1) {
            errors.push(`${tag} 非相邻单位换算: ${p.answerText}`)
          }
        } else {
          const single = lhs.length === 1 ? lhs[0] : rhs[0]
          const multi = lhs.length === 1 ? rhs : lhs
          if (!multi.some((p) => p.unit === single.unit)) {
            errors.push(`${tag} 单侧单位未出现在复合侧: ${p.answerText}`)
          }
        }
        if (level === 'basic') {
          if (lhs.length !== 1 || rhs.length !== 1) errors.push(`${tag} 基础换算不应出现复合单位: ${p.answerText}`)
        } else if (lhs.length < 2 && rhs.length < 2) {
          errors.push(`${tag} 进阶换算缺少复合单位: ${p.answerText}`)
        }
        // 填空段与 answerText 对应：把文本拼接应还原 answerText
        const joined = p.segments.map((s) => (s.text !== undefined ? s.text : s.ans)).join('')
        if (joined !== p.answerText) errors.push(`${tag} 段拼接与 answerText 不一致: ${p.answerText}`)
        if (!p.segments.some((s) => s.ans !== undefined)) errors.push(`${tag} 无填空段: ${p.answerText}`)
        keys.add(p.answerText)
      })
      if (keys.size !== uniqueCount) errors.push(`${tag} uniqueCount 错误 ${uniqueCount} vs ${keys.size}`)
    }
  }
}
// 基础换算 100 题应全部不重复（题池 104 题）
{
  const { uniqueCount } = generateTimeConvert({ level: 'basic', count: 100, seed: 3 })
  if (uniqueCount !== 100) errors.push(`基础换算 100 题应全不重复，实际 ${uniqueCount}`)
}
// 确定性
for (const level of ['basic', 'advanced']) {
  const a = JSON.stringify(generateTimeConvert({ level, count: 30, seed: 8 }))
  const b = JSON.stringify(generateTimeConvert({ level, count: 30, seed: 8 }))
  const c = JSON.stringify(generateTimeConvert({ level, count: 30, seed: 9 }))
  if (a !== b) errors.push(`时间确定性失败 ${level}`)
  if (a === c) errors.push(`时间不同种子结果相同 ${level}`)
}

// ---------- 认识钟表 ----------
let clockChecked = 0
for (const tick of clockTicks.map((t) => t.value)) {
  for (const seed of seeds) {
    for (const count of counts) {
      const { problems, uniqueCount } = generateClock({ tick, count, seed })
      const tag = `钟表 ${tick}/${seed}/${count}`
      if (problems.length !== count) {
        errors.push(`${tag} 题量不符 ${problems.length}`)
        continue
      }
      const allowed = clockTickMinutes[tick]
      const keys = new Set()
      problems.forEach((p, idx) => {
        clockChecked += 1
        if (p.no !== idx + 1) errors.push(`${tag} 题号不连续 #${idx}`)
        if (!(p.hour >= 1 && p.hour <= 12)) errors.push(`${tag} 时越界 ${p.hour}`)
        if (!allowed.includes(p.minute)) errors.push(`${tag} 分钟不在刻度内 ${p.minute}`)
        if (p.answerText !== clockAnswer(p.hour, p.minute)) errors.push(`${tag} answerText 异常 ${p.answerText}`)
        keys.add(`${p.hour}:${p.minute}`)
      })
      if (keys.size !== uniqueCount) errors.push(`${tag} uniqueCount 错误 ${uniqueCount} vs ${keys.size}`)
      // 题池上限内的题量应全部不重复
      if (count <= 12 * allowed.length && uniqueCount !== count) {
        errors.push(`${tag} 题池足够却出现重复: ${uniqueCount}/${count}`)
      }
    }
  }
}
// 刻度集合自检
if (clockTickMinutes['hour-half'].join(',') !== '0,30') errors.push('整时与半时刻度异常')
if (!clockTickMinutes.five.every((m) => m % 5 === 0) || clockTickMinutes.five.length !== 12) {
  errors.push('5 分钟间隔刻度异常')
}
if (clockTickMinutes.any.length !== 60) errors.push('任意刻度异常')
{
  const a = JSON.stringify(generateClock({ tick: 'five', count: 30, seed: 8 }))
  const b = JSON.stringify(generateClock({ tick: 'five', count: 30, seed: 8 }))
  const c = JSON.stringify(generateClock({ tick: 'five', count: 30, seed: 9 }))
  if (a !== b) errors.push('钟表确定性失败')
  if (a === c) errors.push('钟表不同种子结果相同')
}

// ---------- 应用题 ----------
// 由 facts 独立复算答案，避免只是复述生成器自己的结果
function wordExpected(p) {
  const f = p.facts
  switch (p.kind) {
    case 'queue':
      return f.v === 1 ? f.a + f.b - 1 : f.n - f.a + 1
    case 'gap':
      return (f.n - 1) * f.t
    case 'tree':
      if (f.v === 1 || f.v === 5) return f.L / f.d + 1
      if (f.v === 2 || f.v === 6) return f.L / f.d - 1
      if (f.v === 3) return f.L / f.d
      return (f.n - 1) * f.d
    case 'stairs':
      return f.v === 1 ? (f.n - 1) * f.s : (f.t / (f.a - 1)) * (f.b - 1)
    case 'rope':
      if (f.v === 1) return (f.n - 1) * f.t
      if (f.v === 2) return f.L / f.d - 1
      if (f.v === 3) return f.n - 1
      if (f.v === 4) return f.n + 1
      return f.n * f.t
    case 'overlap':
      return f.v === 1 ? f.a + f.b - f.c : 2 * f.a - f.b
    case 'inclusion':
      return f.v === 1 ? f.a + f.b - f.c : f.N - (f.a + f.b - f.c)
    case 'age':
      if (f.v === 1) return f.a - f.b
      if (f.v === 2) return f.a / f.b
      if (f.v === 3) return f.b + f.d + f.x
      return f.a + f.b + 2 * f.x
    case 'multiple':
      if (f.v === 1) return f.a * f.b
      if (f.v === 2) return f.a * (f.b + 1)
      if (f.v === 3) return f.a * (f.b - 1)
      return f.c / f.b
    case 'sumdiff':
      if (f.v === 1) return (f.S + f.D) / 2
      if (f.v === 2) return (f.S - f.D) / 2
      return (f.C / 2 + f.D) / 2
    case 'half':
      return f.v <= 2 ? f.r * 4 : (f.d + f.r) * 2
    case 'return':
      return f.v === 1 ? f.d * 2 : f.t * 2 - f.k
    case 'money':
      if (f.v === 1 || f.v === 4) return f.a - f.b
      if (f.v === 2) return f.c - f.b
      return f.a + f.b
    case 'groceries':
      if (f.v === 1) return f.a * f.b
      if (f.v === 2) return f.a * f.b + f.c * f.d
      return f.m - f.a * f.b
    case 'profit':
      return f.v === 1 ? (f.e + f.f) / (f.b - f.a) : (f.e - f.g) / (f.b - f.a)
    case 'chicken': {
      // v1 鸡兔、v3 鹤龟：2 只脚的是「a」，4 只脚的是「b」；v2 汽车 4 轮是 a、摩托车 2 轮是 b
      if (f.v === 1 || f.v === 3) {
        const a = (4 * f.heads - f.legs) / 2
        return { a, b: f.heads - a }
      }
      const a = (f.wheels - 2 * f.heads) / 2
      return { a, b: f.heads - a }
    }
    case 'cow': {
      const g = (f.n2 * f.d2 - f.n1 * f.d1) / (f.d2 - f.d1)
      const G = (f.n1 - g) * f.d1
      return G / (f.n3 - g)
    }
    case 'grouping': {
      const n = f.digits.length
      const perm = (nn, kk) => {
        let r = 1
        for (let i = 0; i < kk; i += 1) r *= nn - i
        return r
      }
      let total = perm(n, f.len)
      if (f.digits.includes(0)) total -= perm(n - 1, f.len - 1)
      return total
    }
    default:
      return null
  }
}

let wordChecked = 0
const wordKinds = wordProblemTypes.map((t) => t.value)
const figureKinds = new Set()
for (const kind of [...wordKinds, WORD_MIX]) {
  for (const seed of seeds) {
    for (const count of counts) {
      const { problems, uniqueCount } = generateWordProblems({ kind, count, seed })
      const tag = `应用 ${kind}/${seed}/${count}`
      if (problems.length !== count) {
        errors.push(`${tag} 题量不符 ${problems.length}`)
        continue
      }
      const keys = new Set()
      problems.forEach((p, idx) => {
        wordChecked += 1
        if (p.no !== idx + 1) errors.push(`${tag} 题号不连续 #${idx}`)
        if (kind !== WORD_MIX && p.kind !== kind) errors.push(`${tag} 混入其他分类 ${p.kind}`)
        if (!wordKinds.includes(p.kind)) errors.push(`${tag} 未知分类 ${p.kind}`)
        if (!p.text || !p.text.endsWith('？') || p.text.length < 12) {
          errors.push(`${tag} 题干异常: ${p.text}`)
        }
        if (!p.solution || p.solution.length < 6) errors.push(`${tag} 缺少解析: ${p.text}`)
        if (!p.figure || !p.figure.svg || !p.figure.caption) {
          errors.push(`${tag} 缺少示意图: ${p.kind} ${JSON.stringify(p.facts)}`)
        } else {
          const svg = p.figure.svg
          figureKinds.add(p.kind)
          if (!svg.startsWith('<svg ') || !svg.endsWith('</svg>')) errors.push(`${tag} 示意图 SVG 结构异常: ${p.kind}`)
          if (!/viewBox="0 0 360 \d+"/.test(svg)) errors.push(`${tag} 示意图缺少 viewBox: ${p.kind}`)
          if (/undefined|NaN|Infinity|\[object/.test(`${svg}${p.figure.caption}`)) {
            errors.push(`${tag} 示意图含异常值: ${p.kind} ${JSON.stringify(p.facts)}`)
          }
          if (p.figure.caption.length < 8) errors.push(`${tag} 示意图图注过短: ${p.kind}`)
          // 示意图必须带上本题的关键数字（至少出现一个 facts 中的数值），防止画图与题目脱节
          const nums = Object.values(p.facts).flatMap((v) => (Array.isArray(v) ? v : typeof v === 'number' ? [v] : []))
          const shown = nums.some((n) => n >= 2 && (svg.includes(String(n)) || p.figure.caption.includes(String(n))))
          if (!shown) errors.push(`${tag} 示意图未标注题中数字: ${p.kind}`)
        }
        if (/undefined|NaN|Infinity|\[object|null/.test(`${p.text}${p.answerText}${p.solution}`)) {
          errors.push(`${tag} 文本含异常值: ${p.text}`)
        }
        const exp = wordExpected(p)
        if (exp === null) {
          errors.push(`${tag} 无法复算 ${p.kind}`)
          return
        }
        if (JSON.stringify(exp) !== JSON.stringify(p.answerValue)) {
          errors.push(`${tag} 答案复算不符 ${JSON.stringify(p.facts)} 期望=${JSON.stringify(exp)} 实际=${JSON.stringify(p.answerValue)} ${p.text}`)
          return
        }
        if (typeof exp === 'number') {
          if (!Number.isInteger(exp) || exp < 1) errors.push(`${tag} 答案非正整数 ${exp}: ${p.text}`)
          if (!p.answerText.startsWith(`${exp} `)) errors.push(`${tag} answerText 不一致: ${p.answerText}`)
        } else if (p.kind === 'chicken') {
          if (exp.a < 1 || exp.b < 1) errors.push(`${tag} 鸡兔同笼解非正 ${JSON.stringify(exp)}`)
          let want
          if (p.facts.v === 1) want = `鸡${exp.a}只，兔${exp.b}只`
          else if (p.facts.v === 2) want = `汽车${exp.a}辆，摩托车${exp.b}辆`
          else want = `鹤${exp.a}只，龟${exp.b}只`
          if (p.answerText !== want) errors.push(`${tag} 鸡兔同笼答语不符: ${p.answerText} vs ${want}`)
          if (p.facts.v === 1 || p.facts.v === 3) {
            if (p.facts.legs !== exp.a * 2 + exp.b * 4) errors.push(`${tag} 脚数/腿数不符`)
          } else if (p.facts.wheels !== exp.a * 4 + exp.b * 2) {
            errors.push(`${tag} 轮子数不符`)
          }
        }
        // 题面中的数字必须与 facts 一致且不出现 0 元 / 0 人这类不合理条件（0 只出现在含 0 的数字卡片里）
        keys.add(`${p.kind}|${p.text}`)
      })
      if (keys.size !== uniqueCount) errors.push(`${tag} uniqueCount 错误 ${uniqueCount} vs ${keys.size}`)
      // 单套内不重复
      if (uniqueCount !== count) errors.push(`${tag} 同套出现重复题: ${uniqueCount}/${count}`)
      if (kind === WORD_MIX && count >= 20) {
        const distinct = new Set(problems.map((p) => p.kind)).size
        if (distinct < Math.min(wordKinds.length, count) * 0.5) {
          errors.push(`${tag} 混合类型过少: ${distinct}`)
        }
      }
    }
  }
}

// 18 类应用题都必须有示意图（each kind 至少出现在一次生成结果里）
for (const kind of wordKinds) {
  if (!figureKinds.has(kind)) errors.push(`应用题 ${kind} 没有生成示意图`)
}

// 分类与分组自检：7 + 7 + 3 + 1 = 18 类，混合生成选项在首位
{
  const countsByGroup = {}
  for (const t of wordProblemTypes) countsByGroup[t.groupKey] = (countsByGroup[t.groupKey] || 0) + 1
  if (
    wordProblemTypes.length !== 18 ||
    countsByGroup.interval !== 7 ||
    countsByGroup.quantity !== 7 ||
    countsByGroup.classic !== 3 ||
    countsByGroup.other !== 1
  ) {
    errors.push(`应用题分类数量异常: ${JSON.stringify(countsByGroup)}`)
  }
  if (wordProblemTypes.map((t) => t.value).join(',') !==
    'queue,gap,tree,stairs,rope,overlap,inclusion,age,multiple,sumdiff,half,return,money,groceries,profit,chicken,cow,grouping') {
    errors.push('应用题分类顺序异常')
  }
  if (wordProblemOptions[0].value !== WORD_MIX) errors.push('应用题下拉首项应为混合生成')
  // 每个分类都应能单独选出 100 道不重复的题（题池 > 单套上限）
  for (const kind of wordKinds) {
    const { uniqueCount } = generateWordProblems({ kind, count: 100, seed: 20261231 })
    if (uniqueCount !== 100) errors.push(`应用题 ${kind} 无法凑出 100 道不重复的题: ${uniqueCount}`)
  }
  // 详细解题思路：每类都要有数量关系式（中高年级）与口语化提示（低年级）
  for (const kind of wordKinds) {
    if (!wordModel(kind) || wordModel(kind).length < 10) errors.push(`应用题 ${kind} 缺少数量关系式`)
    if (!wordKidTip(kind) || wordKidTip(kind).length < 10) errors.push(`应用题 ${kind} 缺少低年级提示`)
  }
}

// ---------- 应用题 · 按一至六年级适配 ----------
let wordGradeChecked = 0
{
  const gradeList = [1, 2, 3, 4, 5, 6]
  if (wordGrades.map((g) => g.value).join(',') !== '0,1,2,3,4,5,6') {
    errors.push('年级选项应为 不限 + 一至六年级')
  }
  // 讲解深度分层：1–2 low、3–4 mid、5–6 high、0 all
  if (
    wordStageOf(1) !== 'low' || wordStageOf(2) !== 'low' ||
    wordStageOf(3) !== 'mid' || wordStageOf(4) !== 'mid' ||
    wordStageOf(5) !== 'high' || wordStageOf(6) !== 'high' || wordStageOf(0) !== 'all'
  ) {
    errors.push('年级讲解深度分层异常')
  }
  // 真题型进度口径：低年级不出经典模型与容斥，五年级起才出牛吃草
  if (wordKindsForGrade(1).some((k) => ['cow', 'chicken', 'profit', 'inclusion', 'tree', 'grouping'].includes(k))) {
    errors.push('一年级不应出现超纲模型题型')
  }
  if (wordKindsForGrade(4).includes('cow')) errors.push('牛吃草不应在四年级出现')
  if (!wordKindsForGrade(5).includes('cow')) errors.push('牛吃草应在五年级出现')
  if (wordKindsForGrade(6).length !== 18) errors.push('六年级应可出全部 18 类')
  // 可出题型随年级单调不减
  for (let i = 1; i < gradeList.length; i += 1) {
    const prev = wordKindsForGrade(gradeList[i - 1])
    const cur = wordKindsForGrade(gradeList[i])
    if (!prev.every((k) => cur.includes(k))) errors.push(`年级 ${gradeList[i]} 可出题型少于低年级`)
  }
  // 每年级：各可出分类与混合生成都能凑齐 100 道不重复，且题面数字与答案不超过该年级上限
  for (const grade of gradeList) {
    const allowed = wordKindsForGrade(grade)
    const cap = wordGradeCap(grade)
    for (const kind of allowed) {
      const tag = `应用 ${grade} 年级 ${kind}`
      const r = generateWordProblems({ kind, count: 100, seed: 20261231, grade })
      if (r.uniqueCount !== 100) errors.push(`${tag} 无法凑出 100 道不重复的题: ${r.uniqueCount}`)
      for (const p of r.problems) {
        wordGradeChecked += 1
        if (p.kind !== kind) errors.push(`${tag} 混入其他分类 ${p.kind}`)
        if (!wordFitsCap(p, grade)) errors.push(`${tag} 超出数字上限 ${cap}: ${p.text}`)
        if (!p.idea || p.idea.length < 10) errors.push(`${tag} 缺少思路分析: ${p.text}`)
        if (!Array.isArray(p.steps) || p.steps.length < 1) errors.push(`${tag} 缺少分步解答: ${p.text}`)
        for (const s of p.steps) {
          if (!s.title || !s.expr) errors.push(`${tag} 步骤字段缺失: ${JSON.stringify(s)}`)
        }
        if (/undefined|NaN|Infinity|\[object|null/.test(`${p.idea}${JSON.stringify(p.steps)}`)) {
          errors.push(`${tag} 思路含异常值: ${p.text}`)
        }
      }
    }
    for (const seed of seeds) {
      for (const count of [10, 50, 100]) {
        const r = generateWordProblems({ kind: WORD_MIX, count, seed, grade })
        wordGradeChecked += r.problems.length
        if (r.uniqueCount !== count) errors.push(`应用 ${grade} 年级 混合/${seed}/${count} 出现重复`)
        for (const p of r.problems) {
          if (!allowed.includes(p.kind)) errors.push(`应用 ${grade} 年级 混合生成出现超纲类型 ${p.kind}`)
          if (!wordFitsCap(p, grade)) errors.push(`应用 ${grade} 年级 混合生成超出数字上限 ${cap}: ${p.text}`)
        }
      }
    }
    // 传入本年级不可出的类型时回退为混合生成，不会混入超纲题
    for (const k of wordKinds.filter((x) => !allowed.includes(x)).slice(0, 3)) {
      const r = generateWordProblems({ kind: k, count: 20, seed: 5, grade })
      if (r.problems.some((p) => !allowed.includes(p.kind))) errors.push(`应用 ${grade} 年级 传入 ${k} 未回退为可出类型`)
    }
    // 下拉选项只列本年级可出的类型
    const opts = wordKindOptions(grade)
    if (opts[0].value !== WORD_MIX) errors.push(`应用 ${grade} 年级 类型下拉首项应为混合生成`)
    if (opts.length !== allowed.length + 1) errors.push(`应用 ${grade} 年级 类型下拉数量异常 ${opts.length}`)
  }
  // 不同年级同一类型 + 同一种子应产出不同的题（种子含年级）
  const g1 = JSON.stringify(generateWordProblems({ kind: 'queue', count: 10, seed: 7, grade: 1 }))
  const g3 = JSON.stringify(generateWordProblems({ kind: 'queue', count: 10, seed: 7, grade: 3 }))
  if (g1 === g3) errors.push('不同年级同种子结果应不同')
}
// 确定性 + 不同种子结果不同
for (const kind of [WORD_MIX, 'queue', 'cow', 'chicken', 'grouping']) {
  const a = JSON.stringify(generateWordProblems({ kind, count: 30, seed: 8 }))
  const b = JSON.stringify(generateWordProblems({ kind, count: 30, seed: 8 }))
  const c = JSON.stringify(generateWordProblems({ kind, count: 30, seed: 9 }))
  if (a !== b) errors.push(`应用题确定性失败 ${kind}`)
  if (a === c) errors.push(`应用题不同种子结果相同 ${kind}`)
}

// ---------- 注册表（math-practice.js）----------
for (const t of practiceTypes) {
  const spec = getPracticeSpec(t.value)
  const cfg = spec.normalize({})
  const out = spec.generate(cfg)
  if (spec.isImageType) {
    if (out.pages.length !== 4) errors.push(`注册表 ${t.value} 题卡页数错误`)
  } else {
    if (out.problems.length !== cfg.count) errors.push(`注册表 ${t.value} 默认生成题量错误`)
    if (!out.problems.every((p) => p.answerText)) errors.push(`注册表 ${t.value} 缺少 answerText`)
  }
  const groups = spec.groups(cfg)
  for (const g of groups) {
    if (!g.options.some((o) => String(o.value) === String(g.value))) {
      errors.push(`注册表 ${t.value} 分组 ${g.key} 当前值不在选项内`)
    }
  }
  if (!spec.sheetTitle(cfg) || !spec.sheetMeta(cfg)) errors.push(`注册表 ${t.value} 缺少标题/副标题`)
  // ans 幂等：setOption / reseed / switchType 会把已归一化的 cfg（ans 为布尔值）展开后再归一化，
  // 若只识别字符串 '0'，隐藏答案后点任何其他按钮都会把 ans 变回 true（答案被自动打开）
  const off = spec.normalize({ ans: '0', rows: '5' })
  const afterOption = spec.normalize({ ...off, count: 10 })
  const afterReseed = spec.normalize({ ...off, seed: 654321 })
  if (off.ans !== false || afterOption.ans !== false || afterReseed.ans !== false) {
    errors.push(`注册表 ${t.value} 归一化后 ans=false 再次归一化丢失（点其他按钮会自动打开答案）`)
  }
  if (spec.normalize({ ...spec.normalize({ ans: '1' }), count: 10 }).ans !== true) {
    errors.push(`注册表 ${t.value} 归一化后 ans=true 未保持`)
  }
  if (spec.normalize({ ans: 0 }).ans !== false || spec.normalize({ ans: false }).ans !== false) {
    errors.push(`注册表 ${t.value} 布尔/数字 0 未识别为隐藏答案`)
  }
}
// 归一化：非法值与不可用规则回退
{
  const chain = getPracticeSpec('chain')
  const c1 = chain.normalize({ mode: 'add', max: '10', rule: 'carry', format: 'vertical' })
  if (c1.rule !== 'any') errors.push('连加 10 以内 carry 未回退为 any')
  const c2 = chain.normalize({ mode: 'add', max: '20', rule: 'carry' })
  if (c2.rule !== 'carry') errors.push('连加 20 以内 carry 不应被回退')
  const clamp = chain.normalize({ count: '7', cols: '9', rows: '99', seed: '-5', ans: '0' })
  if (clamp.count !== 20 || clamp.cols !== 4 || clamp.rows !== 5 || clamp.seed !== 1 || clamp.ans !== false) {
    errors.push(`非法参数归一化失败: ${JSON.stringify(clamp)}`)
  }
  const muldiv = getPracticeSpec('muldiv')
  const m1 = muldiv.normalize({ mode: 'div', format: 'vertical', max: '1000', rule: 'no' })
  if (m1.mode !== 'div' || m1.format !== 'vertical' || m1.max !== 1000 || m1.rule !== 'no') {
    errors.push('乘除参数归一化失败')
  }
  const word = getPracticeSpec('word')
  const w1 = word.normalize({ kind: 'cow', cols: '4', rows: '8', count: '10', seed: '123' })
  if (w1.kind !== 'cow' || w1.cols !== 1 || w1.rows !== 8 || w1.count !== 10 || w1.seed !== 123 || w1.grade !== 0) {
    errors.push(`应用题参数归一化失败: ${JSON.stringify(w1)}`)
  }
  const w2 = word.normalize({ kind: 'not-a-kind' })
  if (w2.kind !== WORD_MIX) errors.push('应用题非法类型未回退为混合生成')
  const w3 = word.normalize({})
  if (w3.kind !== WORD_MIX || w3.cols !== 1 || w3.grade !== 0) errors.push('应用题默认配置异常')
  const wg = word.groups(w3)
  if (
    wg.length !== 2 ||
    wg[0].key !== 'grade' ||
    wg[1].key !== 'kind' ||
    wg[1].control !== 'select' ||
    !wg[1].options.some((o) => o.value === w3.kind)
  ) {
    errors.push('应用题分组配置异常')
  }
  // 年级归一化：非法年级回退不限；年级与类型不匹配时类型回退混合
  const w4 = word.normalize({ grade: '9', kind: 'cow' })
  if (w4.grade !== 0 || w4.kind !== 'cow') errors.push(`非法年级未回退不限: ${JSON.stringify(w4)}`)
  const w5 = word.normalize({ grade: '1', kind: 'cow' })
  if (w5.grade !== 1 || w5.kind !== WORD_MIX) errors.push(`一年级传牛吃草未回退混合: ${JSON.stringify(w5)}`)
  const w6 = word.normalize({ grade: '3', kind: 'tree' })
  if (w6.grade !== 3 || w6.kind !== 'tree') errors.push(`三年级植树类型归一化失败: ${JSON.stringify(w6)}`)
  const kindGroup1 = word.groups(w5).find((g) => g.key === 'kind')
  if (!kindGroup1 || kindGroup1.options.some((o) => o.value === 'cow')) {
    errors.push('一年级类型下拉不应出现牛吃草')
  }
  if (!word.sheetTitle(w6).includes('三年级')) errors.push(`应用题标题应含年级: ${word.sheetTitle(w6)}`)
  if (!word.cardBody(w6, 20).includes('三年级')) errors.push('应用题说明应含年级适配信息')
  if (practiceTypes.map((x) => x.value).join(',') !== 'arith,chain,muldiv,time,clock,word,fun') {
    errors.push('题型注册顺序异常')
  }
}

// ---------- 趣味数学（数字开花题卡，花心随机、花瓣跟随，字号位置参考原图） ----------
function evalFunExpr(text, maxOperand = 10) {
  const m = /^(\d+)([+\-])(\d+)$/.exec(text)
  if (!m) return null
  const a = Number(m[1]), b = Number(m[3])
  if (a > maxOperand || b > maxOperand) return null
  if (m[2] === '-' && a < b) return null
  return m[2] === '+' ? a + b : a - b
}
// 穷举所有候选算式（花心 0..10，10 以内加减且结果非负），独立复算验证方法本身无错
let funCandidates = 0
for (let target = 0; target <= 10; target++) {
  for (let a = 0; a <= target; a++) {
    const e = `${a}+${target - a}`
    if (evalFunExpr(e) !== target) errors.push(`候选加法算式错误: ${e} != ${target}`)
    funCandidates++
  }
  for (let a = target; a <= 10; a++) {
    const e = `${a}-${a - target}`
    if (evalFunExpr(e) !== target) errors.push(`候选减法算式错误: ${e} != ${target}`)
    funCandidates++
  }
}
if (funCandidates !== 132) errors.push(`候选算式总数异常: ${funCandidates}`)
{
  if (FUN_MATH_SHEET.widthMm !== 297 || FUN_MATH_SHEET.heightMm !== 210) {
    errors.push('趣味数学纸张应为 A4 横向 297 × 210 mm')
  }
  if (!(FUN_MATH_SHEET.imageHeightMm > 0 && FUN_MATH_SHEET.imageHeightMm <= FUN_MATH_SHEET.heightMm)) {
    errors.push('趣味数学题卡图高应不超过 A4 横向短边')
  }
  if (funMathSheetStyle.width !== '297mm' || funMathSheetStyle.height !== '210mm') {
    errors.push('趣味数学纸张内联尺寸异常')
  }
  if (funMathImageStyle.height !== `${FUN_MATH_SHEET.imageHeightMm}mm`) {
    errors.push('趣味数学题卡图高内联尺寸异常')
  }
  if (funMathPages.length !== 4) errors.push('趣味数学应有 4 张数字开花题卡')
  if (new Set(funMathPages.map((p) => p.id)).size !== funMathPages.length) errors.push('题卡 id 重复')
  if (new Set(funMathPages.map((p) => p.src)).size !== funMathPages.length) errors.push('题卡图片路径重复')
  for (const p of funMathPages) {
    const file = join(ROOT, 'public', p.src)
    if (!existsSync(file)) { errors.push(`题卡底图缺失: ${p.src}`); continue }
    const buf = readFileSync(file)
    if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
      errors.push(`题卡底图不是 WebP 格式: ${p.src}`)
    }
    if (buf.length < 100 * 1024) errors.push(`题卡底图过小: ${p.src} (${buf.length}B)`)
  }
  if (selectedFunMathPages(FUN_MATH_ALL).length !== 4) errors.push('全部题卡选择异常')
  if (selectedFunMathPages('nope').length !== 4) errors.push('非法题卡选择应回退全部')
  for (const p of funMathPages) {
    const one = selectedFunMathPages(p.id)
    if (one.length !== 1 || one[0].id !== p.id) errors.push(`单张题卡选择异常: ${p.id}`)
  }
  if (funMathSelectionOptions.length !== 5) errors.push('题卡选择项应为全部 + 4 张')
  // 四张底图只清理原图文字区，保留轮廓与上下层关系；文字字号与位置来自原图实测坐标表
  for (const p of funMathPages) {
    if (p.src !== `/fun-math/flower-${p.no}-clean.webp`) errors.push(`题卡底图路径异常: ${p.id}`)
    const L = FUN_MATH_LAYOUT[p.no]
    if (!L) { errors.push(`缺少题卡文字坐标表: ${p.no}`); continue }
    if (L.baseSrc !== p.src) errors.push(`底图与坐标表不一致: ${p.no}`)
    if (L.fullEquation !== (p.id === 'flower-4')) errors.push(`完整等式标记异常: ${p.id}`)
    if (L.centers.length < 4 || L.petals.length % L.centers.length !== 0) {
      errors.push(`花心与花瓣文字数量不成整比: ${p.no}`)
    }
    for (const t of [...L.centers, ...L.petals]) {
      if (!(t.x > 0 && t.x < 2000 && t.y > 0 && t.y < 2000 && t.size >= 40 && t.size <= 190)) {
        errors.push(`文字坐标或字号越界: ${p.no} [${t.x},${t.y},${t.size}]`)
      }
      if ('padW' in t || 'padH' in t) errors.push(`文字坐标表残留遮盖矩形参数: ${p.no}`)
    }
  }
  if (generateFunMathPage({ no: 99 }, 1) !== null) errors.push('未知题卡应返回 null')
  // 随机生成：花心得数 4..9，花瓣算式跟随花心且结果恒等；同 seed 确定性、不同 seed 换题
  // 覆盖 50 个顺序种子 + 50 个任意随机种子，逐条独立复算所有花瓣算式
  const funSeeds = Array.from({ length: 50 }, (_, i) => i + 1)
    .concat(Array.from({ length: 50 }, () => Math.floor(Math.random() * 2147483647) + 1))
  const signatures = new Set()
  const seenTargets = new Set()
  for (const seed of funSeeds) {
    const pages = generateFunMathPages(funMathPages, seed)
    if (pages.length !== 4) errors.push(`随机生成页数异常 seed=${seed}`)
    if (JSON.stringify(pages) !== JSON.stringify(generateFunMathPages(funMathPages, seed))) {
      errors.push(`随机生成不确定性 seed=${seed}`)
    }
    signatures.add(JSON.stringify(pages))
    pages.forEach((g, idx) => {
      const p = funMathPages[idx], L = FUN_MATH_LAYOUT[p.no]
      if (!g || g.id !== p.id || g.fullEquation !== Boolean(L.fullEquation)) {
        errors.push(`随机生成元数据异常: ${p.id}`)
        return
      }
      const perFlower = L.petals.length / L.centers.length
      if (g.flowers.length !== L.centers.length) errors.push(`花心数量不符: ${p.id}`)
      // 同一张卡内的花心得数必须互不相同（4..9 无放回抽取）
      const pageTargets = g.flowers.map((f) => f.target)
      if (new Set(pageTargets).size !== pageTargets.length) {
        errors.push(`同卡花心得数重复: ${p.id} ${pageTargets.join(',')}`)
      }
      g.flowers.forEach((f, fi) => {
        if (!Number.isInteger(f.target) || f.target < 4 || f.target > 9) {
          errors.push(`花心得数越界: ${p.id} #${fi} ${f.target}`)
        }
        seenTargets.add(f.target)
        if (f.x !== L.centers[fi].x || f.y !== L.centers[fi].y || f.size !== L.centers[fi].size) {
          errors.push(`花心文字位置/字号未参照原图: ${p.id} #${fi}`)
        }
        if (f.petals.length !== perFlower) errors.push(`花瓣算式数量不符: ${p.id} #${fi}`)
        const used = new Set()
        f.petals.forEach((pet, qi) => {
          const q = L.petals[fi * perFlower + qi]
          if (pet.x !== q.x || pet.y !== q.y || pet.size !== q.size) {
            errors.push(`花瓣文字位置/字号未参照原图: ${p.id} #${fi}.${qi}`)
          }
          const text = g.fullEquation ? `${pet.text}`.replace(`=${f.target}`, '') : pet.text
          if (g.fullEquation && !pet.text.endsWith(`=${f.target}`)) {
            errors.push(`第 4 张花瓣未印完整等式: ${pet.text}`)
          }
          const val = evalFunExpr(text, g.fullEquation ? 9 : 10)
          if (val !== f.target) errors.push(`花瓣算式结果不等于花心: ${p.id} ${pet.text} vs ${f.target}`)
          if (used.has(text)) errors.push(`同朵花花瓣算式重复: ${p.id} ${text}`)
          used.add(text)
        })
      })
    })
  }
  if (signatures.size !== funSeeds.length) errors.push('不同 seed 未产生不同随机题卡')
  if (seenTargets.size !== 6) errors.push(`随机花心未覆盖 4..9: ${[...seenTargets].join(',')}`)
  const fun = getPracticeSpec('fun')
  if (!fun || !fun.isImageType) errors.push('未注册 fun 图片型题型')
  const c = fun.normalize({})
  if (c.card !== FUN_MATH_ALL || c.count !== 20 || c.cols !== 4 || c.rows !== 5) {
    errors.push(`趣味数学默认归一化异常: ${JSON.stringify(c)}`)
  }
  if (fun.normalize({ card: 'flower-3' }).card !== 'flower-3') errors.push('趣味数学题卡归一化失败')
  if (fun.normalize({ card: 'bad' }).card !== FUN_MATH_ALL) errors.push('趣味数学非法题卡未回退')
  if (fun.groups(c).length !== 1 || fun.groups(c)[0].key !== 'card') errors.push('趣味数学侧栏分组异常')
  if (fun.generate(c).pages.length !== 4) errors.push('趣味数学生成页列表异常')
  if (!fun.cardBody(c).includes('297 × 210 mm')) errors.push('趣味数学说明缺少 A4 横向口径')
  if (!fun.lead.includes('保留外轮廓、去除黑色填充') || !fun.cardBody(c).includes('保留外轮廓、去除黑色填充')) {
    errors.push('趣味数学文案未同步第 4 张空心字口径')
  }
  for (const [key, text] of [['lead', fun.lead], ['cardBody', fun.cardBody(c)], ['hint', fun.hint]]) {
    if (!text.includes('原图')) errors.push(`趣味数学 ${key} 未说明原图口径`)
    if (!text.includes('随机生成')) errors.push(`趣味数学 ${key} 未说明花心随机`)
  }
  if (!fun.cardBody(c).includes('当前显示花瓣算式（答案）') || !fun.cardBody(fun.normalize({ ans: '0' })).includes('当前已关闭答案（花瓣留空')) {
    errors.push('趣味数学说明未随答案开关变化')
  }
  if (!fun.hint.includes('关闭答案') || !fun.hint.includes('换一套')) errors.push('趣味数学提示缺少答案/换套说明')
  const view = readFileSync(join(ROOT, 'src/views/MathArithView.vue'), 'utf8')
  const css = readFileSync(join(ROOT, 'src/styles/main.css'), 'utf8')
  for (const needle of [
    'arith-page--wide', 'arith-scroll--fun', 'v-drag-scroll', 'fun-math__img', 'funMathSheetStyle',
    'funMathImageStyle', 'generateFunMathPages', 'funGenerated[pi]', 'fun-math__overlay',
    'fun-math__center', 'fun-math__expr', 'toggleAnswers', 'reseed',
    "printWith(cfg.ans ? 1 : 0)", '关闭答案', '显示答案',
  ]) {
    if (!view.includes(needle)) errors.push(`视图缺少趣味数学要素: ${needle}`)
  }
  for (const stale of ['fun-math__mask', 'fun-math__outline', 'fun-math__pad']) {
    if (view.includes(stale)) errors.push(`视图残留旧覆盖/遮盖代码: ${stale}`)
  }
  const funQuery = /if \(typeValue === 'fun'\) \{[\s\S]*?return q\s*\}/.exec(view)
  if (!funQuery) errors.push('视图缺少趣味数学 URL 参数分支')
  else {
    if (!funQuery[0].includes('q.ans') || !funQuery[0].includes('q.seed')) {
      errors.push('趣味数学 URL 应包含答案与题组编号参数')
    }
    if (funQuery[0].includes('q.count') || funQuery[0].includes('q.cols')) {
      errors.push('趣味数学 URL 不应掺入题量与行列参数')
    }
  }
  for (const needle of [
    '.arith-sheet--fun',
    '.fun-math__img',
    '.fun-math__overlay',
    'page: paper-landscape',
    'width: 297mm',
    '.arith-page--fun { page: paper-landscape; }',
    'html.print-landscape-doc,',
    'height: 209mm !important;',
    'break-after: avoid;',
  ]) {
    if (!css.includes(needle)) errors.push(`样式缺少趣味数学要素: ${needle}`)
  }
  const mathView = readFileSync(join(ROOT, 'src/views/MathArithView.vue'), 'utf8')
  if (!mathView.includes("classList.toggle('print-landscape-doc', val)")) {
    errors.push('趣味数学应在根元素切换 print-landscape-doc 以避免尾部纵向空白页')
  }
  for (const stale of ['.fun-math__mask', '.fun-math__outline', '.fun-math__pad']) {
    if (css.includes(stale)) errors.push(`样式残留旧覆盖/遮盖规则: ${stale}`)
  }
}

console.log(
  `连加连减 ${chainChecked} 题，乘除 ${muldivChecked} 题，时间换算 ${timeChecked} 题，钟表 ${clockChecked} 题，应用题 ${wordChecked} 题（一至六年级适配 ${wordGradeChecked} 题）`
)
if (errors.length) {
  console.error(`校验失败，共 ${errors.length} 项：`)
  errors.slice(0, 30).forEach((e) => console.error(' -', e))
  process.exit(1)
}
console.log('专项练习新题型校验通过')
