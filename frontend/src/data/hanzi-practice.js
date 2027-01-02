// 语文专项练习「汉字书写 / 看拼音写词」的数据与版式计算：
//   六种题型（汉字字帖 / 按笔顺描红 / 汉字描红（带笔顺）/ 汉字描红（带拼音）/ 看拼音写字 / 看拼音写词），
//   自定义练习内容（汉字类输入任意汉字，按输入顺序逐个排版、保留重复汉字以便多练同一字；看拼音写词输入拼音或汉字，音节后数字 1–4 自动标声调，
//   空格分词：空格后代表一个词结束，下一组另起一格括号，一个词可含 2 / 3 / 4 个甚至更多拼音），
//   两种打印版式（A4 标准练习纸 210 × 297 mm / 32 开小册子 122 × 175 mm，小册子可开关封面）。
//
// 版式原则与模板库一致：格子大小直接参考模板库「田字格本 / 拼音田字格本」的纸张格子参数
// （田字格 14 × 14 mm；拼音田字格 上方 8 mm 四线格 + 下方 14 mm 田字格），写字大小不随版式变化，
// 换版式只改变每行格数与每页行数；A4 与小册子的每页行数、字块高度都在此按毫米算好，
// 页面组件只按算出的行列渲染，分页结果与屏幕 / 打印一致；每页都印满整页格子（内容不够时余下用空白格填满）。
// 看拼音写词排成「括号格」：一个词（空格分词的一组）共用一对括号 ——
// 括号里可以有 1 个位、2 个位、3 个位或 4 个位（一个拼音一个位），组内拼音与拼音之间不隔开；
// 每个位上方直接印带声调的拼音（不用四线格），正下方可单独打字、字自动对齐在拼音正下方；每页印满整页括号格。
import { BOOKLET_PAGE, BOOKLET_FOOT, buildBooklet } from './booklet.js'
import { templates } from './templates.js'
import { HANZI_PINYIN, HANZI_STROKE_COUNT } from './hanzi-pinyin.js'
import { parsePinyinContent, groupPinyinWords } from './pinyin-input.js'

// 格子参数直接取模板库「田字格本 / 拼音田字格本」：模板库改格子尺寸时这里自动跟随
const HANZI_TEMPLATE = templates.find((t) => t.id === 'tianzi-book')
const HANZI_PINYIN_TEMPLATE = templates.find((t) => t.id === 'pinyin-book')

export const HANZI_CELL = HANZI_TEMPLATE.layout.cell // mm 田字格边长（同模板库田字格本 14 mm）
export const HANZI_LINE = 0.3 // mm 格子边线线宽（CSS 与布局核算共用；顶线用伪元素叠画，不占行高）
export const HANZI_PINYIN_H = HANZI_PINYIN_TEMPLATE.layout.pinyinH // mm 拼音四线格高度（同模板库拼音田字格本 8 mm）
export const HANZI_GUIDE_CELL = HANZI_CELL // mm「汉字描红（带笔顺）」笔顺示范格：与田字格同宽同列，保证示范行与描红行严格对齐
export const HANZI_LABEL_H = 5 // mm 字块题头行（序号 · 字 · 拼音 · 画数）
export const HANZI_BLOCK_GAP = 3 // mm 字块之间的间距

// 拼音四线三格书写规范：字体用带单层 ɑ / ɡ 的无衬线字族（小学拼音不用印刷体双层 a / g），
// 字号取四线格高的 0.66（x-height ≈ 0.5em 正好占满中格），基线压第三线，上伸字母与声调进上格。
export const PINYIN_FONT = '"Segoe UI", Calibri, Arial, "Microsoft YaHei", "Times New Roman", serif'
export const PINYIN_SIZE_RATIO = 0.66

// 纸面显示用拼音：a → ɑ（U+0251）、g → ɡ（U+0261）；带声调的 a 保留组合调号（ɑ̄ ɑ́ ɑ̌ ɑ̀）。
// 仅用于显示，数据层 / URL / 打印记录仍存标准拼音串（pinyinDisplay 幂等）。
export function pinyinDisplay(text) {
  const s = String(text ?? '')
  if (!s) return ''
  return s.normalize('NFD').replace(/a/g, '\u0251').replace(/g/g, '\u0261').normalize('NFC')
}

