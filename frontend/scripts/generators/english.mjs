// 英语题库入口：聚合 1–6 年级词表与语法事实表，按题型派生题目。

import { englishLow } from './english-data-low.mjs'
import { englishHigh } from './english-data-high.mjs'
import { factToQuestion } from './chinese-core.mjs'

export const englishFacts = { ...englishLow, ...englishHigh }

export function englishGen(grade, type) {
  const facts = englishFacts[grade]
  if (!facts) throw new Error(`缺少英语 ${grade} 年级语料`)
  return (rand) => factToQuestion(facts[Math.floor(rand() * facts.length)], type, rand)
}
