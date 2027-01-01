// 时间单位换算生成器：基础换算（天/时/分/秒相邻单位整倍数）与进阶换算（含复合单位）。
// 每题由若干文本片段与填空片段组成，屏幕显示答案时填入括号，打印时留空。
import { hashStr, mulberry32 } from './arith.js'

export const timeLevels = [
  { value: 'basic', label: '基础换算（天/时/分/秒）' },
  { value: 'advanced', label: '进阶换算（含复合单位）' },
]

export const timeLevelMeta = {
  basic: { short: '基础换算', hint: '天、时、分、秒相邻单位换算' },
  advanced: { short: '进阶换算', hint: '含复合单位，如 1时30分 = 90分、90分 = 1时30分' },
}

const text = (t) => ({ text: t })
const blank = (a) => ({ ans: String(a) })

function finish(segments) {
  const answerText = segments.map((s) => (s.text !== undefined ? s.text : s.ans)).join('')
  return { segments, answerText }
}

// 基础换算：天↔时、时↔分、分↔秒（共 2 × (12 + 20 + 20) = 104 题，100 题以内可不重复）
function buildBasicPool() {
  const pool = []
  // 天 → 时 / 时 → 天
  for (let n = 1; n <= 12; n += 1) {
    pool.push(finish([text(`${n}天 = `), blank(n * 24), text('时')]))
    pool.push(finish([text(`${n * 24}时 = `), blank(n), text('天')]))
  }
  // 时 → 分 / 分 → 时
  for (let n = 1; n <= 20; n += 1) {
    pool.push(finish([text(`${n}时 = `), blank(n * 60), text('分')]))
    pool.push(finish([text(`${n * 60}分 = `), blank(n), text('时')]))
  }
  // 分 → 秒 / 秒 → 分
  for (let n = 1; n <= 20; n += 1) {
    pool.push(finish([text(`${n}分 = `), blank(n * 60), text('秒')]))
    pool.push(finish([text(`${n * 60}秒 = `), blank(n), text('分')]))
  }
  return pool
}

// 进阶换算：
//   复合 → 单：1天6时 = ( )时、2时15分 = ( )分、3分20秒 = ( )秒
//   单 → 复合：30时 = ( )天( )时、75分 = ( )时( )分、80秒 = ( )分( )秒
function buildAdvancedPool() {
  const pool = []
  // 复合 → 单
  for (let d = 1; d <= 4; d += 1) {
    for (let h = 1; h <= 23; h += 1) {
      pool.push(finish([text(`${d}天${h}时 = `), blank(d * 24 + h), text('时')]))
    }
  }
  for (let h = 1; h <= 9; h += 1) {
    for (let m = 1; m <= 59; m += 1) {
      pool.push(finish([text(`${h}时${m}分 = `), blank(h * 60 + m), text('分')]))
    }
  }
  for (let m = 1; m <= 9; m += 1) {
    for (let s = 1; s <= 59; s += 1) {
      pool.push(finish([text(`${m}分${s}秒 = `), blank(m * 60 + s), text('秒')]))
    }
  }
  // 单 → 复合
  for (let d = 1; d <= 4; d += 1) {
    for (let h = 1; h <= 23; h += 1) {
      pool.push(
        finish([text(`${d * 24 + h}时 = `), blank(d), text('天'), blank(h), text('时')])
      )
    }
  }
  for (let h = 1; h <= 9; h += 1) {
    for (let m = 1; m <= 59; m += 1) {
      pool.push(
        finish([text(`${h * 60 + m}分 = `), blank(h), text('时'), blank(m), text('分')])
      )
    }
  }
  for (let m = 1; m <= 9; m += 1) {
    for (let s = 1; s <= 59; s += 1) {
      pool.push(
        finish([text(`${m * 60 + s}秒 = `), blank(m), text('分'), blank(s), text('秒')])
      )
    }
  }
  return pool
}

/**
 * 生成一套时间单位换算练习。
 * @returns {{ problems: Array<{no:number, segments:Array<{text?:string, ans?:string}>, answerText:string}>, uniqueCount:number }}
 */
export function generateTimeConvert({ level = 'basic', count = 20, seed = 1 } = {}) {
  const pool = level === 'advanced' ? buildAdvancedPool() : buildBasicPool()
  const list = pool.slice()
  const rand = mulberry32(hashStr(`time|${level}|${seed}`))
  // 按种子确定性洗牌
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = list[i]
    list[i] = list[j]
    list[j] = tmp
  }
  const problems = []
  for (let i = 0; i < count; i += 1) {
    const src = list[i % list.length]
    problems.push({
      no: i + 1,
      segments: src.segments,
      answerText: src.answerText,
    })
  }
  const uniqueCount = new Set(problems.map((p) => p.answerText)).size
  return { problems, uniqueCount }
}