// 小册子页边距沿用模板库「田字格本 / 拼音田字格本」的小册子专属页边距：
// 可用区 113 × 155 mm 正好放下 8 × 11 个 14 mm 田字格 / 8 × 7 个 22 mm 拼音田字格（与模板库小册子格阵一致）
export const HANZI_BOOKLET_MARGIN = HANZI_TEMPLATE.bookletMargin
export const HANZI_BOOKLET_USABLE = {
  w: BOOKLET_PAGE.w - HANZI_BOOKLET_MARGIN.x * 2,
  h: BOOKLET_PAGE.h - HANZI_BOOKLET_MARGIN.top - HANZI_BOOKLET_MARGIN.bottom - BOOKLET_FOOT,
}

export const HANZI_DEFAULT_CONTENT = '天地人你我他一二三四五上下口耳目手足日月水火'

// 看拼音写词：空格分词，一个词占一对括号（括号内 1–4 个位，按空格决定）
//   2 个拼音：天空 大地 花草 树木；3 个拼音：小学生 图书馆 向日葵 大自然；4 个拼音：一心一意 花红柳绿 惊天动地
export const PINYIN_WORD_DEFAULT_CONTENT =
  'tian1kong1 da4di4 hua1cao3 shu4mu4 xiao3xue2sheng1 tu2shu1guan3 xiang4ri4kui2 da4zi4ran2 yi1xin1yi1yi4 hua1hong2liu3lv4 jing1tian1dong4di4'

// 某题型对应的默认练习内容
export function defaultHanziContent(type) {
  return type === 'pinyin-word' ? PINYIN_WORD_DEFAULT_CONTENT : HANZI_DEFAULT_CONTENT
}

export const hanziTypes = [
  {
    value: 'zitie',
    label: '汉字字帖',
    tagline: '黑色范字 + 空白田字格临写',
    desc: '每字一行：首格印黑色范字，余为空白田字格，照范字临写。',
  },
  {
    value: 'bishun',
    label: '按笔顺描红',
    tagline: '逐笔分解，按笔顺描红',
    desc: '每字按笔顺拆格：首格仅第 1 笔，其后逐格添一笔，末格为整字；各格淡色印出，格角数字为笔顺序号。不足一行以空白格补满，余页亦然。',
  },
  {
    value: 'miaohong-bishun',
    label: '汉字描红（带笔顺）',
    tagline: '整字描红 + 笔顺示范',
    desc: '每字先以示范格演示笔顺（逐格添一笔，新笔深色标出，格角数字为序号），其下整行淡色整字描红；上下同列对齐，不足处以空白格补齐。',
  },
  {
    value: 'miaohong-pinyin',
    label: '汉字描红（带拼音）',
    tagline: '拼音田字格整字描红',
    desc: '每字一行拼音田字格：格上为拼音四线格与带声调拼音，格内为淡色整字，逐格描红。',
  },
  {
    value: 'pinyin-write',
    label: '看拼音写字',
    tagline: '看拼音在田字格里写字',
    desc: '每字一行拼音田字格：格上给出拼音，格内留空，按音写字。',
  },
  {
    value: 'pinyin-word',
    label: '看拼音写词',
    tagline: '看拼音在括号格里写词语',
    desc: '一个词一组括号（按空格分词，1–4 个位一组，组内不隔开）：位上方印带声调拼音，下方可逐位打字并对齐；换行不拆词。',
  },
]
export const hanziTypeValues = hanziTypes.map((t) => t.value)
export const getHanziType = (value) => hanziTypes.find((t) => t.value === value) || hanziTypes[0]

export const hanziFormats = [
  { value: 'a4', label: 'A4 标准练习纸' },
  { value: 'booklet', label: '32 开练习本小册子' },
]
export const hanziFormatValues = hanziFormats.map((f) => f.value)

