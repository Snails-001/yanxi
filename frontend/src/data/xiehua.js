// 语文专项练习「看图写话」：8 个训练专题、年级要求、写话分析（只做线索提示、不打分）、A4 练习纸版式推导与直达链接参数校验。
// 设计原则：
//   1. 只做「线索式自查」：分析函数只提示图上四要素（时间 / 地点 / 谁 / 做什么）与心情是否写到，以及顺序词、对话、动词个数、句末标点；
//      不给分、不判对错，星级由学生 / 家长 / 老师自评。
//   2. 练习纸与汉字书写专项共用同一套 14 mm 田字格参数（模板库「田字格本」）与 270 mm 高度预算（页眉 12 + 间距 1.5 + 正文 250 + 页脚 6.5）。
import { XIEHUA_FIGURES, getXiehuaFigure } from './xiehua-figures.js'
import { HANZI_CELL } from './hanzi-practice.js'

export const XIEHUA_MAX_LEN = 400

// ---------- 年级要求 ----------
export const XIEHUA_GRADES = [
  { value: '1', label: '一年级', sentences: '2–3 句', chars: '15–50 字', minChars: 15, maxChars: 50 },
  { value: '2', label: '二年级', sentences: '5–8 句', chars: '50–120 字', minChars: 50, maxChars: 120 },
]
export const xiehuaGradeValues = XIEHUA_GRADES.map((g) => g.value)
export function getXiehuaGrade(value) {
  return XIEHUA_GRADES.find((g) => g.value === String(value)) || XIEHUA_GRADES[0]
}

// ---------- 四要素 + 心情（自查线索维度） ----------
export const XIEHUA_ELEMENTS = [
  { key: 'time', label: '时间' },
  { key: 'place', label: '地点' },
  { key: 'who', label: '人物' },
  { key: 'what', label: '做什么' },
  { key: 'feeling', label: '心情' },
]

