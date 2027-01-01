// 看拼音写词的拼音输入解析：
//   - 音节后直接跟数字 1–4 自动生成声调：tian1 → tiān、lv4 → lǜ、liu3 → liǔ
//   - 不带数字（或数字 0 / 5）不加声调：tian → tian、ma5 → ma
//   - v / u: 可代替 ü；已带声调符号的拼音原样保留；字母统一转小写
//   - 字母连写（无空格、无数字）时按内置拼音音节表贪心切分：tiandi → tian di
//   - 空格（以及标点）代表一个词结束、下一个词另起一组括号：tian1kong1 da4di4 → 两组（tiān kōng / dà dì），
//     每组内的音节数不限（1 个、2 个、3 个、4 个都可以），组内音节连写即可，共用一个括号
//   - 也可直接输入汉字，按 HANZI_PINYIN 取带声调拼音（方便从汉字字帖内容直接切换）
import { HANZI_PINYIN } from './hanzi-pinyin.js'

const TONE_MARKS = {
  a: ['ā', 'á', 'ǎ', 'à'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
}
const VOWELS = new Set(['a', 'o', 'e', 'i', 'u', 'ü'])
const MARK_INFO = new Map()
for (const [base, list] of Object.entries(TONE_MARKS)) {
  list.forEach((mark, idx) => MARK_INFO.set(mark, { base, tone: idx + 1 }))
}

const HAN_RE = /\p{Script=Han}/u
const LATIN_RE = /\p{Script=Latin}/u

// 去掉声调符号（ā → a、ǜ → ü），用于判断音节、贪心切分与标调
export function stripToneMarks(text) {
  let out = ''
  for (const ch of String(text ?? '')) {
    const info = MARK_INFO.get(ch)
    out += info ? info.base : ch
  }
  return out
}

// 带声调拼音 → 声调数字（1–4；无声调返回 0）
export function toneNumberOf(text) {
  for (const ch of String(text ?? '')) {
    const info = MARK_INFO.get(ch)
    if (info) return info.tone
  }
  return 0
}

// 标调位置：有 a 标 a，无 a 找 o、e；都没有时标在最后一个元音上（iu 标 u、ui 标 i）
function toneIndex(base) {
  for (const v of ['a', 'o', 'e']) {
    const idx = base.indexOf(v)
    if (idx >= 0) return idx
  }
  for (let i = base.length - 1; i >= 0; i -= 1) {
    if (VOWELS.has(base[i])) return i
  }
  return -1
}

// 给一个无声调拼音音节标上第 tone 声（1–4）；其他值不加声调
export function addToneMark(base, tone) {
  const n = Number(tone)
  if (!Number.isInteger(n) || n < 1 || n > 4) return base
  const idx = toneIndex(base)
  if (idx < 0) return base
  const marked = TONE_MARKS[base[idx]]?.[n - 1]
  if (!marked) return base
  return base.slice(0, idx) + marked + base.slice(idx + 1)
}

function normalizeInput(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/u:/g, 'ü')
    .replace(/v/g, 'ü')
}

// 字母 + 末尾数字 → 显示拼音（带数字时重新标调；无数字时保留原样）
export function applyToneDigit(letters, digit = '') {
  const base = stripToneMarks(normalizeInput(letters))
  if (digit === '' || digit === null || digit === undefined) return base
  const n = Number(digit)
  return n >= 1 && n <= 4 ? addToneMark(base, n) : base
}

// 由 3500 字拼音表得到合法音节（去声调）集合，用于连写切分
const VALID_BASES = new Set()
for (const py of Object.values(HANZI_PINYIN)) {
  const base = stripToneMarks(py).replace(/v/g, 'ü')
  if (base) VALID_BASES.add(base)
}
for (const extra of ['m', 'n', 'ng', 'hm', 'hng']) VALID_BASES.add(extra)

function splitBaseRun(base) {
  const parts = []
  let pos = 0
  while (pos < base.length) {
    let end = Math.min(base.length, pos + 6)
    let matched = -1
    for (; end > pos; end -= 1) {
      if (VALID_BASES.has(base.slice(pos, end))) {
        matched = end
        break
      }
    }
    if (matched < 0) return null
    parts.push([pos, matched])
    pos = matched
  }
  return parts
}