// 两种版式的可用区（毫米）：
//   A4：210 × 297 mm，页边距 12 mm（与 @page 一致），内容 186 × 273；
//       页眉（标题 + 说明 + 姓名/班级/日期栏）固定 20 mm，正文区 250 mm。
//   32 开小册子：122 × 175 mm，页边距沿用模板库田字格本的 bookletMargin（左右 4.5 / 上 6.5 / 下 7.5 mm），
//       页脚 6 mm，正文区 113 × 155 mm，不设页眉。
const FORMAT_GEOM = {
  a4: { width: 210, height: 297, pad: 12, contentW: 186, headH: 20, bodyH: 250 },
  booklet: {
    width: BOOKLET_PAGE.w,
    height: BOOKLET_PAGE.h,
    contentW: HANZI_BOOKLET_USABLE.w,
    headH: 0,
    bodyH: HANZI_BOOKLET_USABLE.h,
  },
}

const hanRe = /\p{Script=Han}/u

// 自定义练习内容 → 汉字数组：只保留汉字，去掉标点、字母、数字与空格，按输入顺序保留全部汉字。
// 不再去重：重复出现的汉字各占一行（可多次练同一字），内容量真正决定页数，超过一页自动分页。
export function parseHanziContent(text) {
  const out = []
  for (const ch of String(text ?? '')) {
    if (hanRe.test(ch)) out.push(ch)
  }
  return out
}

export function hanziPinyinOf(ch) {
  return HANZI_PINYIN[ch] || ''
}

export function hanziStrokeCount(ch) {
  return HANZI_STROKE_COUNT[ch] || 0
}

// 看拼音写词「括号格」几何（毫米）：一个词（空格分词的一组）共用一对括号 —— 括号内 1–4 个位（一个拼音一个位），
// 组内拼音与拼音之间只留 slotGap、不画括号；组左右两端各留 padX 给括号弧线；上方直接印拼音、不用四线格，
// 每个位正下方可单独打字（字居中显示在该拼音正下方，打印时一并印出）。
//   词与词之间留更大间距（wordGap），换行不拆词（超长词按每行最大位数分段，各段独立成组）；
//   A4：位宽 13 mm、位距 1.2 mm、括号内边距 2 mm、组距 4.5 mm，拼音区 8 mm + 书写区 10 mm + 行距 13 mm = 行高 31 mm
//       （版心排 8 行，每行最多 12 位；空白行按 4 + 4 + 4 位三组铺满）；
//   32 开：位宽 12.5 mm、位距 1 mm、括号内边距 1.6 mm、组距 3.2 mm，拼音区 7 mm + 书写区 9 mm + 行距 9 mm = 行高 25 mm
//       （版心排 6 行，每行最多 8 位；空白行按 4 + 4 位两组铺满）。
const PINYIN_WORD_GEOM = {
  a4: { slotW: 13, slotGap: 1.2, padX: 2, wordGap: 4.5, pinyinH: 8, bracketH: 10, rowGap: 13, pinyinSize: 10, charSize: 15 },
  booklet: { slotW: 12.5, slotGap: 1, padX: 1.6, wordGap: 3.2, pinyinH: 7, bracketH: 9, rowGap: 9, pinyinSize: 9, charSize: 13 },
}

export function isPinyinWordType(type) {
  return type === 'pinyin-word'
}

// 某版式下某题型的版面参数
export function hanziLayout(format, type) {
  const g = FORMAT_GEOM[format] || FORMAT_GEOM.a4
  const cols = Math.max(1, Math.floor(g.contentW / HANZI_CELL))
  const pinyin = type === 'miaohong-pinyin' || type === 'pinyin-write'
  const rowH = pinyin ? HANZI_PINYIN_H + HANZI_CELL : HANZI_CELL
  const rows = Math.max(1, Math.floor(g.bodyH / rowH))
  // 笔顺示范格与田字格同宽（14 mm）、同列数：示范行与下方整字描红行左右严格对齐，不再出现大小不一 / 错位
  const guideCols = cols
  const common = {
    format,
    ...g,
    cols,
    rows,
    rowH,
    pinyin,
    guideCols,
    gridW: cols * HANZI_CELL,
    guideW: guideCols * HANZI_GUIDE_CELL,
    // 字块宽度 = 格子行宽 + 0.3 mm 左边框，行在块内左对齐贴合、不出现亚像素抖动。
    // 示范行与描红行同宽（均 cols × HANZI_CELL），故不再需要取两种行宽的最大值。
    blockW: cols * HANZI_CELL + HANZI_LINE,
  }
  if (type === 'pinyin-word') {
    const pw = PINYIN_WORD_GEOM[format] || PINYIN_WORD_GEOM.a4
    const pwRowH = pw.pinyinH + pw.bracketH + pw.rowGap
    const rows = Math.max(1, Math.floor(g.bodyH / pwRowH))
    // 一行最多几位：一个含 n 位的括号组宽 = n·slotW + (n-1)·slotGap + 2·padX（要能单独放进版心）
    const maxSlotsPerRow = Math.max(
      1,
      Math.floor((g.contentW - 2 * pw.padX + pw.slotGap) / (pw.slotW + pw.slotGap))
    )
    const layout = {
      ...common,
      kind: 'pinyin-word',
      pinyin: true,
      cols: maxSlotsPerRow,
      rows,
      rowH: pwRowH,
      slotW: pw.slotW,
      slotGap: pw.slotGap,
      padX: pw.padX,
      wordGap: pw.wordGap,
      maxSlotsPerRow,
      pinyinH: pw.pinyinH,
      bracketH: pw.bracketH,
      pinyinSize: pw.pinyinSize,
      charSize: pw.charSize,
      unitH: pw.pinyinH + pw.bracketH,
    }
    layout.blankGroups = blankGroupPlan(layout)
    return layout
  }
  return common
}