// ---------- 八个训练专题 ----------
export const xiehuaTopics = [
  {
    id: 'si-su',
    label: '四素句',
    short: '四素句',
    focus: '什么时候 + 谁 + 在哪里 + 干什么',
    steps: [
      '先看图找时间：什么时候？从太阳、衣着、场景看出来。',
      '再找人物和地点：有谁？在什么地方？',
      '最后说清做什么，把四样连成一句完整的话。',
    ],
    frames: ['（时间），（谁）在（地点）（干什么）。', '（谁）和（谁）在（地点）（干什么），他们真（心情）。'],
    checkItems: [
      '写清了什么时候',
      '写清了有谁',
      '写清了在哪里',
      '写清了在干什么',
      '句子读起来通顺',
      '开头空两格，标点占格',
    ],
    gradeTips: {
      1: '一年级：用「什么时候，谁在哪里干什么」写 2–3 句，15–50 字，句末加标点。',
      2: '二年级：四样写全后，再加一处心情或想象，写 5–8 句，50–120 字。',
    },
    figureOk: () => true,
  },
  {
    id: 'zhao-yao-su',
    label: '看图找要素',
    short: '找要素',
    focus: '三看：看人物、看动作、看环境',
    steps: [
      '一看人物：图上有谁？他们是什么关系？',
      '二看动作：他们在做什么？是怎么做的？',
      '三看环境：周围有什么？可以猜出时间、地点。',
    ],
    frames: ['图上有……，他正在……', '从……可以看出，当时是……'],
    checkItems: [
      '找到了图上的人物',
      '找到了人物的动作',
      '找到了周围的环境',
      '写出了时间和地点',
      '用上了图上的小细节',
      '读了一遍并改出错字',
    ],
    gradeTips: {
      1: '一年级：把看到的人、动作、环境各写一句，2–3 句，15–50 字。',
      2: '二年级：按「看人物—看动作—看环境」写完整，5–8 句，50–120 字。',
    },
    figureOk: () => true,
  },
  {
    id: 'shun-xu',
    label: '观察顺序',
    short: '观察顺序',
    focus: '按顺序看：从上到下、由远及近、从左到右；多幅图按先后',
    steps: [
      '先定顺序：从远到近，或者从上到下、从左到右。',
      '按顺序说：先看到了什么，又看到了什么。',
      '用「先……接着……然后……最后……」把经过串起来。',
    ],
    frames: ['先……接着……然后……最后……', '远处有……，近处有……'],
    checkItems: [
      '按一个固定顺序观察',
      '先写了远处或上方的景物',
      '再写了近处或下方的人物',
      '用上了表示顺序的词',
      '没有把同一处写两遍',
      '句子之间衔接自然',
    ],
    gradeTips: {
      1: '一年级：选一个顺序，说清先看到什么、后看到什么，2–3 句。',
      2: '二年级：按顺序写景和人，用上「先……接着……然后……」，5–8 句。',
    },
    figureOk: () => true,
  },
  {
    id: 'kuo-ju',
    label: '把句子写具体',
    short: '写具体',
    focus: '扩句三加：加时间地点、加「怎么样」、加心情',
    steps: [
      '先写一句最基本的「谁干什么」。',
      '加一加：什么时候、在哪里、怎样地做。',
      '再补一句心情或想象，句子就具体了。',
    ],
    frames: ['……的时候，……在……里……地……', '看到……，他……极了，忍不住……'],
    checkItems: [
      '先写出了一句完整的句子',
      '加上了时间或地点',
      '加上了「怎么样地」',
      '加上了人物的心情',
      '有一处好词好句',
      '读起来不重复啰嗦',
    ],
    gradeTips: {
      1: '一年级：把一句「谁干什么」扩成两句，加上时间地点和心情，15–50 字。',
      2: '二年级：每句都试着加修饰，写 5–8 句，50–120 字，至少一处比喻或想象。',
    },
    figureOk: () => true,
  },
  {
    id: 'dong-zuo',
    label: '动作与细节',
    short: '动作细节',
    focus: '找 3 个动词 + 1 个神态',
    steps: [
      '圈出图上的动作，至少找出 3 个动词。',
      '看看人物的表情：眼睛、嘴巴是什么样的？',
      '把动作和神态连起来写，让人物像活了一样。',
    ],
    frames: ['他先……，接着……，然后……', '他……地说：「……」'],
    checkItems: [
      '写出了至少 3 个动作',
      '动作有先后顺序',
      '写出了人物的神态或表情',
      '用上了「先、接着、然后」等词',
      '没有只写「他很高兴」',
      '读起来像放电影一样清楚',
    ],
    gradeTips: {
      1: '一年级：找出图上 3 个动作，用 2–3 句写下来，15–50 字。',
      2: '二年级：把 3 个动作和 1 个神态连起来写，5–8 句，50–120 字。',
    },
    figureOk: (fig) => fig.tags.includes('action'),
  },
  {
    id: 'xiang-xiang',
    label: '想象补白',
    short: '想象补白',
    focus: '补对话、补心理、补结尾',
    steps: [
      '想一想：图里的人会说什么？加一句对话。',
      '猜一猜：他心里会怎么想？补一句心理。',
      '最后加一句结尾：结果怎么样，心情怎么样。',
    ],
    frames: ['……说：「……」', '他心里想：……'],
    checkItems: [
      '补了一句人物对话',
      '对话加了冒号和引号',
      '补了一句心理活动',
      '想象合情合理，不脱离图画',
      '加了一句结尾',
      '结尾写出了心情或结果',
    ],
    gradeTips: {
      1: '一年级：给图上的人物补一句话，再写一句心情，2–3 句，15–50 字。',
      2: '二年级：补对话、心理和结尾各一处，5–8 句，50–120 字。',
    },
    figureOk: () => true,
  },
  {
    id: 'duo-tu',
    label: '多幅图接龙',
    short: '多幅接龙',
    focus: '先……接着……然后……最后……',
    steps: [
      '先给几幅图排好顺序，看懂每幅图画了什么。',
      '用「先……接着……然后……最后……」说经过。',
      '重点写一幅最有趣的图，其他图简单交代。',
    ],
    frames: ['先……接着……然后……最后……', '……的时候，……，最后……'],
    checkItems: [
      '看懂了每幅图的意思',
      '按先后顺序写，没有颠倒',
      '用上了「先、接着、然后、最后」',
      '重点写了一幅图',
      '人物在几幅图里前后一致',
      '结尾写了结果或心情',
    ],
    gradeTips: {
      1: '一年级：用「先……接着……最后……」把几幅图连成 2–3 句，15–50 字。',
      2: '二年级：把几幅图写成一件完整的事，重点写一幅，5–8 句，50–120 字。',
    },
    figureOk: (fig) => fig.panels > 1,
  },
  {
    id: 'ge-shi',
    label: '格式与修改',
    short: '格式修改',
    focus: '开头空两格、标点占一格、写完读三遍',
    steps: [
      '开头空两格，每句话说完加上标点。',
      '标点符号单独占一格，行首不放标点。',
      '写完小声读三遍，改掉错字和不通顺的句子。',
    ],
    frames: ['……，……。', '「……」……说。'],
    checkItems: [
      '开头空了两格',
      '每句都有句末标点',
      '标点符号单独占格',
      '没有错别字',
      '读了三遍并改过句子',
      '卷面整洁，没有乱涂',
    ],
    gradeTips: {
      1: '一年级：写 2–3 句，每句加标点，写完读给大人听，15–50 字。',
      2: '二年级：写 5–8 句，检查空两格、标点占格，自己读三遍再改，50–120 字。',
    },
    figureOk: () => true,
  },
]

