// 题库全量校验：结构、唯一性、教材对齐、答案解析质量、数学复算与组卷完整性。
// 用法：node scripts/verify-question-bank.mjs（在 frontend/ 目录下运行）

import { allQuestions, stats, getSubject, questionTypesOf } from '../src/data/index.js'
import { paperPresets, paperScopes, paperSetCount, buildPaper } from '../src/data/papers.js'
import { isAligned, ENGLISH_FORBIDDEN, TEXTBOOK_EDITION } from './generators/textbook-map.mjs'

const errors = []
const all = allQuestions()

// 1. 全局 id 唯一与字段完整
const idSet = new Set()
const stemSet = new Set()
for (const q of all) {
  if (idSet.has(q.id)) errors.push(`重复 id: ${q.id}`)
  idSet.add(q.id)
  if (!/^(math|chinese|english)-[1-6]-\d+$/.test(q.id)) errors.push(`id 格式错误: ${q.id}`)
  if (!q.type || !q.knowledge || !q.stem || !q.answer || !q.analysis) {
    errors.push(`字段缺失: ${q.id}`)
  }
  if (![1, 2, 3].includes(q.difficulty)) errors.push(`难度非法: ${q.id}`)
  if (q.type === '选择题') {
    if (!Array.isArray(q.options) || q.options.length !== 4) errors.push(`选择题选项数错误: ${q.id}`)
    if (!['A', 'B', 'C', 'D'].includes(q.answer)) errors.push(`选择题答案非法: ${q.id}`)
    if (q.options && new Set(q.options).size !== 4) errors.push(`选择题选项重复: ${q.id}`)
  } else if (q.type === '判断题') {
    if (q.answer !== '对' && q.answer !== '错') errors.push(`判断题答案非法: ${q.id}`)
    if (q.options) errors.push(`判断题不应有选项: ${q.id}`)
  } else if (q.options) {
    errors.push(`非选择题不应有选项: ${q.id}`)
  }
  const stemKey = `${q.subjectKey}|${q.grade}|${q.type}|${q.stem.replace(/\s+/g, '')}`
  if (stemSet.has(stemKey)) errors.push(`同学科同年级同题型题干重复: ${q.id} ${q.stem}`)
  stemSet.add(stemKey)
}

// 2. 人教版教材对齐（数学 2024 / 统编语文 / 新起点英语一年级起点）
let alignedCount = 0
for (const q of all) {
  if (q.subjectKey === 'english' && ENGLISH_FORBIDDEN.some((k) => q.knowledge.includes(k))) {
    errors.push(`英语超出小学教材范围: ${q.id} ${q.knowledge}`)
  }
  if (!isAligned(q.subjectKey, q.grade, q.knowledge)) {
    errors.push(`知识点与本年级人教版教材不对齐: ${q.id} 年级${q.grade} ${q.knowledge}`)
  } else alignedCount += 1
}

// 3. 答案解析质量：不得为空、占位或过简短复述
const PLACEHOLDER = /详见解析|略去|同上|自行解答|答案见/
let minAnalysis = Infinity
for (const q of all) {
  const a = String(q.analysis || '').trim()
  if (PLACEHOLDER.test(a)) errors.push(`解析含占位语: ${q.id}`)
  if (a.length < 16) errors.push(`解析过简（${a.length} 字）: ${q.id} ${a}`)
  minAnalysis = Math.min(minAnalysis, a.length)
  const text = [q.stem, q.answer, ...(q.options || []), a].join(' ')
  if (/\d\.\d{3,}/.test(text)) errors.push(`出现浮点长小数: ${q.id}`)
  if (q.type === '判断题') {
    const saysRight = /判断正确|表述正确|说法正确|是正确的/.test(a)
    const saysWrong = /判断错误|表述错误|说法不对|是不正确|不对，|所以判断错/.test(a)
    if (q.answer === '对' && saysWrong && !saysRight) errors.push(`判断答案解析矛盾: ${q.id}`)
    if (q.answer === '错' && saysRight && !saysWrong) errors.push(`判断答案解析矛盾: ${q.id}`)
  }
}

