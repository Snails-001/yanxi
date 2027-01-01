// 认识钟表生成器：按刻度难度生成 12 时制钟面时刻（整时与半时 / 5 分钟间隔 / 任意）。
import { hashStr, mulberry32 } from './arith.js'

export const clockTicks = [
  { value: 'hour-half', label: '整时与半时' },
  { value: 'five', label: '5 分钟间隔' },
  { value: 'any', label: '任意' },
]

export const clockTickMinutes = {
  'hour-half': [0, 30],
  five: [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55],
  any: Array.from({ length: 60 }, (_, i) => i),
}

export function clockAnswer(hour, minute) {
  return minute === 0 ? `${hour}时` : `${hour}时${minute}分`
}

/**
 * 生成一套认识钟表练习。
 * @returns {{ problems: Array<{no:number, hour:number, minute:number, answerText:string}>, uniqueCount:number }}
 */
export function generateClock({ tick = 'five', count = 20, seed = 1 } = {}) {
  const minutes = clockTickMinutes[tick] || clockTickMinutes.five
  const list = []
  for (let hour = 1; hour <= 12; hour += 1) {
    for (const minute of minutes) list.push({ hour, minute })
  }
  const rand = mulberry32(hashStr(`clock|${tick}|${seed}`))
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
      hour: src.hour,
      minute: src.minute,
      answerText: clockAnswer(src.hour, src.minute),
    })
  }
  const uniqueCount = new Set(problems.map((p) => `${p.hour}:${p.minute}`)).size
  return { problems, uniqueCount }
}