export const xiehuaTopicValues = xiehuaTopics.map((t) => t.id)
export function getXiehuaTopic(id) {
  return xiehuaTopics.find((t) => t.id === id) || xiehuaTopics[0]
}

// ---------- 图库按专题过滤 ----------
export function figuresForTopic(topicId) {
  const topic = getXiehuaTopic(topicId)
  return XIEHUA_FIGURES.filter((fig) => topic.figureOk(fig))
}

// 非法图或与专题不兼容的图 → 该专题第一张可用图
export function resolveXiehuaFigure(topicId, figureId) {
  const list = figuresForTopic(topicId)
  const found = list.find((f) => f.id === figureId)
  return found || list[0] || XIEHUA_FIGURES[0]
}

// 直达链接参数校验：topic 默认 si-su，figure 不合法回落该专题第一张，grade 只认 1 / 2
export function normalizeXiehuaQuery(query) {
  const raw = query && typeof query === 'object' && !Array.isArray(query) ? query : {}
  const topic = getXiehuaTopic(String(raw.topic ?? ''))
  const grade = xiehuaGradeValues.includes(String(raw.grade ?? '')) ? String(raw.grade) : '1'
  const figure = resolveXiehuaFigure(topic.id, String(raw.figure ?? ''))
  return { topicId: topic.id, figureId: figure.id, grade }
}

