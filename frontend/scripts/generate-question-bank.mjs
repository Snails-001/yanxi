// 批量生成扩充题库，输出到 src/data/bank/。
// 用法：node scripts/generate-question-bank.mjs（在 frontend/ 目录下运行）
// 现有 108 道手写题不改动，生成题按年级追加在各科入口文件的 questions 末尾。

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildGroup } from './generators/utils.mjs'
import { mathLow } from './generators/math-low.mjs'
import { mathHigh } from './generators/math-high.mjs'
import { chineseGen } from './generators/chinese.mjs'
import { englishGen } from './generators/english.mjs'
import { polishAnalysis } from './generators/analysis-polish.mjs'
import { normalizeKnowledge, attachMeta } from './generators/math-common.mjs'
import { mathExtra } from './generators/math-extra.mjs'
import { enrichWord } from './generators/bank-word-explain.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.resolve(here, '../src/data/bank')
fs.mkdirSync(outDir, { recursive: true })

const MATH_TEMPLATES = { ...mathLow, ...mathHigh }
const MATH_TYPES = ['选择题', '填空题', '判断题', '计算题', '应用题']
const LC_TYPES = ['选择题', '填空题', '判断题']
const PER_TYPE = 100

// 数学配额注入：从 math-extra 模板池抽取挑战题、统计与概率、低年级图形题，
// 注入数从常规模板池的 100 题额度中扣除，每年级每题型总数仍为 100。
const EXTRA_QUOTA = {
  1: { 选择题: 15, 填空题: 12, 判断题: 6, 计算题: 9, 应用题: 12 },
  2: { 选择题: 15, 填空题: 12, 判断题: 4, 计算题: 11, 应用题: 12 },
  3: { 选择题: 13, 填空题: 12, 判断题: 3, 计算题: 9, 应用题: 15 },
  4: { 选择题: 17, 填空题: 16, 判断题: 3, 计算题: 9, 应用题: 21 },
  5: { 选择题: 17, 填空题: 16, 判断题: 3, 计算题: 9, 应用题: 21 },
  6: { 选择题: 17, 填空题: 16, 判断题: 3, 计算题: 9, 应用题: 21 },
}

const specs = [
  {
    key: 'math',
    types: MATH_TYPES,
    gen: (grade, type) => {
      const tpls = MATH_TEMPLATES[grade][type]
      return (rand) => tpls[Math.floor(rand() * tpls.length)](rand)
    },
  },
  { key: 'chinese', types: LC_TYPES, gen: chineseGen },
  { key: 'english', types: LC_TYPES, gen: englishGen },
]

// 读取各科入口文件中的手写题题干，生成时排除，避免与 01–06 撞题
function handwrittenStems(key) {
  const src = fs.readFileSync(path.resolve(here, `../src/data/${key}.js`), 'utf8')
  return new Set([...src.matchAll(/stem:\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
}

function generate({ key, types, gen }) {
  const byGrade = {}
  const excludeStems = handwrittenStems(key)
  for (let grade = 1; grade <= 6; grade += 1) {
    const list = []
    let startSeq = 7 // 现有手写题占用 01–06
    for (const type of types) {
      // 同题型内配额组与常规组共享排除集，避免两轮撞出相同题干
      const stems = new Set(excludeStems)
      let group = []
      // 数学：先注入配额组（挑战/统计/低年级图形），再生成常规组补足 100 题
      const quota = key === 'math' ? (EXTRA_QUOTA[grade]?.[type] || 0) : 0
      if (quota > 0) {
        const pool = mathExtra[grade][type]
        group = buildGroup({
          subject: key,
          grade,
          type,
          count: quota,
          startSeq,
          excludeStems: stems,
          salt: 'bank-extra-v1',
          gen: (rand) => pool[Math.floor(rand() * pool.length)](rand),
        })
          .map((q) => polishAnalysis(q, key))
          .map((q) => ({ ...q, knowledge: normalizeKnowledge(q.knowledge) }))
          .map((q) => (key === 'math' ? attachMeta(q) : q))
          .map((q) => (key === 'math' ? enrichWord(q) : q))
        group.forEach((q) => stems.add(q.stem))
        startSeq += group.length
      }
      const rest = buildGroup({
        subject: key,
        grade,
        type,
        count: PER_TYPE - group.length,
        startSeq,
        excludeStems: stems,
        gen: gen(grade, type),
      })
        .map((q) => polishAnalysis(q, key))
        .map((q) => {
          if (key !== 'math') return q
          return enrichWord(attachMeta({ ...q, knowledge: normalizeKnowledge(q.knowledge) }))
        })
      startSeq += rest.length
      list.push(...group, ...rest)
    }
    byGrade[grade] = list
  }
  return byGrade
}

for (const spec of specs) {
  const byGrade = generate(spec)
  const lines = [
    '// 由 scripts/generate-question-bank.mjs 自动生成，请勿手工编辑。',
    '// 调整题目请修改 scripts/generators/ 下的模板与语料后重新生成。',
    'export default {',
  ]
  for (let grade = 1; grade <= 6; grade += 1) {
    lines.push(`  ${grade}: [`)
    for (const q of byGrade[grade]) lines.push(`    ${JSON.stringify(q)},`)
    lines.push('  ],')
  }
  lines.push('}')
  const file = path.join(outDir, `${spec.key}-bank.js`)
  fs.writeFileSync(file, `${lines.join('\n')}\n`, 'utf8')
  const count = Object.values(byGrade).reduce((s, a) => s + a.length, 0)
  console.log(`${spec.key}: ${count} 题 -> ${path.relative(here, file)}`)
}
