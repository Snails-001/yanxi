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

const here = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.resolve(here, '../src/data/bank')
fs.mkdirSync(outDir, { recursive: true })

const MATH_TEMPLATES = { ...mathLow, ...mathHigh }
const MATH_TYPES = ['选择题', '填空题', '判断题', '计算题', '应用题']
const LC_TYPES = ['选择题', '填空题', '判断题']
const PER_TYPE = 100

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
      const group = buildGroup({
        subject: key,
        grade,
        type,
        count: PER_TYPE,
        startSeq,
        excludeStems,
        gen: gen(grade, type),
      }).map((q) => polishAnalysis(q, key))
      startSeq += group.length
      list.push(...group)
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
