// 题干中的「作答位」解析与答案填充：
// - 括号：（　　）或 ( )
// - 横线：____（两个以上下划线 / 全角下划线）
// - 计算题的问号占位：？ / ?
//
// 供两个地方共用：
// 1. components/ExamSheet.vue  试卷：把答案直接填在对应的括号 / 横线 / 问号位置，应用题排在题目下方；
// 2. components/QuestionCard.vue 题目练习：把作答位变成输入框，提交后把正确答案填回原位。
//
// 答案拆分规则（多空题）：优先按「；」分，再按「……」，最后按空白分词；
// 例如数学「48；交换」→ 48 / 交换，语文「不但……而且……」→ 不但 / 而且，英语「will visit」→ will / visit。

const BLANK_RE = /（[\s　]*）|\([\s　]*\)|_{2,}|＿{2,}/g
const CALC_RE = /[？?]/g

// 只有这几类题在题干里有「空」需要填；判断题的作答位是题下的括号，由试卷单独渲染
const INLINE_BLANK_TYPES = new Set(['选择题', '填空题', '计算题'])

export function blankTokenKind(token) {
  if (token === '？' || token === '?') return 'q'
  if (/^[（(]/.test(token)) return 'bracket'
  return 'line'
}

// 把题干拆成 [{ text } | { blank: index, token, kind }]
export function splitStem(stem, type) {
  const source = String(stem ?? '')
  if (!INLINE_BLANK_TYPES.has(type)) {
    return { segments: [{ text: source }], blanks: [], count: 0 }
  }
  const re = type === '计算题' ? CALC_RE : BLANK_RE
  const segments = []
  const blanks = []
  let last = 0
  let m
  re.lastIndex = 0
  while ((m = re.exec(source))) {
    if (m.index > last) segments.push({ text: source.slice(last, m.index) })
    const token = m[0]
    segments.push({ blank: blanks.length, token, kind: blankTokenKind(token) })
    blanks.push(token)
    last = m.index + token.length
  }
  if (last < source.length) segments.push({ text: source.slice(last) })
  if (!segments.length) segments.push({ text: source })
  return { segments, blanks, count: blanks.length }
}

// 把一个答案字符串拆成与空数对应的若干份
export function answerParts(answer, count) {
  const text = String(answer ?? '').trim()
  const n = Math.max(1, count || 1)
  if (n === 1) return [text]
  const tries = [
    () => text.split(/[；;]/).map((s) => s.trim()).filter(Boolean),
    () => text.split('……').map((s) => s.trim()).filter(Boolean),
    () => text.split(/\s+/).filter(Boolean),
  ]
  for (const fn of tries) {
    const parts = fn()
    if (parts.length === n) return parts
  }
  // 拆不出来时把整段答案放在第一空，保证不会丢答案
  return [text, ...Array.from({ length: n - 1 }, () => '')]
}

// 选择题若题干里不止一个空（如关联词选择「他（　　）会唱歌，（　　）会跳舞。」），
// 正确答案是一个选项，按选项内容拆开填进各个空；只有一个空时直接填字母。
export function choiceParts(question, count) {
  const letter = choiceLetter(question.answer)
  const n = Math.max(1, count || 1)
  if (n === 1) return [letter]
  const option = (question.options || []).find((o) => optionLetter(o) === letter) || ''
  const body = String(option).replace(/^[A-Fa-f][.、．\s]+/, '').trim()
  const parts = answerParts(body, n)
  if (parts.every((p) => p) && parts.join('') !== body) return parts
  if (body && parts.every((p) => p)) return parts
  return [letter, ...Array.from({ length: n - 1 }, () => '')]
}

export function normalizeAnswer(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s　]+/g, '')
    .replace(/[（(]/g, '(')
    .replace(/[）)]/g, ')')
    .replace(/[，,、。.；;：:！!？?]/g, '')
}

export function numbersIn(text) {
  return String(text ?? '').match(/\d+(?:\.\d+)?/g) || []
}

// 选择题：从选项「A. 12」或答案「B」取字母
export function choiceLetter(answer) {
  const m = String(answer ?? '').trim().match(/[A-Fa-f]/)
  return m ? m[0].toUpperCase() : String(answer ?? '').trim()
}

export function optionLetter(option) {
  const m = String(option ?? '').trim().match(/^([A-Fa-f])[.、．\s]/)
  return m ? m[1].toUpperCase() : ''
}

// 计算题没有问号占位时（如「用简便方法计算：25 × (7 × 4) + 17」），答案通常带单位或 x = ，
// 学生只写数值也应判对，因此把「完整答案」和「答案里的数值」都视为可接受答案。
function calcAnswerMatches(answer, input) {
  const a = normalizeAnswer(answer)
  const u = normalizeAnswer(input)
  if (!u) return false
  if (u === a) return true
  const nums = numbersIn(answer)
  return nums.some((n) => normalizeAnswer(n) === u)
}

// 返回 { correct, correctText }：correctText 用于提示「正确答案」
export function checkQuestion(question, response) {
  const type = question.type
  const answer = String(question.answer ?? '')
  if (type === '选择题') {
    const correct = String(response.choice || '').toUpperCase() === choiceLetter(answer)
    return { correct, correctText: choiceLetter(answer) }
  }
  if (type === '判断题') {
    const correct = normalizeAnswer(response.judge) === normalizeAnswer(answer)
    return { correct, correctText: answer }
  }
  if (type === '填空题') {
    const layout = splitStem(question.stem, type)
    const parts = answerParts(answer, layout.count)
    const values = response.values || []
    const correct =
      layout.count > 0 &&
      parts.every((p, i) => normalizeAnswer(values[i]) === normalizeAnswer(p))
    return { correct, correctText: parts.join('；') }
  }
  if (type === '计算题') {
    const layout = splitStem(question.stem, type)
    if (layout.count > 0) {
      const parts = answerParts(answer, layout.count)
      const values = response.values || []
      const correct =
        parts.every((p, i) => normalizeAnswer(values[i]) === normalizeAnswer(p))
      return { correct, correctText: parts.join('……') }
    }
    const correct = calcAnswerMatches(answer, response.text)
    return { correct, correctText: answer }
  }
  if (type === '应用题') {
    const nums = numbersIn(answer)
    const target = nums.length ? nums[nums.length - 1] : ''
    const u = normalizeAnswer(response.text)
    const correct = !!u && (target ? u.includes(normalizeAnswer(target)) : u.length >= 4)
    return { correct, correctText: answer }
  }
  return { correct: false, correctText: answer }
}