function emitLetters(letters, digit, out) {
  const baseStr = stripToneMarks(letters)
  if (digit !== '') {
    const n = Number(digit)
    out.push({
      raw: letters + digit,
      base: baseStr,
      tone: n >= 1 && n <= 4 ? n : 0,
      text: n >= 1 && n <= 4 ? addToneMark(baseStr, n) : baseStr,
    })
    return
  }
  if (VALID_BASES.has(baseStr)) {
    out.push({ raw: letters, base: baseStr, tone: toneNumberOf(letters), text: letters })
    return
  }
  const parts = splitBaseRun(baseStr)
  if (!parts || parts.length <= 1) {
    out.push({ raw: letters, base: baseStr, tone: toneNumberOf(letters), text: letters })
    return
  }
  // 去声调后长度不变（一个字符对应一个字符），可直接按切分位取下原字母
  for (const [start, end] of parts) {
    const slice = letters.slice(start, end)
    out.push({ raw: slice, base: baseStr.slice(start, end), tone: toneNumberOf(slice), text: slice })
  }
}

/**
 * 解析看拼音写词的内容：字母音节（可带数字调号）、汉字（自动注音）、标点与空白忽略。
 * 连续的非空白片段为一组（一个词）：空格 / 标点结束当前组，下一组另起一组括号（一个词一对括号）；
 * 组内音节数不固定（2 / 3 / 4 个都按输入原样留在同一组里）。
 * @returns {{
 *   syllables:Array<{raw:string, base:string, tone:number, text:string}>,
 *   groups:Array<Array<{raw:string, base:string, tone:number, text:string}>>,
 *   unrecognized:string[]
 * }}
 */
export function parsePinyinContent(text) {
  const raw = normalizeInput(text)
  // 按码点切分（Array.from），生僻汉字（如扩展 B 区）不会被 UTF-16 代理对拆开
  const chars = Array.from(raw)
  const syllables = []
  const groups = []
  const unrecognized = []
  let current = []
  const closeGroup = () => {
    if (current.length) {
      groups.push(current)
      current = []
    }
  }
  let i = 0
  while (i < chars.length) {
    const ch = chars[i]
    if (HAN_RE.test(ch)) {
      const py = HANZI_PINYIN[ch]
      if (py) {
        const base = stripToneMarks(py)
        const syl = { raw: ch, base, tone: toneNumberOf(py), text: py }
        syllables.push(syl)
        current.push(syl)
      } else if (!unrecognized.includes(ch)) {
        unrecognized.push(ch)
      }
      i += 1
      continue
    }
    if (LATIN_RE.test(ch)) {
      let j = i
      while (j < chars.length && LATIN_RE.test(chars[j])) j += 1
      const letters = chars.slice(i, j).join('')
      i = j
      let digit = ''
      if (i < chars.length && chars[i] >= '0' && chars[i] <= '9') {
        let k = i
        while (k < chars.length && chars[k] >= '0' && chars[k] <= '9') k += 1
        digit = chars[k - 1]
        i = k
      }
      const out = []
      emitLetters(letters, digit, out)
      for (const syl of out) {
        syllables.push(syl)
        current.push(syl)
      }
      continue
    }
    // 空白、标点、其他字符：结束当前词，下一组另起一组括号（一个词一对括号）
    closeGroup()
    i += 1
  }
  closeGroup()
  return { syllables, groups, unrecognized }
}

// 按空格分组结果直接生成词表：每组一个词（一个词一对括号），整词去重（保留第一次出现）
export function groupPinyinWords(groups) {
  const words = []
  const seen = new Set()
  let duplicates = 0
  for (const g of Array.isArray(groups) ? groups : []) {
    const chunk = (Array.isArray(g) ? g : String(g ?? '').split(/\s+/))
      .map((s) => (typeof s === 'string' ? s : s && s.text))
      .filter(Boolean)
    if (!chunk.length) continue
    const key = chunk.join(' ')
    if (seen.has(key)) {
      duplicates += 1
      continue
    }
    seen.add(key)
    words.push(chunk)
  }
  return { words, duplicates }
}
