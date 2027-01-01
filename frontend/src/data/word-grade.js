// 应用题的年级适配配置：
//   1. 每个年级可出的题型（按人教版课内进度给出每类的最低可出年级）；
//   2. 每个年级的数字上限 cap（题面数字与答案均不超过上限）；
//   3. 应用题解析（题下 WordExplain / 打印题下解析）的讲解深度（低学段 low / 中学段 mid / 高学段 high）。
// 生成器（data/word-problems.js）与页面（views/MathArithView.vue）都读本文件；
// 调整年级口径时只改本文件，verify:practice 会校验各年级可出题型与数字上限。

export const wordGrades = [
  { value: 0, label: '不限年级' },
  { value: 1, label: '一年级' },
  { value: 2, label: '二年级' },
  { value: 3, label: '三年级' },
  { value: 4, label: '四年级' },
  { value: 5, label: '五年级' },
  { value: 6, label: '六年级' },
]

export const wordGradeLabel = (grade) =>
  (wordGrades.find((g) => g.value === grade) || wordGrades[0]).label

// 每类应用题的最低可出年级（低年级不出盈亏、鸡兔同笼、牛吃草、容斥等）
export const WORD_MIN_GRADE = {
  queue: 1,
  gap: 1,
  rope: 1,
  overlap: 1,
  half: 1,
  return: 1,
  money: 1,
  groceries: 1,
  sumdiff: 1,
  stairs: 2,
  multiple: 2,
  age: 2,
  tree: 3,
  inclusion: 3,
  grouping: 3,
  profit: 4,
  chicken: 4,
  cow: 5,
}

// 各年级的数字上限：题面出现的数字与答案都不超过它（0 = 不限年级时不做限制）
export const WORD_GRADE_CAPS = { 1: 50, 2: 100, 3: 200, 4: 500, 5: 1000, 6: 10000 }

export const wordGradeCap = (grade) => WORD_GRADE_CAPS[grade] || Infinity

// 某年级可出的题型（按 WORD_MIN_GRADE 顺序，即 18 类原始顺序）；grade=0 返回 null 表示全部可出
export const wordKindsForGrade = (grade) =>
  grade ? Object.keys(WORD_MIN_GRADE).filter((k) => WORD_MIN_GRADE[k] <= grade) : null

// 某类题型是否可在该年级出（grade=0 全部可出）
export const wordKindAllowed = (kind, grade) =>
  !grade || (WORD_MIN_GRADE[kind] !== undefined && WORD_MIN_GRADE[kind] <= grade)

// 讲解深度：1–2 年级 low（只给口语化思路与分步，不展示综合算式）；
// 3–4 年级 mid（思路 + 分步 + 综合列式）；5–6 年级 high（关系式 + 思路 + 综合列式 + 分步）；
// 0 = 不限年级，按 mid 展示完整内容。
export const wordStageOf = (grade) => {
  if (grade === 1 || grade === 2) return 'low'
  if (grade === 3 || grade === 4) return 'mid'
  if (grade === 5 || grade === 6) return 'high'
  return 'all'
}

export const wordStageLabel = (stage) =>
  ({ low: '低年级讲解', mid: '中学段讲解', high: '高学段讲解', all: '通用讲解' })[stage] || '通用讲解'

// 题目对象（含 facts）的数字是否都不超过本年级上限
export function wordFitsCap(problem, grade) {
  const cap = wordGradeCap(grade)
  if (!Number.isFinite(cap)) return true
  const facts = problem.facts || {}
  const nums = []
  for (const [key, val] of Object.entries(facts)) {
    if (key === 'v') continue
    if (Array.isArray(val)) nums.push(...val.filter((x) => typeof x === 'number'))
    else if (typeof val === 'number') nums.push(val)
  }
  const ans = problem.answerValue
  if (typeof ans === 'number') nums.push(ans)
  else if (ans && typeof ans === 'object') {
    for (const v of Object.values(ans)) if (typeof v === 'number') nums.push(v)
  }
  return nums.every((n) => n <= cap)
}