// 一个词（若干音节）的组宽（毫米）：n 个位 × slotW + 位距 slotGap + 左右括号内边距 2·padX。
// 同一个括号把整组包住，组内各拼音之间不再是独立的括号格，所以宽度要算上两端的括号内边距。
export function pinyinWordWidth(syllables, layout) {
  const n = Array.isArray(syllables) ? syllables.length : 0
  if (!n || !layout || !layout.slotW) return 0
  return n * layout.slotW + (n - 1) * layout.slotGap + 2 * (layout.padX || 0)
}

// 空白行的空白括号分配：每行最大位数尽量均分成若干组（每组最多 4 位，对应「一个括号 1–4 个位」），
// 组内位数相同或相差 1，组宽之和（含组间 slotGap，与 .pw-row--blank 的 gap 一致）不得超过版心；
// 放不下就减少组数；整行仍放不下时再从少一位起试（小册子 8 位 → 4+4 含组距 113.4 mm 超出 113 mm 版心，退为 4+3）。
export function blankGroupPlan(layout) {
  if (!layout || !layout.maxSlotsPerRow || !layout.slotW || !layout.contentW) return []
  const n = Math.max(1, Math.floor(layout.maxSlotsPerRow))
  const gap = Math.max(0, layout.slotGap || 0)
  const per = (c) => c * layout.slotW + Math.max(0, c - 1) * gap + 2 * (layout.padX || 0)
  const width = (groups) => groups.reduce((a, c) => a + per(c), 0) + Math.max(0, groups.length - 1) * gap
  const plan = (total, g) => {
    const base = Math.floor(total / g)
    const rem = total % g
    return Array.from({ length: g }, (_, i) => base + (i < rem ? 1 : 0))
  }
  for (let total = n; total >= 1; total -= 1) {
    const maxGroups = Math.max(1, Math.ceil(total / 4))
    for (let g = maxGroups; g >= 1; g -= 1) {
      const groups = plan(total, g)
      if (groups[0] <= 4 && width(groups) <= layout.contentW + 1e-9) return groups
    }
  }
  return [1]
}

// 按词流式排行：相邻括号组之间留 wordGap；放不下就换行，整词换行不拆开；
// 单个词长过一行时按每行最大位数 maxSlotsPerRow 拆成多段，每段各自成组（带自己的括号）
export function packPinyinRows(words, layout) {
  const rows = []
  if (!layout || !Array.isArray(words)) return rows
  const maxW = layout.contentW
  const maxSlots = Math.max(1, layout.maxSlotsPerRow || 1)
  const items = []
  for (const w of words) {
    const syls = Array.isArray(w) ? w : []
    if (!syls.length) continue
    for (let i = 0; i < syls.length; i += maxSlots) {
      items.push({ syllables: syls.slice(i, i + maxSlots), cont: i > 0 })
    }
  }
  let row = null
  let used = 0
  for (const item of items) {
    const width = pinyinWordWidth(item.syllables, layout)
    if (!row) {
      row = { no: 1, words: [] }
      rows.push(row)
      used = 0
    }
    let gap = row.words.length ? layout.wordGap : 0
    if (row.words.length && used + gap + width > maxW + 1e-9) {
      row = { no: rows.length + 1, words: [] }
      rows.push(row)
      used = 0
      gap = 0
    }
    used += gap + width
    row.words.push(item.syllables)
  }
  return rows
}

