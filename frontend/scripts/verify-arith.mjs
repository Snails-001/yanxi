// 校验加减练习生成器：所有 配置组合（类型 × 范围 × 进位规则 × 题量 × 种子）逐题复算。
import {
  generateArith,
  addCarries,
  subBorrows,
  arithRanges,
  arithCounts,
  arithRules,
  arithCols,
  arithRows,
  arithTitle,
} from '../src/data/arith.js'
import { arithVerticalLayout, verticalDigits, verticalLayoutVars } from '../src/data/arith-layout.js'

const errors = []
const modes = ['add', 'sub', 'mix']
const maxes = arithRanges.map((r) => r.value)
const seeds = [1, 2, 7, 42, 2026, 123456, 999999]

let combos = 0
let questions = 0

function keyOf(p) {
  return `${p.op}${p.a}_${p.b}`
}

for (const mode of modes) {
  for (const max of maxes) {
    for (const rule of arithRules) {
      for (const seed of seeds) {
        for (const count of arithCounts) {
          const { problems, uniqueCount, poolCount } = generateArith({ mode, max, rule, count, seed })
          combos += 1
          if (problems.length !== count) {
            errors.push(`题量不符: ${mode}/${max}/${rule}/${seed}/${count} 实际 ${problems.length}`)
            continue
          }
          problems.forEach((p, idx) => {
            questions += 1
            if (p.no !== idx + 1) errors.push(`题号不连续: ${mode}/${max}/${rule}/${seed} #${idx}`)
            if (p.op !== '+' && p.op !== '-') errors.push(`运算符非法: ${JSON.stringify(p)}`)
            if (mode === 'add' && p.op !== '+') errors.push(`加法练习混入减法: ${mode}/${max}/${rule}/${seed}`)
            if (mode === 'sub' && p.op !== '-') errors.push(`减法练习混入加法: ${mode}/${max}/${rule}/${seed}`)
            if (!Number.isInteger(p.a) || !Number.isInteger(p.b) || !Number.isInteger(p.result)) {
              errors.push(`非整数: ${JSON.stringify(p)}`)
            }
            if (p.a < 1 || p.b < 1 || p.a > max || p.b > max) {
              errors.push(`操作数越界: ${mode}/${max}/${rule}/${seed} ${p.a}${p.op}${p.b}`)
            }
            if (p.op === '+') {
              if (p.a + p.b !== p.result) errors.push(`加法算错: ${p.a}+${p.b}=${p.result}`)
              if (p.result > max) errors.push(`和越界: ${p.a}+${p.b}=${p.result} > ${max}`)
              const carry = addCarries(p.a, p.b)
              if (rule === 'carry' && !carry) errors.push(`应进位未进位: ${p.a}+${p.b}`)
              if (rule === 'no' && carry) errors.push(`应不进位却进位: ${p.a}+${p.b}`)
            } else {
              if (p.a - p.b !== p.result) errors.push(`减法算错: ${p.a}-${p.b}=${p.result}`)
              if (p.result < 1) errors.push(`减法结果非正: ${p.a}-${p.b}=${p.result}`)
              if (p.a < p.b) errors.push(`减法出现负数: ${p.a}-${p.b}`)
              const borrow = subBorrows(p.a, p.b)
              if (rule === 'carry' && !borrow) errors.push(`应退位未退位: ${p.a}-${p.b}`)
              if (rule === 'no' && borrow) errors.push(`应不退位却退位: ${p.a}-${p.b}`)
            }
          })
          const expectUnique = new Set(problems.map(keyOf)).size
          if (expectUnique !== uniqueCount) {
            errors.push(`不重复计数错误: ${mode}/${max}/${rule}/${seed} ${uniqueCount} vs ${expectUnique}`)
          }
          // 题池展开成功时：不同算式数应为 min(题量, 池大小)；重复只能出现在题池用尽之后，
          // 且同一道题最多重复 ⌈题量 / 池大小⌉ 次（重复均匀分散）
          if (poolCount !== null) {
            const tag = `${mode}/${max}/${rule}/${seed}/${count}`
            if (uniqueCount !== Math.min(count, poolCount)) {
              errors.push(`题池用尽判定错误: ${tag} 唯一 ${uniqueCount} 池 ${poolCount}`)
            }
            const keys = problems.map(keyOf)
            const head = keys.slice(0, Math.min(count, poolCount))
            if (new Set(head).size !== head.length) errors.push(`题池未用尽就出现重复: ${tag}`)
            const freq = new Map()
            for (const k of keys) freq.set(k, (freq.get(k) || 0) + 1)
            const maxFreq = Math.ceil(count / poolCount)
            for (const [k, n] of freq) {
              if (n > maxFreq) errors.push(`重复分布不均: ${tag} ${k} 出现 ${n} 次 > ${maxFreq}`)
            }
          }
        }
      }
    }
  }
}

