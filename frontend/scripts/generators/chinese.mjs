// 语文题库入口：聚合 1–6 年级结构化事实表，按题型派生题目。

import { chineseLow } from './chinese-data-low.mjs'
import { chineseHigh } from './chinese-data-high.mjs'
import { factToQuestion } from './chinese-core.mjs'

export const chineseFacts = { ...chineseLow, ...chineseHigh }

export function chineseGen(grade, type) {
  const facts = chineseFacts[grade]
  if (!facts) throw new Error(`缺少语文 ${grade} 年级语料`)
  return (rand) => factToQuestion(facts[Math.floor(rand() * facts.length)], type, rand)
}