export function isBlockType(type) {
  return type === 'bishun' || type === 'miaohong-bishun'
}

// 字块的笔顺分解占几行（bishun 按 14 mm 田字格、miaohong-bishun 按 14 mm 示范格）
export function blockLines(type, steps, layout) {
  const per = type === 'bishun' ? layout.cols : layout.guideCols
  return Math.max(1, Math.ceil(steps / per))
}

export function blockHeight(type, steps, layout) {
  if (type === 'bishun') return HANZI_LABEL_H + blockLines(type, steps, layout) * HANZI_CELL + HANZI_BLOCK_GAP
  if (type === 'miaohong-bishun') {
    return HANZI_LABEL_H + blockLines(type, steps, layout) * HANZI_GUIDE_CELL + HANZI_CELL + HANZI_BLOCK_GAP
  }
  return layout.rowH
}

// 把 1..steps 按每行 per 个切成分行数组（如 12 画、每行 10 格 → [[1..10],[11,12]]）
export function stepLinesOf(steps, per) {
  const lines = []
  for (let k = 1; k <= steps; k += per) {
    const line = []
    for (let n = k; n < Math.min(k + per, steps + 1); n += 1) line.push(n)
    lines.push(line)
  }
  return lines
}

// 把一行笔顺格按每行格数补足到整行：补入 0 表示空白格（不印笔画、不带序号），
// 让按笔顺描红（14 mm 田字格行）与描红带笔顺的示范行（14 mm 格行）都铺满版心，右侧不留空白
export function padStepLine(line, per) {
  const out = Array.isArray(line) ? line.slice() : []
  const n = Math.max(0, Math.floor(Number(per) || 0))
  for (let k = out.length; k < n; k += 1) out.push(0)
  return out
}

// 字块页下方可补的空白田字格行数：按版心剩余高度取整（不足一行的高度不补），内容少的页也把格子印满整页
export function blockFillerRowCount(layout, blocks) {
  if (!layout || !layout.rowH || !Array.isArray(blocks)) return 0
  const used = blocks.reduce((a, b) => a + (b && b.height ? b.height : 0), 0)
  return Math.max(0, Math.floor((layout.bodyH - used) / layout.rowH))
}

/**
 * 按「题型 + 自定义内容 + 版式」算出全部练习页。
 * 看拼音写词按空格分词（一组一个词、一个词共用一对括号），另有 words / wordCount / syllableCount 等字段。
 * @returns {{
 *   type:string, format:string, chars:string[], layout:object,
 *   pages:Array<{rows?:Array<{no:number,ch:string}>, blocks?:Array<object>}>,
 *   practice:number, booklet:object|null, pinyinMissing:string[], strokeMissing:string[]
 * }}
 */
// 单次练习输入上限：防止超长粘贴或恶意 URL query 触发无界排版与渲染
const MAX_DOC_INPUT = 1200
const MAX_DOC_CHARS = 240
const MAX_DOC_WORDS = 120

// 手动分页符：单独一行「---」（3 个及以上连字符）或「——」（2 个及以上破折号），以及空行（只含空白的行）。
// 分页符之后的内容另起一页；连续的分页符、首尾的分页符与空白段落不会产生空白页。
const PAGE_BREAK_LINE = /^(?:-{3,}|—{2,})$/

export function splitPageSegments(text) {
  const lines = String(text ?? '').split(/\r?\n/)
  const segments = []
  let buf = []
  const flush = () => {
    const seg = buf.join('\n')
    if (seg.trim()) segments.push(seg)
    buf = []
  }
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || PAGE_BREAK_LINE.test(trimmed)) {
      flush()
      continue
    }
    buf.push(line)
  }
  flush()
  return segments
}