// ---------- 写话分析（纯函数，只提示线索，不打分） ----------
const SENTENCE_SPLIT = /[。！？!?…\n]+/
const ORDER_WORDS = ['先', '首先', '接着', '然后', '最后', '后来']
const SEQ_WORDS = ['接着', '然后', '最后', '后来']
const ACTION_VERBS = [
  '放', '跑', '拉', '举', '挖', '种', '浇', '扶', '扫', '擦', '拖', '看', '读', '翻', '撑', '送',
  '遮', '堆', '滚', '戴', '围', '走', '洗', '冲', '跳', '甩', '数', '喊', '喂', '递', '吃', '捧',
  '包', '扎', '救', '埋', '开', '提', '接', '收', '叠', '捡', '整理', '收拾', '发现', '蹲', '飞',
]
const DIALOGUE_RE = /[“"「][^”"」]+[”"」]/

const ELEMENT_TIPS = {
  time: '还没看到时间的线索，图上是什么时候呢？（写了别的说法可以忽略）',
  place: '还没看到地点的线索，图上是在哪里呢？（写了别的说法可以忽略）',
  who: '图上有谁？试着写出人物的名字或称呼。',
  what: '他们在做什么？把图上的动作写出来。',
  feeling: '可以再加一句心情，让读者知道人物心里怎么想。',
}

export function countXiehuaChars(text) {
  const s = String(text ?? '')
  const m = s.match(/\p{Script=Han}/gu)
  return m ? m.length : 0
}

export function splitXiehuaSentences(text) {
  return String(text ?? '')
    .replace(/\r\n/g, '\n')
    .split(SENTENCE_SPLIT)
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * 分析一段写话：字数 / 句数 / 段落、四要素线索是否写到、顺序词、对话、动词、句末标点与温和提示。
 * 只做线索提示，不打分、不判对错。
 */
export function analyzeXiehua(text, figure, topic, grade = '1') {
  const raw = String(text ?? '').slice(0, XIEHUA_MAX_LEN)
  const trimmed = raw.trim()
  const chars = countXiehuaChars(raw)
  const sentenceList = splitXiehuaSentences(raw)
  const sentences = sentenceList.length
  const paragraphs = raw
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean).length
  const fig = figure || XIEHUA_FIGURES[0]
  const tp = topic || xiehuaTopics[0]
  const keywords = (fig && fig.keywords) || {}

  const hits = {}
  const missing = []
  for (const el of XIEHUA_ELEMENTS) {
    const list = Array.isArray(keywords[el.key]) ? keywords[el.key] : []
    const matched = trimmed ? list.filter((k) => trimmed.includes(k)) : []
    hits[el.key] = matched
    if (!matched.length) missing.push(el.key)
  }

  const orderWords = trimmed ? ORDER_WORDS.filter((w) => trimmed.includes(w)) : []
  const hasOrder = orderWords.includes('先')
    ? orderWords.some((w) => SEQ_WORDS.includes(w))
    : orderWords.filter((w) => SEQ_WORDS.includes(w)).length >= 2
  const hasDialogue = DIALOGUE_RE.test(trimmed)
  const verbs = trimmed ? ACTION_VERBS.filter((v) => trimmed.includes(v)) : []
  const endPunct = sentences > 0 && /[。！？!?…]["”」]?\s*$/.test(trimmed)

  const tips = []
  if (!trimmed) {
    tips.push(`先看图说一说：${tp.focus}。`)
    tips.push('说一说再动笔，会写得更清楚。')
  } else {
    for (const key of missing) tips.push(ELEMENT_TIPS[key])
    if (tp.id === 'duo-tu' && !hasOrder) {
      tips.push('图上有多幅图，试着用「先……接着……然后……最后……」把经过写清楚。')
    }
    if (tp.id === 'xiang-xiang' && !hasDialogue) {
      tips.push('想一想图里的人会说什么，用「……」补一句对话。')
    }
    if (tp.id === 'dong-zuo' && verbs.length < 3) {
      tips.push(`现在写到了 ${verbs.length} 个动作词，图上还能找到更多动作吗？`)
    }
    if (tp.id === 'ge-shi' && !endPunct) {
      tips.push('最后一句话别忘了加上句号、问号或感叹号。')
    }
    if (sentences > 0 && !endPunct && tp.id !== 'ge-shi') {
      tips.push('句末别忘了加标点：句号、问号或感叹号。')
    }
  }

  // 年级参考（只给参考，不报错）
  const g = getXiehuaGrade(grade)
  const gradeNote =
    chars === 0
      ? `参考：${g.label}建议写 ${g.sentences}，约 ${g.chars}。`
      : chars < g.minChars
        ? `现在 ${chars} 字，${g.label}建议写 ${g.sentences}（约 ${g.chars}），可以再多说一两句。`
        : chars > g.maxChars
          ? `现在 ${chars} 字，已经超过${g.label}参考长度（${g.chars}），注意不要写偏题。`
          : `现在 ${chars} 字、${sentences} 句，符合${g.label}参考长度（${g.chars}）。`

  return {
    raw,
    chars,
    sentences,
    paragraphs,
    sentenceList,
    hits,
    missing,
    orderWords,
    hasOrder,
    hasDialogue,
    verbs,
    verbCount: verbs.length,
    endPunct,
    format: { endPunct, sentences },
    tips,
    gradeNote,
  }
}

// ---------- 自查星级维度 ----------
export const xiehuaStarDims = [
  { key: 'content', label: '内容', hint: '四要素齐全、顺序清楚、有想象' },
  { key: 'expression', label: '表达', hint: '句子通顺、用词准确、有修饰' },
  { key: 'writing', label: '书写', hint: '格式正确、标点正确、卷面整洁' },
]
export const XIEHUA_CHECK_COUNT = 6
export function normalizeXiehuaChecks(list) {
  const src = Array.isArray(list) ? list : []
  return Array.from({ length: XIEHUA_CHECK_COUNT }, (_, i) => Boolean(src[i]))
}
export function normalizeXiehuaStars(stars) {
  const src = stars && typeof stars === 'object' ? stars : {}
  const clamp = (n) => Math.min(3, Math.max(0, Math.round(Number(n) || 0)))
  const out = {}
  for (const d of xiehuaStarDims) out[d.key] = clamp(src[d.key])
  return out
}

// ---------- A4 练习纸版式（与汉字专项同一套 270 mm 高度预算） ----------
// 页眉 12 + 间距 1.5 + 正文 250 + 页脚 6.5 = 270 mm（可用 273 mm，留 3 mm 防打印舍入溢出）。
// 正文 250 mm 内：题图 70 + 图注 5 + 支架 20 + 写话格 11 行 × 14 mm = 154 → 249 mm，余 1 mm。
// 写话格直接沿用模板库田字格参数（HANZI_CELL = 14 mm），每行 floor(186 / 14) = 13 格，共 143 格。
export const XIEHUA_SHEET = {
  width: 210,
  height: 297,
  pad: 12,
  contentW: 186,
  headH: 12,
  headGap: 1.5,
  figureH: 70,
  captionH: 5,
  scaffoldH: 20,
  writeH: 154,
  footH: 6.5,
}

export function buildXiehuaSheet({ topicId = 'si-su', figureId = '', grade = '1' } = {}) {
  const topic = getXiehuaTopic(topicId)
  const figure = resolveXiehuaFigure(topic.id, figureId)
  const gradeInfo = getXiehuaGrade(grade)
  const cols = Math.max(1, Math.floor(XIEHUA_SHEET.contentW / HANZI_CELL))
  const rows = Math.max(1, Math.floor(XIEHUA_SHEET.writeH / HANZI_CELL))
  const gridW = cols * HANZI_CELL
  const gridH = rows * HANZI_CELL
  const bodyH = XIEHUA_SHEET.figureH + XIEHUA_SHEET.captionH + XIEHUA_SHEET.scaffoldH + gridH
  const totalH = XIEHUA_SHEET.headH + XIEHUA_SHEET.headGap + bodyH + XIEHUA_SHEET.footH
  return {
    width: XIEHUA_SHEET.width,
    height: XIEHUA_SHEET.height,
    contentW: XIEHUA_SHEET.contentW,
    headH: XIEHUA_SHEET.headH,
    headGap: XIEHUA_SHEET.headGap,
    figureH: XIEHUA_SHEET.figureH,
    captionH: XIEHUA_SHEET.captionH,
    scaffoldH: XIEHUA_SHEET.scaffoldH,
    writeH: gridH,
    footH: XIEHUA_SHEET.footH,
    rows,
    cols,
    cell: HANZI_CELL,
    gridW,
    gridH,
    bodyH,
    totalH,
    topicId: topic.id,
    topicLabel: topic.label,
    figureId: figure.id,
    figureTitle: figure.title,
    grade: gradeInfo.value,
    gradeLabel: gradeInfo.label,
    title: `看图写话 · ${topic.label}`,
    caption: `图 · ${figure.title}`,
    prompts: figure.prompts,
    frames: topic.frames,
    tip: '开头空两格，标点占一格；写完小声读三遍。',
  }
}

export { XIEHUA_FIGURES, getXiehuaFigure }