// 4. 数学计算题答案复算（纯数值表达式，跳过分数与带文字结果）
let recalculated = 0
for (const q of all) {
  if (q.subjectKey !== 'math' || q.type !== '计算题') continue
  const m = q.stem.match(/^([0-9.+*×÷−()\s]+) = ？$/)
  if (!m || m[1].includes('/')) continue
  const expr = m[1].replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').trim()
  if (!/^[0-9.+*/()\-\s]+$/.test(expr)) continue
  let val
  try {
    val = Number(Function(`"use strict"; return (${expr})`)().toFixed(2))
  } catch {
    errors.push(`算式无法解析: ${q.id} ${q.stem}`)
    continue
  }
  recalculated += 1
  if (String(val) !== String(q.answer).trim()) {
    errors.push(`计算题答案复算不一致: ${q.id} ${q.stem} -> ${q.answer} / 应为 ${val}`)
  }
}

// 5. 每年级每科每题型至少 100 题
const matrix = []
for (const key of ['math', 'chinese', 'english']) {
  const subject = getSubject(key)
  const types = questionTypesOf(key)
  for (let grade = 1; grade <= 6; grade += 1) {
    const qs = subject.grades.find((g) => g.grade === grade).questions
    for (const type of types) {
      const n = qs.filter((q) => q.type === type).length
      matrix.push({ key, grade, type, n })
      if (n < 100) errors.push(`题量不足: ${key} 年级${grade} ${type} = ${n}`)
    }
  }
}

// 6. 手写题 01–06 仍完整保留
const hand = all.filter((q) => /-(0[1-6])$/.test(q.id))
if (hand.length !== 108) errors.push(`手写题数量异常: ${hand.length}（应为 108）`)

// 7. 数学题库质量配额：每年级挑战题数量、元数据覆盖、统计与概率覆盖
const mathAll = all.filter((q) => q.subjectKey === 'math')
const generatedMath = mathAll.filter((q) => !/-(0[1-6])$/.test(q.id))
for (const grade of [1, 2, 3, 4, 5, 6]) {
  const qs = mathAll.filter((q) => q.grade === grade)
  const d3 = qs.filter((q) => q.difficulty === 3).length
  if (d3 < 40) errors.push(`挑战题不足: 年级${grade} 仅 ${d3} 道（应 ≥ 40）`)
}
const statsKn = ['平均数', '条形统计图', '折线统计图', '可能性', '扇形统计图', '数据的收集']
for (const grade of [4, 5, 6]) {
  const qs = mathAll.filter((q) => q.grade === grade && statsKn.includes(q.knowledge))
  if (qs.length < 20) errors.push(`统计与概率题不足: 年级${grade} 仅 ${qs.length} 道（应 ≥ 20）`)
}
const withMeta = mathAll.filter((q) => q.mistakeNote).length
if (withMeta < mathAll.length * 0.8) {
  errors.push(`易错提醒覆盖率不足: ${withMeta}/${mathAll.length}（应 ≥ 80%）`)
}
const withMethod = generatedMath.filter((q) => q.method).length
if (withMethod < generatedMath.length * 0.99) {
  errors.push(`思想方法标签覆盖率不足: ${withMethod}/${generatedMath.length}（应 ≥ 99%）`)
}
const badKn = generatedMath.filter((q) => /应用$/.test(q.knowledge) || q.knowledge === '时间的换算' || q.knowledge === '四则混合运算' || q.knowledge === '百分数与折扣')
if (badKn.length) errors.push(`生成题含未规范化知识点: ${badKn.slice(0, 5).map((q) => q.id).join('、')}`)

