import math from './math.js'
import chinese from './chinese.js'
import english from './english.js'
import { templates } from './templates.js'

export { templates }
export { templateScenes, templateSubjects } from './templates.js'

export const subjects = { math, chinese, english }

// 学科展示顺序
export const subjectList = [math, chinese, english]

export { difficultyLabels, difficultyLabel } from './labels.js'

export function getSubject(key) {
  return subjects[key] || null
}

export function getGrade(subjectKey, grade) {
  const subject = getSubject(subjectKey)
  if (!subject) return null
  return subject.grades.find((g) => g.grade === Number(grade)) || null
}

// 汇总某学科下出现过的题型
export function questionTypesOf(subjectKey) {
  const subject = getSubject(subjectKey)
  if (!subject) return []
  const set = new Set()
  subject.grades.forEach((g) => g.questions.forEach((q) => set.add(q.type)))
  return Array.from(set)
}

// 题库为静态数据：模块级缓存展平后的题目数组与 id 索引，避免每次调用重复拷贝 6708 个对象
let cachedAll = null
let byId = null
let cachedStats = null

export function allQuestions() {
  if (cachedAll) return cachedAll
  const list = []
  subjectList.forEach((subject) => {
    subject.grades.forEach((g) => {
      g.questions.forEach((q) => {
        list.push({
          ...q,
          subjectKey: subject.key,
          subjectName: subject.name,
          grade: g.grade,
          gradeName: g.name,
        })
      })
    })
  })
  cachedAll = list
  byId = new Map(list.map((q) => [q.id, q]))
  return cachedAll
}

export function getQuestionById(id) {
  allQuestions()
  return byId.get(id) || null
}

// 站点统计数字，供首页与学科页展示
export function stats() {
  if (cachedStats) return cachedStats
  const all = allQuestions()
  const typeSet = new Set(all.map((q) => q.type))
  cachedStats = {
    questions: all.length,
    grades: 6,
    subjects: subjectList.length,
    types: typeSet.size,
    templates: templates.length,
  }
  return cachedStats
}

// 首页「今日一题」：按日期取题，保证同一天题目不变
export function dailyQuestion(date = new Date()) {
  const all = allQuestions()
  if (!all.length) return null
  const seed = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate()
  return all[seed % all.length]
}

// 模板样张取题：按题型过滤，目标年级优先、其余年级补充，保证不出现重复题目
export function pickQuestions({ subjectKey, grade, type, count }) {
  const all = allQuestions()
  const byType = type ? all.filter((q) => q.type === type) : all
  const bySubject =
    subjectKey && subjectKey !== 'all'
      ? byType.filter((q) => q.subjectKey === subjectKey)
      : byType
  // 逐级放宽：学科+题型 → 题型 → 全部
  const base = bySubject.length ? bySubject : byType.length ? byType : all
  const target = Number(grade) || 0
  const ordered = [
    ...base.filter((q) => q.grade === target),
    ...base.filter((q) => q.grade !== target),
  ]
  const seen = new Set()
  const unique = []
  ordered.forEach((q) => {
    if (!seen.has(q.id)) {
      seen.add(q.id)
      unique.push(q)
    }
  })
  return unique.slice(0, Math.max(0, Number(count) || 0))
}