export function buildHanziDoc({ type = 'zitie', content = '', format = 'a4', withCover = true } = {}) {
  const safeContent = String(content ?? '').slice(0, MAX_DOC_INPUT)
  // 按手动分页符切成若干段，每段各自排版分页（段内排满照常自动换页，段间强制另起一页）
  const segments = splitPageSegments(safeContent)
  if (type === 'pinyin-word') {
    const layout = hanziLayout(format, type)
    const parsedList = segments.map((seg) => parsePinyinContent(seg))
    const wordsBySeg = segments.map(() => [])
    const allWords = []
    const seen = new Set()
    const unrecognized = []
    let duplicates = 0
    let inputSyllableCount = 0
    parsedList.forEach((parsed, si) => {
      inputSyllableCount += parsed.syllables.length
      for (const ch of parsed.unrecognized) {
        if (!unrecognized.includes(ch)) unrecognized.push(ch)
      }
      for (const g of parsed.groups) {
        const chunk = g.map((s) => (typeof s === 'string' ? s : s && s.text)).filter(Boolean)
        if (!chunk.length) continue
        const key = chunk.join(' ')
        if (seen.has(key)) {
          duplicates += 1
          continue
        }
        seen.add(key)
        allWords.push(chunk)
        wordsBySeg[si].push(chunk)
      }
    })
    const words = allWords.slice(0, MAX_DOC_WORDS)
    const allowed = new Set(words)
    const syllableCount = words.reduce((n, w) => n + w.length, 0)
    const pages = []
    let rowOffset = 0
    for (const segWords of wordsBySeg) {
      const kept = segWords.filter((w) => allowed.has(w))
      if (!kept.length) continue
      const rowObjs = packPinyinRows(kept, layout)
      rowObjs.forEach((row, i) => {
        row.no = rowOffset + i + 1
      })
      rowOffset += rowObjs.length
      for (let i = 0; i < rowObjs.length; i += layout.rows) {
        pages.push({ rows: rowObjs.slice(i, i + layout.rows) })
      }
    }
    const booklet =
      format === 'booklet' && pages.length
        ? buildBooklet({ practicePages: pages.length, withCover: Boolean(withCover) })
        : null
    return {
      type,
      format,
      chars: [],
      words,
      wordCount: words.length,
      syllableCount,
      inputSyllableCount,
      duplicates,
      layout,
      pages,
      practice: pages.length,
      booklet,
      pinyinMissing: unrecognized,
      strokeMissing: [],
    }
  }

  // 汉字类内容同样按分页符分段，全文共用 240 字上限
  const segCharsList = []
  let budget = MAX_DOC_CHARS
  for (const seg of segments) {
    if (budget <= 0) break
    const list = parseHanziContent(seg).slice(0, budget)
    budget -= list.length
    if (list.length) segCharsList.push(list)
  }
  const chars = segCharsList.flat()
  const layout = hanziLayout(format, type)
  const pages = []

  if (isBlockType(type)) {
    // 字块高度固定（毫米），段内按累计高度贪心分页；单块超过一页高度时也独占一页；分页符另起一页
    let seq = 0
    for (const list of segCharsList) {
      let page = { blocks: [], used: 0 }
      for (const ch of list) {
        seq += 1
        const steps = hanziStrokeCount(ch)
        const height = steps
          ? blockHeight(type, steps, layout)
          : HANZI_LABEL_H + HANZI_CELL + HANZI_BLOCK_GAP
        if (page.blocks.length && page.used + height > layout.bodyH) {
          pages.push(page)
          page = { blocks: [], used: 0 }
        }
        page.blocks.push({
          no: seq,
          ch,
          steps,
          height,
          lines: steps ? blockLines(type, steps, layout) : 1,
        })
        page.used += height
      }
      if (page.blocks.length) pages.push(page)
    }
  } else {
    const perPage = layout.rows
    let seq = 0
    for (const list of segCharsList) {
      for (let i = 0; i < list.length; i += perPage) {
        pages.push({
          rows: list.slice(i, i + perPage).map((ch, j) => ({ no: seq + i + j + 1, ch })),
        })
      }
      seq += list.length
    }
  }

  // 缺字提示按唯一字去重即可（内容允许重复，但提示里不必把同一个字列多遍）
  const uniqueChars = [...new Set(chars)]
  const pinyinMissing = uniqueChars.filter((ch) => !HANZI_PINYIN[ch])
  const strokeMissing = uniqueChars.filter((ch) => !HANZI_STROKE_COUNT[ch])

  const booklet =
    format === 'booklet' && pages.length
      ? buildBooklet({ practicePages: pages.length, withCover: Boolean(withCover) })
      : null

  return { type, format, chars, layout, pages, practice: pages.length, booklet, pinyinMissing, strokeMissing }
}

