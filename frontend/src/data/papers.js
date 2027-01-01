// 试卷卷型：定义每种卷型抽多少题、从哪个范围抽。
// 每个卷型提供 100 套（套号 1–100），按确定性种子从题池抽题：套内不重复、同套号刷新不变。
// 组卷时按学科实际存在的题型动态生成大题，题量不足时如实标记，不跨范围凑数。

import { getSubject, questionTypesOf } from './index.js'

// 学段：低年级 1–2 / 中年级 3–4 / 高年级 5–6
export function stageOf(grade) {
  const g = Number(grade) || 1
  if (g <= 2) return 'low'
  if (g <= 4) return 'mid'
  return 'high'
}

export const paperSetCount = 100

export function setLabelOf(set) {
  return `第 ${set} 套`
}

// 每种题型的单题分值，用于累加卷面总分
export const typeScores = {
  选择题: 4,
  填空题: 4,
  判断题: 2,
  计算题: 6,
  应用题: 10,
}

export function scoreOf(type) {
  return typeScores[type] || 4
}

// perType 按学段给出每题型题数；duration 可按学段给出建议用时（也可写单一字符串）
export const paperPresets = [
  {
    id: 'lesson-quiz',
    name: '课时小测',
    scene: '课堂随堂',
    duration: '10–15 分钟',
    perType: { low: 2, mid: 2, high: 2 },
    scope: 'grade',
    desc: '每种题型各取 2 题，题量少、针对性强，适合当堂反馈掌握情况。',
    notes: '建议课前 10–15 分钟完成，当场讲评。',
  },
  {
    id: 'after-class',
    name: '课后练习',
    scene: '课后巩固',
    duration: { low: '20 分钟', mid: '25 分钟', high: '30 分钟' },
    perType: { low: 3, mid: 4, high: 4 },
    scope: 'grade',
    desc: '按学段每种题型各取 3–4 题，覆盖本年级主要考点，适合课后当天完成。',
    notes: '建议课后当天完成，批改后把错题登记到错题本。',
  },
  {
    id: 'unit-test',
    name: '单元测试卷',
    scene: '单元检测',
    duration: { low: '40 分钟', mid: '45 分钟', high: '60 分钟' },
    perType: { low: 5, mid: 6, high: 6 },
    scope: 'grade',
    desc: '按学段每种题型各取 5–6 题，题量接近正式测试，建议限时完成。',
    notes: '按正式考试时间作答，做完逐题订正。',
  },
  {
    id: 'review-all',
    name: '综合复习卷',
    scene: '期末复习',
    duration: { low: '60 分钟', mid: '75 分钟', high: '90 分钟' },
    perType: { low: 6, mid: 7, high: 8 },
    scope: 'subject',
    desc: '从本学科 1–6 年级统一抽题，按学段每种题型各取 6–8 题，用于期末前的综合检测。',
    notes: '跨年级组卷，题目按题型排列，不按年级排序。',
  },
]

export const paperScopes = [
  { value: 'grade', label: '本年级' },
  { value: 'subject', label: '本学科全年级' },
]

const CN = ['一', '二', '三', '四', '五', '六', '七', '八']

export function getPreset(id) {
  return paperPresets.find((p) => p.id === id) || paperPresets[0]
}

function stageValue(value, grade) {
  if (value && typeof value === 'object') return value[stageOf(grade)]
  return value
}

// 某卷型在某年级的每题型题数
export function presetPerType(preset, grade) {
  return Math.max(1, Number(stageValue(preset.perType, grade)) || 1)
}

// 某卷型在某年级的建议用时
export function presetDuration(preset, grade) {
  return stageValue(preset.duration, grade) || ''
}