// 7b. 应用题结构化解析（explain：思路 + 分步 + 示意图）——题目练习与应用题专项讲解深度对齐
const FIG_TAGS = new Set(['svg', 'circle', 'line', 'path', 'rect', 'text'])
function figSafe(svg) {
  if (typeof svg !== 'string' || svg.length > 24000) return false
  if (!/^<svg\b[\s\S]*<\/svg>\s*$/.test(svg)) return false
  if (/(?:javascript|vbscript|data):|\bon[a-z]+\s*=/i.test(svg)) return false
  const tags = svg.match(/<\/?([a-zA-Z][\w:-]*)/g) || []
  return tags.every((t) => FIG_TAGS.has(t.replace(/^<\/?/, '').toLowerCase()))
}
const genWord = generatedMath.filter((q) => q.type === '应用题')
const withExplain = genWord.filter(
  (q) =>
    q.explain &&
    typeof q.explain.idea === 'string' &&
    q.explain.idea.trim() &&
    Array.isArray(q.explain.steps) &&
    q.explain.steps.length > 0 &&
    q.explain.steps.every((s) => s && typeof s.title === 'string' && typeof s.expr === 'string')
)
if (withExplain.length < genWord.length * 0.98) {
  errors.push(`应用题解析(explain)覆盖率不足: ${withExplain.length}/${genWord.length}（应 ≥ 98%）`)
}
const withFig = genWord.filter((q) => q.explain && q.explain.figure)
if (withFig.length < genWord.length * 0.9) {
  errors.push(`应用题示意图覆盖率不足: ${withFig.length}/${genWord.length}（应 ≥ 90%）`)
}
const badFig = withFig.filter((q) => !figSafe(q.explain.figure.svg) || !q.explain.figure.caption)
if (badFig.length) errors.push(`示意图不合法: ${badFig.slice(0, 5).map((q) => q.id).join('、')}`)
// 图内坐标不得超出 viewBox（横向），避免打印或窄屏时被裁切
const overflowFig = withFig.filter((q) => {
  const svg = q.explain.figure.svg
  const vb = svg.match(/viewBox="0 0 (\d+) (\d+)"/)
  if (!vb) return true
  let maxX = 0
  for (const m of svg.matchAll(/<rect[^>]*x="([\d.]+)"[^>]*width="([\d.]+)"/g)) maxX = Math.max(maxX, +m[1] + +m[2])
  for (const m of svg.matchAll(/<line[^>]*x2="([\d.]+)"/g)) maxX = Math.max(maxX, +m[1])
  for (const m of svg.matchAll(/<circle[^>]*cx="([\d.]+)"[^>]*r="([\d.]+)"/g)) maxX = Math.max(maxX, +m[1] + +m[2])
  return maxX > +vb[1]
})
if (overflowFig.length) errors.push(`示意图坐标溢出 viewBox: ${overflowFig.slice(0, 5).map((q) => q.id).join('、')}`)

// 8. 组卷校验：3 科 × 4 卷型 × 2 范围 × 6 年级 × 100 套
let paperGroups = 0
for (const key of ['math', 'chinese', 'english']) {
  for (const preset of paperPresets) {
    for (const scope of paperScopes.map((s) => s.value)) {
      for (let grade = 1; grade <= 6; grade += 1) {
        const signatures = new Set()
        for (let set = 1; set <= paperSetCount; set += 1) {
          const paper = buildPaper({ subjectKey: key, grade, presetId: preset.id, scope, set })
          paperGroups += 1
          if (paper.set !== set || paper.setCount !== paperSetCount) {
            errors.push(`套号信息异常: ${key} ${preset.id} ${scope} 年级${grade} 第${set}套`)
          }
          if (paper.shortSections.length) {
            errors.push(
              `组卷缺题: ${key} ${preset.id} ${scope} 年级${grade} 第${set}套: ${JSON.stringify(paper.shortSections)}`
            )
          }
          const seen = new Set()
          for (const sec of paper.sections) {
            if (sec.questions.length !== sec.want) {
              errors.push(`题量不足: ${key} ${preset.id} 年级${grade} 第${set}套 ${sec.type} ${sec.questions.length}/${sec.want}`)
            }
            for (const q of sec.questions) {
              if (seen.has(q.id)) {
                errors.push(`卷内重复题: ${key} ${preset.id} 年级${grade} 第${set}套 ${q.id}`)
              }
              seen.add(q.id)
              if (scope === 'grade' && q.grade !== grade) {
                errors.push(`跨年级出题: ${key} ${preset.id} ${q.id}`)
              }
            }
          }
          // 同组 100 套之间不允许出现完全相同的题目组合
          const sig = [...seen].sort().join(',')
          if (signatures.has(sig)) {
            errors.push(`重复套卷: ${key} ${preset.id} ${scope} 年级${grade} 第${set}套与前面某套完全相同`)
          }
          signatures.add(sig)
        }
      }
    }
  }
}

const s = stats()
console.log('教材依据:', JSON.stringify(TEXTBOOK_EDITION))
console.log('统计:', JSON.stringify(s))
console.log('学科题型:', JSON.stringify(Object.fromEntries(['math', 'chinese', 'english'].map((k) => [k, questionTypesOf(k)]))))
console.log('每题型最小题量:', Math.min(...matrix.map((m) => m.n)), '最大:', Math.max(...matrix.map((m) => m.n)))
console.log('教材对齐:', alignedCount, '/', all.length, '最短解析:', minAnalysis, '字')
console.log('数学计算题复算:', recalculated, '手写题保留:', hand.length, '组卷组合校验:', paperGroups)
if (errors.length) {
  console.error(`校验失败，共 ${errors.length} 项：`)
  errors.slice(0, 30).forEach((e) => console.error(' -', e))
  process.exit(1)
}
console.log('全部校验通过')