// 小册子某页号对应的练习页数据（封面返回 null，补齐页返回 null 且 padded 为 true）
export function bookletPracticePage(booklet, doc, no) {
  const info = booklet.pages.find((p) => p.no === no)
  if (!info || info.type !== 'practice') return { info, page: null }
  const idx = no - 1 - booklet.cover
  return { info, page: idx < doc.pages.length ? doc.pages[idx] : null }
}

// 当前版式与题型的说明（侧栏说明卡）
export function hanziCardBody(doc) {
  const meta = getHanziType(doc.type)
  const L = doc.layout
  if (doc.type === 'pinyin-word') {
    const unit = `组间留距，位上方印拼音，正下方 ${L.bracketH} mm 书写位写一字`
    const capacity =
      doc.format === 'a4'
        ? `A4 每行至多 ${L.maxSlotsPerRow} 位、每页 ${L.rows} 行（${unit}），共 ${doc.wordCount} 个词（${doc.syllableCount} 个拼音）、${doc.practice} 页；不足整页以空白括号补齐。`
        : `32 开小册子每行至多 ${L.maxSlotsPerRow} 位、每页 ${L.rows} 行（${unit}），共 ${doc.wordCount} 个词（${doc.syllableCount} 个拼音）、练习 ${doc.practice} 页；不足整页以空白括号补齐。`
    return `${meta.desc}${capacity}`
  }
  const unit = L.pinyin ? `${HANZI_PINYIN_H} mm 拼音格 + ${HANZI_CELL} mm 田字格` : `${HANZI_CELL} mm 田字格`
  const capacity =
    doc.format === 'a4'
      ? `A4 每行 ${L.cols} 格、每页 ${L.rows} 行（${unit}），共 ${doc.chars.length} 字、${doc.practice} 页；不足整页以空白格补齐。`
      : `32 开小册子每行 ${L.cols} 格、每页 ${L.rows} 行（${unit}），共 ${doc.chars.length} 字、练习 ${doc.practice} 页；不足整页以空白格补齐。`
  return `${meta.desc}${capacity}`
}

// 小册子封面文案
export function hanziCoverMeta(doc) {
  const meta = getHanziType(doc.type)
  if (doc.type === 'pinyin-word') {
    const L = doc.layout
    const sample = doc.words.slice(0, 6).map((w) => w.join(' ')).join(' / ')
    const excerpt = doc.wordCount
      ? `练习内容：${sample}${doc.wordCount > 6 ? ` 等 ${doc.wordCount} 个词` : `（共 ${doc.wordCount} 个词）`}`
      : '练习内容：请在页面左侧输入拼音或汉字'
    return {
      eyebrow: '语文 · 看拼音写词',
      title: meta.label,
      spec: `${meta.tagline} · ${doc.wordCount} 个词`,
      excerpt,
      note: `一个词一组括号（括号里 1–4 个位，按空格决定，组内拼音之间不隔开）：上方印带声调的拼音，每个拼音正下方一个位写一个字，可逐位打字并自动对齐在拼音正下方；词与词之间留更大间距。本册为 32 开练习本（122 × 175 mm），每行最多 ${L.maxSlotsPerRow} 位、每页 ${L.rows} 行；沿中线对折后用订书机装订。`,
    }
  }
  const sample = doc.chars.slice(0, 12).join('')
  const more = doc.chars.length > 12 ? `等 ${doc.chars.length} 字` : `（共 ${doc.chars.length} 字）`
  return {
    eyebrow: '语文 · 汉字书写',
    title: meta.label,
    spec: `${meta.tagline} · ${doc.chars.length} 字`,
    excerpt: doc.chars.length ? `练习内容：${sample}${more}` : '练习内容：请在页面左侧输入要练习的汉字',
    note: `${meta.desc}本册为 32 开练习本（122 × 175 mm），每行 ${doc.layout.cols} 格、每页 ${doc.layout.rows} 行；沿中线对折后用订书机装订。`,
  }
}

export { HANZI_PINYIN, HANZI_STROKE_COUNT, parsePinyinContent, groupPinyinWords }