// ---- 确定性抽题 ----
// 用字符串哈希 + mulberry32 生成每套卷独立的伪随机序列：
// 同一套号每次抽到的题固定，不同套号抽到的题组各不相同。
function hashStr(str) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 从 pool 中按种子无放回抽 count 题，返回按 pool 原顺序排列的题目
function pickBySeed(pool, count, seed) {
  const want = Math.min(count, pool.length)
  if (want <= 0) return []
  const rand = mulberry32(hashStr(seed))
  const chosen = new Set()
  const picked = []
  // 无放回随机抽：池子远大于题数（每型 ≥100 题，每套 ≤10 题），重复概率极低
  let guard = 0
  while (picked.length < want && guard < want * 20 + 50) {
    guard += 1
    const idx = Math.floor(rand() * pool.length)
    if (chosen.has(idx)) continue
    chosen.add(idx)
    picked.push(idx)
  }
  // 兜底：仍未抽满时按顺序补齐（正常不会走到）
  if (picked.length < want) {
    for (let i = 0; i < pool.length && picked.length < want; i += 1) {
      if (!chosen.has(i)) {
        chosen.add(i)
        picked.push(i)
      }
    }
  }
  picked.sort((a, b) => a - b)
  return picked.map((i) => pool[i])
}

// 学科全量题池缓存（带年级信息），跨年级抽题用
const subjectPoolCache = new Map()
function subjectPoolOf(subject) {
  if (subjectPoolCache.has(subject.key)) return subjectPoolCache.get(subject.key)
  const pool = subject.grades.flatMap((g) =>
    g.questions.map((q) => ({
      ...q,
      subjectKey: subject.key,
      subjectName: subject.name,
      grade: g.grade,
      gradeName: g.name,
    }))
  )
  subjectPoolCache.set(subject.key, pool)
  return pool
}

// 按卷型组卷：返回分大题的试卷结构
// scope = 'grade' 时严格只取本年级题目；'subject' 时取本学科全部年级
// set = 套号（1–paperSetCount），默认第 1 套
export function buildPaper({ subjectKey, grade, presetId, scope, set = 1 }) {
  const subject = getSubject(subjectKey)
  const preset = getPreset(presetId)
  if (!subject) return null

  const useScope = scope || preset.scope
  const target = Number(grade) || 1
  const gradeObj = subject.grades.find((g) => g.grade === target) || subject.grades[0]
  const types = questionTypesOf(subjectKey)
  const perType = presetPerType(preset, gradeObj.grade)
  const setNo = Math.min(Math.max(Math.trunc(Number(set)) || 1, 1), paperSetCount)

  const fullPool = subjectPoolOf(subject)
  const gradePool = fullPool.filter((q) => q.grade === gradeObj.grade)

  let no = 0
  const sections = types.map((type, idx) => {
    const pool = (useScope === 'grade' ? gradePool : fullPool).filter((q) => q.type === type)
    // 种子含范围、年级、卷型、题型与套号：同套固定、异套不同
    // 跨年级卷（subject）与当前年级无关，各年级看到同一组 100 套
    const seed = `${subjectKey}|${useScope === 'grade' ? target : 'all'}|${preset.id}|${type}|${useScope}|${setNo}`
    const picked = pickBySeed(pool, perType, seed)

    const questions = picked.map((q) => {
      no += 1
      return {
        ...q,
        subjectKey: subject.key,
        subjectName: subject.name,
        grade: q.grade || gradeObj.grade,
        gradeName: q.gradeName || gradeObj.name,
        no,
        score: scoreOf(type),
      }
    })
    return {
      title: `${CN[idx] || idx + 1}、${type}`,
      type,
      want: perType,
      questions,
      score: questions.reduce((sum, q) => sum + q.score, 0),
    }
  })

  const totalCount = sections.reduce((sum, s) => sum + s.questions.length, 0)
  const totalScore = sections.reduce((sum, s) => sum + s.score, 0)
  const shortSections = sections.filter((s) => s.questions.length < s.want)

  return {
    preset,
    subjectKey,
    subjectName: subject.name,
    grade: gradeObj.grade,
    gradeName: gradeObj.name,
    scope: useScope,
    scopeLabel: useScope === 'grade' ? gradeObj.name : `${subject.name} 1–6 年级`,
    sections,
    totalCount,
    totalScore,
    shortSections,
    duration: presetDuration(preset, gradeObj.grade),
    set: setNo,
    setCount: paperSetCount,
    setLabel: setLabelOf(setNo),
  }
}