// 确定性：同配置同种子两次结果完全一致；不同种子结果应不同
for (const mode of modes) {
  for (const max of [20, 100, 1000]) {
    for (const rule of arithRules) {
      const a = JSON.stringify(generateArith({ mode, max, rule, count: 30, seed: 11 }).problems)
      const b = JSON.stringify(generateArith({ mode, max, rule, count: 30, seed: 11 }).problems)
      if (a !== b) errors.push(`确定性失败: ${mode}/${max}/${rule}`)
      const c = JSON.stringify(generateArith({ mode, max, rule, count: 30, seed: 12 }).problems)
      if (a === c) errors.push(`不同种子结果相同: ${mode}/${max}/${rule}`)
    }
  }
}

// 混合练习应同时出现加法和减法（题量 100 时）
for (const max of maxes) {
  const { problems } = generateArith({ mode: 'mix', max, rule: 'any', count: 100, seed: 3 })
  const ops = new Set(problems.map((p) => p.op))
  if (ops.size !== 2) errors.push(`加减混合未同时出现两种运算: max=${max}`)
}

// 进位/退位判定自检：已知样例
const carryCases = [
  [7, 5, true],
  [12, 7, false],
  [19, 1, true],
  [95, 7, true],
  [10, 10, false],
]
for (const [a, b, want] of carryCases) {
  if (addCarries(a, b) !== want) errors.push(`addCarries(${a},${b}) 应为 ${want}`)
}
const borrowCases = [
  [12, 7, true],
  [15, 3, false],
  [100, 1, true],
  [56, 34, false],
  [10, 9, true],
]
for (const [a, b, want] of borrowCases) {
  if (subBorrows(a, b) !== want) errors.push(`subBorrows(${a},${b}) 应为 ${want}`)
}

// 版式参数合法性 & 标题
const colsOk = arithCols.every((c) => c >= 2 && c <= 5)
const rowsOk = arithRows.every((r) => r >= 3 && r <= 25)
if (!colsOk || !rowsOk) errors.push('行列选项异常')
if (arithTitle({ mode: 'add', max: 20 }) !== '20 以内加法练习') {
  errors.push('标题拼接异常: ' + arithTitle({ mode: 'add', max: 20 }))
}

// 竖式列宽配置（data/arith-layout.js）：数字列位数按范围上限映射，至少两位
const expectDigits = { 10: 2, 20: 2, 50: 2, 100: 3, 1000: 4, 10000: 5 }
for (const [max, want] of Object.entries(expectDigits)) {
  const got = verticalDigits(Number(max))
  if (got !== want) errors.push(`竖式数字列位数错误: max=${max} 应为 ${want} 实际 ${got}`)
  const vars = verticalLayoutVars(Number(max))
  if (vars['--v-digits'] !== String(want)) errors.push(`--v-digits 异常: max=${max} ${vars['--v-digits']}`)
  if (!/^\d+(\.\d+)?em$/.test(vars['--v-op-w'] || '')) errors.push(`--v-op-w 异常: ${vars['--v-op-w']}`)
  if (!/^\d+(\.\d+)?em$/.test(vars['--v-gap'] || '')) errors.push(`--v-gap 异常: ${vars['--v-gap']}`)
  if (!/^1[a-z%]+$/.test(vars['--v-digit-w'] || '')) errors.push(`--v-digit-w 异常: ${vars['--v-digit-w']}`)
}
if (verticalDigits(100000) !== 6) errors.push('新增更大范围未自动适配位数: max=100000')
if (arithVerticalLayout.minDigits < 2) errors.push('竖式数字列至少应预留 2 位')
for (const key of ['opWidthEm', 'columnGapEm']) {
  if (!(typeof arithVerticalLayout[key] === 'number' && arithVerticalLayout[key] > 0)) {
    errors.push(`版面配置 ${key} 非法`)
  }
}
let prevDigits = 0
for (const max of maxes) {
  const d = verticalDigits(max)
  if (d < prevDigits) errors.push(`竖式数字列位数不单调: max=${max}`)
  prevDigits = d
}

// 换位算不同题目：10 以内加法 a+b 与 b+a 都在题池中（池 45 道），50 题用尽全部 45 道后才有 5 道重复
{
  const r = generateArith({ mode: 'add', max: 10, rule: 'any', count: 50, seed: 1 })
  if (r.poolCount !== 45) errors.push(`10 以内加法题池应为 45，实际 ${r.poolCount}`)
  if (r.uniqueCount !== 45) errors.push(`10 以内加法 50 题应出满 45 道不同题，实际 ${r.uniqueCount}`)
  const exprs = new Set(r.problems.map((p) => `${p.a}+${p.b}`))
  if (!exprs.has('3+5') || !exprs.has('5+3')) errors.push('10 以内加法应把 3+5 与 5+3 算作不同的题')
}

console.log('配置组合:', combos, '逐题复算:', questions)
if (errors.length) {
  console.error(`校验失败，共 ${errors.length} 项：`)
  errors.slice(0, 30).forEach((e) => console.error(' -', e))
  process.exit(1)
}
console.log('加减练习生成器校验通过')
