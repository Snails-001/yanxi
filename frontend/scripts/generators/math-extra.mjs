// 数学题库配额注入模板：挑战题、统计与概率、低年级图形与几何。
// 由 generate-question-bank.mjs 按「年级 × 题型」配额调用，与常规模板池分开生成。
// 所有 knowledge 使用规范化标签，且均命中 textbook-map.mjs 对应年级白名单。

import { choice, randInt, shuffle } from './utils.mjs'
import { fmtNum } from './math-common.mjs'

function qBlank(stem, answer, knowledge, difficulty, analysis) {
  return { type: '填空题', difficulty, knowledge, stem, answer, analysis }
}
function qCalc(stem, answer, knowledge, difficulty, analysis) {
  return { type: '计算题', difficulty, knowledge, stem, answer, analysis }
}
function qWord(stem, answer, knowledge, difficulty, analysis) {
  return { type: '应用题', difficulty, knowledge, stem, answer, analysis }
}
function qJudge(stem, answer, knowledge, difficulty, analysis) {
  return { type: '判断题', difficulty, knowledge, stem, answer, analysis }
}

// 组装四选一选项，返回 { options, answer }
function assemble(rand, right, wrongs) {
  const shuffled = shuffle([String(right), ...wrongs.map(String)], rand)
  const letters = ['A', 'B', 'C', 'D']
  const idx = shuffled.indexOf(String(right))
  return {
    options: shuffled.map((v, i) => `${letters[i]}. ${v}`),
    answer: letters[idx],
  }
}

// 数值选择题（delta 干扰）：干扰项 = 正确值 + delta
function qc(rand, stem, correct, deltas, knowledge, difficulty, analysis, min = -Infinity) {
  const right = fmtNum(correct)
  const ds = deltas.map((d) => fmtNum(Number(correct) + Number(d))).filter((v) => v !== right && Number(v) >= min)
  const seen = new Set([right])
  const pool = []
  for (const d of ds) if (!seen.has(d)) { seen.add(d); pool.push(d) }
  if (pool.length < 3) return null
  const c = assemble(rand, right, pool.slice(0, 3))
  return {
    type: '选择题', difficulty, knowledge, stem,
    options: c.options, answer: c.answer,
    analysis: `${analysis}所以答案是 ${right}，选 ${c.answer}。`,
  }
}

// 数值选择题（绝对干扰项）：干扰项直接给定数值；不足 3 个时用 delta 干扰兜底
function qcAbs(rand, stem, correct, wrongs, knowledge, difficulty, analysis, min = -Infinity) {
  const right = fmtNum(correct)
  const seen = new Set([right])
  const pool = []
  const push = (v) => {
    const s = fmtNum(v)
    if (!seen.has(s) && Number(s) >= min) { seen.add(s); pool.push(s) }
  }
  for (const w of wrongs) push(w)
  for (const d of [1, -1, 2, -2, 10, -10, 3, -3]) {
    if (pool.length >= 3) break
    push(Number(correct) + d)
  }
  if (pool.length < 3) return null
  const c = assemble(rand, right, pool.slice(0, 3))
  return {
    type: '选择题', difficulty, knowledge, stem,
    options: c.options, answer: c.answer,
    analysis: `${analysis}所以答案是 ${right}，选 ${c.answer}。`,
  }
}

// 文字选项选择题
function qText(rand, stem, ans, wrongs, knowledge, difficulty, analysis) {
  const c = choice(ans, wrongs.filter((x) => x !== ans), rand)
  if (!c) return null
  return {
    type: '选择题', difficulty, knowledge, stem,
    options: c.options, answer: c.answer,
    analysis: `${analysis}所以选 ${c.answer}。`,
  }
}

// ---------- 一年级 ----------
const g1Choice = [
  // 挑战：符号算式推理（delta 模式）
  (rand) => {
    const a = randInt(rand, 3, 9), b = randInt(rand, 2, 9)
    return qc(rand, `□ + ${a} = ${b + a}，□ 里应该填（　　）。`, b, [1, -1, 2, -2, a], '20 以内加减法', 3,
      `想：${a} 加几等于 ${b + a}，用减法 ${b + a} − ${a} = ${b}，所以 □ 里填 ${b}。`, 0)
  },
  // 挑战：排队推理（绝对干扰）
  (rand) => {
    const a = randInt(rand, 2, 6), b = randInt(rand, 2, 6)
    return qcAbs(rand, `排队时，小明前面有 ${a} 人，后面有 ${b} 人，这一队一共有（　　）人。`,
      a + b + 1, [a + b, a + b + 2, a + 1], '20 以内加减法', 3,
      `前面 ${a} 人加小明自己 1 人再加后面 ${b} 人：${a} + 1 + ${b} = ${a + b + 1}（人）。别忘了把小明自己算进去。`, 1)
  },
  // 挑战：人民币组合（delta 模式）
  (rand) => {
    const notes = [[5, 2, 1], [5, 5, 1], [10, 5, 2], [2, 2, 1], [5, 1, 1]]
    const [x, y, z] = notes[randInt(rand, 0, notes.length - 1)]
    return qc(rand, `1 张 ${x} 元、1 张 ${y} 元和 1 张 ${z} 元合起来是（　　）元。`, x + y + z,
      [1, -1, 2, -2], '人民币', 3,
      `把三张面值相加：${x} + ${y} + ${z} = ${x + y + z}（元）。`, 1)
  },
  // 挑战：找规律（绝对干扰）
  (rand) => {
    const start = randInt(rand, 1, 3), step = randInt(rand, 2, 3)
    const seq = [0, 1, 2, 3].map((i) => start + i * step)
    return qcAbs(rand, `找规律：${seq[0]}、${seq[1]}、${seq[2]}、${seq[3]}、（　　）。`, seq[3] + step,
      [seq[3] + 1, seq[3] + step - 1, seq[3] + step + 1], '100 以内数的认识', 3,
      `相邻两个数都相差 ${step}：${seq[3]} + ${step} = ${seq[3] + step}。`, 1)
  },
  // 图形：立体图形辨认（文字选项）
  (rand) => {
    const pairs = [
      ['数学课本的形状像（　　）。', '长方体', ['正方体', '圆柱', '球'], '课本是长长方方的，有 6 个平平的面，像长方体。'],
      ['易拉罐的形状像（　　）。', '圆柱', ['长方体', '正方体', '球'], '易拉罐上下两个面是同样大的圆，侧面弯弯的，像圆柱。'],
      ['足球的形状像（　　）。', '球', ['圆柱', '长方体', '正方体'], '足球圆圆的，可以向任何方向滚动，像球。'],
      ['魔方的形状像（　　）。', '正方体', ['圆柱', '球', '长方体'], '魔方方方正正，6 个面都是同样大的正方形，像正方体。'],
    ]
    const [stem, ans, wrongs, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qText(rand, stem, ans, wrongs, '立体图形', 2, why)
  },
  // 挑战：付钱找零（delta 模式）
  (rand) => {
    const p1 = randInt(rand, 3, 7), p2 = randInt(rand, 2, 4)
    return qc(rand, `一本练习本 ${p1} 元，一块橡皮 ${p2} 元，付 10 元应找回（　　）元。`, 10 - p1 - p2,
      [1, -1, 2, -2], '人民币', 3,
      `先算一共花掉 ${p1} + ${p2} = ${p1 + p2} 元，再算找零 10 − ${p1 + p2} = ${10 - p1 - p2} 元。`, 0)
  },
]
const g1Blank = [
  // 挑战：符号算式
  (rand) => {
    const a = randInt(rand, 4, 12), b = randInt(rand, 2, 8)
    return qBlank(`${a + b} − □ = ${a}，□ 里填（　　）。`, String(b), '20 以内加减法', 3,
      `想：${a + b} 减几等于 ${a}，用减法 ${a + b} − ${a} = ${b}，所以 □ 里填 ${b}。`)
  },
  // 图形：立体图形顶点计数
  (rand) => {
    return qBlank('一个正方体有 8 个顶点，两个这样的正方体一共有（　　）个顶点。', '16', '立体图形', 3,
      '一个正方体 8 个顶点，两个合起来：8 + 8 = 16（个）顶点。')
  },
  // 挑战：排队序数
  (rand) => {
    const a = randInt(rand, 2, 7), b = randInt(rand, 2, 8)
    return qBlank(`同学们排队，从前往后数，小红是第 ${a} 个；从后往前数，她是第 ${b} 个。这一队一共（　　）人。`,
      String(a + b - 1), '20 以内加减法', 3,
      `小红被数了两次，要减去 1：${a} + ${b} − 1 = ${a + b - 1}（人）。`)
  },
  // 图形：立体图形特征
  (rand) => {
    const facts = [
      ['圆柱的上下两个面都是（　　）形。', '圆', '圆柱上下两个面是完全相同的圆，侧面是曲面。'],
      ['正方体的 6 个面都是（　　）形。', '正方', '正方体的 6 个面是完全相同的正方形。'],
    ]
    const [stem, ans, why] = facts[randInt(rand, 0, facts.length - 1)]
    return qBlank(stem, ans, '立体图形', 2, `${why}所以填「${ans}」。`)
  },
  // 挑战：和差填空
  (rand) => {
    const a = randInt(rand, 5, 15), b = randInt(rand, 2, a - 1)
    return qBlank(`小明有 ${a} 颗糖，比小红多 ${b} 颗，小红有（　　）颗糖。`, String(a - b), '20 以内加减法', 3,
      `「比小红多 ${b} 颗」说明小红少一些：${a} − ${b} = ${a - b}（颗）。`)
  },
]
const g1Judge = [
  // 图形：特征判断
  (rand) => {
    const pairs = [
      ['圆柱躺倒放在桌上可以滚动。', '对', '圆柱侧面是曲面，躺倒放在桌上可以滚动，说法正确。'],
      ['长方体的 6 个面一定都是长方形。', '对', '长方体的 6 个面都是长方形（正方形也是特殊的长方形），说法正确。'],
      ['球向哪个方向都能滚动。', '对', '球圆圆的，没有平面挡着，向哪个方向都能滚动，说法正确。'],
      ['正方体和长方体的面数不一样多。', '错', '正方体和长方体都有 6 个面，面数一样多，说法不对。'],
    ]
    const [stem, ans, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qJudge(stem, ans, '立体图形', 3, why)
  },
  // 挑战：数与推理
  (rand) => {
    const pairs = [
      ['比 12 大 3 的数和比 16 小 1 的数一样大。', '对', '12 + 3 = 15，16 − 1 = 15，两个数一样大，说法正确。'],
      ['比 9 大 4 的数比 14 大。', '错', '9 + 4 = 13，13 比 14 小，所以说法不对。'],
      ['最大的一位数加 1 就是最小的两位数。', '对', '最大的一位数是 9，9 + 1 = 10，10 是最小的两位数，说法正确。'],
      ['两个数相加，交换位置后和会变小。', '错', '交换加数的位置和不变，比如 3 + 5 和 5 + 3 都等于 8，说法不对。'],
    ]
    const [stem, ans, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qJudge(stem, ans, '20 以内加减法', 3, why)
  },
]
const g1Calc = [
  // 挑战：三数连算
  (rand) => {
    const a = randInt(rand, 6, 15), b = randInt(rand, 2, 8), c = randInt(rand, 2, 6)
    if (a + b - c < 0) return null
    return qCalc(`${a} + ${b} − ${c} = ？`, String(a + b - c), '20 以内加减法', 3,
      `从左往右算：${a} + ${b} = ${a + b}，再减 ${c} 得 ${a + b - c}。`)
  },
  (rand) => {
    const a = randInt(rand, 12, 19), b = randInt(rand, 3, 9), c = randInt(rand, 2, 5)
    if (a - b - c < 0) return null
    return qCalc(`${a} − ${b} − ${c} = ？`, String(a - b - c), '20 以内退位减法', 3,
      `从左往右算：${a} − ${b} = ${a - b}，再减 ${c} 得 ${a - b - c}。`)
  },
]
const g1Word = [
  // 挑战：两步变化
  (rand) => {
    const n0 = randInt(rand, 8, 15), up = randInt(rand, 3, 7), down = randInt(rand, 2, 5)
    return qWord(`车上有 ${n0} 人，到站后上来 ${up} 人，下去 ${down} 人。现在车上有多少人？`,
      `${n0} + ${up} − ${down} = ${n0 + up - down}（人）　答：现在车上有 ${n0 + up - down} 人。`, '20 以内加减法', 3,
      `先加上车的 ${up} 人：${n0} + ${up} = ${n0 + up}；再减下车的 ${down} 人：${n0 + up} − ${down} = ${n0 + up - down}（人）。`)
  },
  // 图形：数积木应用
  (rand) => {
    const a = randInt(rand, 3, 6), b = randInt(rand, 2, 4)
    return qWord(`搭一个正方体模型用了 ${a} 块小积木，搭好后还多出 ${b} 块。一共有多少块小积木？`,
      `${a} + ${b} = ${a + b}（块）　答：一共有 ${a + b} 块。`, '立体图形', 3,
      `用去的 ${a} 块加上剩下的 ${b} 块：${a} + ${b} = ${a + b}（块）。`)
  },
  // 挑战：分一分（保证剩下的为偶数）
  (rand) => {
    const n = [12, 14, 16, 18][randInt(rand, 0, 3)], m = [2, 4][randInt(rand, 0, 1)]
    const days = (n - m) / 2
    return qWord(`妈妈买了 ${n} 个橘子，吃了 ${m} 个，剩下的每天吃 2 个，正好可以吃几天？`,
      `${n} − ${m} = ${n - m}（个），${n - m} ÷ 2 = ${days}（天）　答：正好可以吃 ${days} 天。`, '20 以内加减法', 3,
      `先算剩下多少个：${n} − ${m} = ${n - m}（个）；再按每天 2 个分一分，可以吃 ${days} 天。`)
  },
]

// ---------- 二年级 ----------
const g2Choice = [
  // 挑战：周期规律
  (rand) => {
    const period = ['红', '黄', '蓝']
    const pos = randInt(rand, 8, 20)
    const color = period[(pos - 1) % 3]
    const rest = pos % 3
    const why = rest === 0
      ? `彩灯 3 个一组循环，${pos} ÷ 3 = ${Math.floor(pos / 3)} 组正好分完，没有余数，第 ${pos} 个是这一组的最后一个，是「${color}」。`
      : `彩灯 3 个一组循环，${pos} ÷ 3 = ${Math.floor(pos / 3)} 组余 ${rest}，是这一组的第 ${rest} 个，是「${color}」。`
    return qText(rand, `彩灯按「红、黄、蓝」的顺序重复排列，第 1 个是红。第 ${pos} 个彩灯是（　　）色。`,
      color, period.filter((x) => x !== color), '图形的运动', 3, why)
  },
  // 挑战：乘法推理（delta 模式）
  (rand) => {
    const k = randInt(rand, 3, 9), lim = k * randInt(rand, 3, 9)
    const maxN = Math.floor((lim - 1) / k)
    return qc(rand, `□ × ${k} < ${lim}，□ 里最大能填（　　）。`, maxN, [1, -1, 2], '表内乘法', 3,
      `${k} × ${maxN} = ${k * maxN} < ${lim}，${k} × ${maxN + 1} = ${k * (maxN + 1)} 超过了 ${lim}，所以最大填 ${maxN}。`, 0)
  },
  // 图形：观察物体（文字选项）
  (rand) => {
    const pairs = [
      ['从正方体的一个面看过去，看到的形状是（　　）。', '正方形', ['长方形', '圆', '三角形'], '正方体每个面都是正方形，从一个方向看过去只能看到一个面。'],
      ['从圆柱的上面往下看，看到的形状是（　　）。', '圆', ['正方形', '长方形', '三角形'], '圆柱的上面是一个圆面，从上往下看看到圆。'],
    ]
    const [stem, ans, wrongs, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qText(rand, stem, ans, wrongs, '观察物体', 3, why)
  },
  // 挑战：时间推理（文字选项）
  (rand) => {
    const h = randInt(rand, 1, 11), m = [15, 30, 45][randInt(rand, 0, 2)]
    const nm = m + 15
    const over = nm >= 60
    const ans = over ? `${h + 1} 时 ${nm - 60} 分` : `${h} 时 ${nm} 分`
    const wrongs = over
      ? [`${h} 时 ${nm - 60} 分`, `${h} 时 ${nm} 分`, `${h + 1} 时 ${m} 分`]
      : [`${h + 1} 时 ${nm} 分`, `${h} 时 ${(nm + 15) % 60} 分`, `${h + 2} 时 ${nm} 分`]
    const why = over
      ? `${m} 分 + 15 分 = ${nm} 分，满 60 分进 1 时：${nm} 分 = 1 时 ${nm - 60} 分，所以是 ${h + 1} 时 ${nm - 60} 分。`
      : `${m} 分 + 15 分 = ${nm} 分，不满 60 分不用进位，还是 ${h} 时。`
    return qText(rand, `现在是 ${h} 时 ${m} 分，再过 15 分钟是（　　）。`, ans, wrongs, '认识时间', 3, why)
  },
]
const g2Blank = [
  // 挑战：余数推理
  (rand) => {
    const d = randInt(rand, 6, 9), q = randInt(rand, 3, 7)
    const r = d - 1
    return qBlank(`□ ÷ ${d} = ${q} …… □，当余数最大时，被除数是（　　）。`, String(q * d + r), '有余数的除法', 3,
      `余数要比除数小，最大是 ${r}；被除数 = 商 × 除数 + 余数 = ${q} × ${d} + ${r} = ${q * d + r}。`)
  },
  // 图形：轴对称
  (rand) => {
    const pairs = [
      ['长方形有（　　）条对称轴。', '2', '沿长方形两条对边中点的连线对折都能重合，共 2 条对称轴。'],
      ['正方形有（　　）条对称轴。', '4', '沿两条对角线和两条对边中点连线对折都能重合，共 4 条对称轴。'],
    ]
    const [stem, ans, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qBlank(stem, ans, '图形的运动', 3, `${why}所以填 ${ans}。`)
  },
  // 挑战：乘加两步
  (rand) => {
    const a = randInt(rand, 3, 9), b = randInt(rand, 2, 6), c = randInt(rand, 10, 40)
    return qBlank(`${a} × ${b} + ${c} = （　　）。`, String(a * b + c), '混合运算', 3,
      `先算乘法：${a} × ${b} = ${a * b}，再加 ${c} 得 ${a * b + c}。`)
  },
]
const g2Judge = [
  // 图形：对称判断
  (rand) => {
    const pairs = [
      ['圆是轴对称图形。', '对', '沿圆的任意一条直径对折，两边都能完全重合，圆是轴对称图形，说法正确。'],
      ['三角形都是轴对称图形。', '错', '只有等腰、等边三角形对折后能重合，一般的三角形不是轴对称图形，说法不对。'],
    ]
    const [stem, ans, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qJudge(stem, ans, '图形的运动', 3, why)
  },
  // 挑战：乘除概念
  (rand) => {
    const pairs = [
      ['两个乘数不相同，积也可能相同，比如 2 × 6 和 3 × 4。', '对', '2 × 6 = 12，3 × 4 = 12，积相同，说法正确。'],
      ['所有的乘法口诀都能写出两道除法算式。', '错', '像「三三得九」这种两个乘数相同的口诀，只能写出 9 ÷ 3 = 3 一道除法算式，说法不对。'],
    ]
    const [stem, ans, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qJudge(stem, ans, '表内除法', 3, why)
  },
]
const g2Calc = [
  // 挑战：带小括号
  (rand) => {
    const a = randInt(rand, 10, 40), b = randInt(rand, 2, 9), c = randInt(rand, 2, 8)
    return qCalc(`(${a} − ${b}) × ${c} = ？`, String((a - b) * c), '混合运算', 3,
      `先算小括号里：${a} − ${b} = ${a - b}，再乘 ${c} 得 ${a - b} × ${c} = ${(a - b) * c}。`)
  },
  (rand) => {
    const a = randInt(rand, 10, 50), b = randInt(rand, 2, 9)
    const add = a - b * b <= 0
    return qCalc(`${a} ${add ? '+' : '−'} ${b} × ${b} = ？`, String(add ? a + b * b : a - b * b), '混合运算', 3,
      `先算乘法：${b} × ${b} = ${b * b}，再${add ? '加' : '减'}得 ${add ? a + b * b : a - b * b}。`)
  },
]
const g2Word = [
  // 挑战：租船进一法
  (rand) => {
    const n = randInt(rand, 22, 40), cap = randInt(rand, 4, 6)
    const boats = Math.ceil(n / cap)
    return qWord(`有 ${n} 名同学去划船，每条船最多坐 ${cap} 人，至少要租几条船？`,
      `${n} ÷ ${cap} = ${Math.floor(n / cap)}（条）……${n % cap}（人），答：至少要租 ${boats} 条船。`, '有余数的除法', 3,
      `${n} ÷ ${cap} 商 ${Math.floor(n / cap)} 余 ${n % cap}，余下的 ${n % cap} 人也需要一条船，用「进一法」：${Math.floor(n / cap)} + 1 = ${boats}（条）。`)
  },
  // 图形：观察物体应用
  (rand) => {
    const n = randInt(rand, 2, 4) * 2
    return qWord(`一个正方体有 6 个面，${n} 个正方体一共有多少个面？`,
      `${n} × 6 = ${n * 6}（个）　答：一共有 ${n * 6} 个面。`, '观察物体', 3,
      `每个正方体 6 个面，${n} 个就是 ${n} × 6 = ${n * 6}（个）面。`)
  },
  // 挑战：植树问题（两端都栽）
  (rand) => {
    const len = [6, 8, 10, 12][randInt(rand, 0, 3)], gap = [1, 2][randInt(rand, 0, 1)]
    const segs = len / gap, trees = segs + 1
    return qWord(`在一条 ${len} 米长的小路一边植树，每 ${gap} 米栽一棵（两端都栽），一共要栽几棵？`,
      `${len} ÷ ${gap} = ${segs}（段），${segs} + 1 = ${trees}（棵）　答：一共要栽 ${trees} 棵。`, '混合运算', 3,
      `${len} 米每 ${gap} 米一段共 ${segs} 段，两端都栽时棵数比段数多 1：${segs} + 1 = ${trees}（棵）。`)
  },
]

// ---------- 三年级 ----------
const g3Choice = [
  // 挑战：周长面积区分（绝对干扰）
  (rand) => {
    const a = randInt(rand, 4, 9)
    return qcAbs(rand, `一个边长为 ${a} 米的正方形花坛，它的周长是（　　）米。`, a * 4,
      [a * a, a * 2, a * 4 + a], '正方形周长', 3,
      `正方形周长 = 边长 × 4 = ${a} × 4 = ${a * 4}（米）；${a * a} 是它的面积，别混淆。`, 0)
  },
  // 统计：数据收集（绝对干扰）
  (rand) => {
    const w = [['正'], ['正', '正'], ['正', '正一']][randInt(rand, 0, 2)]
    const n = w.length === 3 ? 11 : w.length * 5
    const desc = w.length === 3 ? '两个「正」字又一个一笔' : w.length === 2 ? '两个「正」字' : '一个「正」字'
    const why = w.length === 3
      ? '一个「正」字 5 画代表 5 辆，两个「正」字是 10，再加一笔是 1，共 11 辆。'
      : `一个「正」字 5 画代表 5 辆，${desc}共 ${n} 画，是 ${n} 辆。`
    return qcAbs(rand, `用「正」字记录路过路口的汽车数量，记了${desc}，一共记录了（　　）辆。`,
      n, [n + 5, n - 1, n + 1], '数据的收集', 3, why, 1)
  },
  // 挑战：年月日推理（绝对干扰）
  (rand) => {
    const m = randInt(rand, 1, 12)
    const days = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
    return qcAbs(rand, `${m} 月的最后一天是这个月的第（　　）天。`, days,
      [days + 1, days - 1, 30], '年月日', 3,
      `${m} 月有 ${days} 天，最后一天就是这个月的第 ${days} 天。`, 28)
  },
]
const g3Blank = [
  // 挑战：平均分段
  (rand) => {
    const len = [10, 15, 20, 25, 30, 35, 40, 45][randInt(rand, 0, 7)], gap = 5
    return qBlank(`一条 ${len} 米的路，每 ${gap} 米分一段，一共分成（　　）段。`, String(len / gap), '长方形周长', 3,
      `${len} ÷ ${gap} = ${len / gap}（段），这是平均分的问题。`)
  },
  // 统计：统计表
  (rand) => {
    const a = randInt(rand, 3, 9), b = randInt(rand, 3, 9), c = randInt(rand, 3, 9)
    return qBlank(`小组记录一周读书本数：小明 ${a} 本、小红 ${b} 本、小刚 ${c} 本，三人一共读了（　　）本。`,
      String(a + b + c), '数据的收集', 3,
      `把三人的本数相加：${a} + ${b} + ${c} = ${a + b + c}（本）。`)
  },
  // 挑战：周期推理（答案随余数确定）
  (rand) => {
    const pos = randInt(rand, 5, 20)
    const shapes = ['△', '○', '□', '□']
    const ans = shapes[(pos - 1) % 4]
    const rest = (pos - 1) % 4 + 1
    return qBlank(`按「△○□□」的顺序重复排列，第 ${pos} 个图形是（　　）。`, ans, '找规律', 3,
      `4 个图形一组循环，${pos} ÷ 4 = ${Math.floor((pos - 1) / 4)} 余 ${rest}，是一组中的第 ${rest} 个，所以是「${ans}」。`)
  },
]
const g3Judge = [
  // 挑战：概念推理
  (rand) => {
    const pairs = [
      ['边长 4 米的正方形，周长和面积相等。', '错', '周长是 16 米，面积是 16 平方米，单位不同不能比较大小，说法不对。'],
      ['1 千克棉花比 1 千克铁轻。', '错', '都是 1 千克，质量一样重，说法不对。'],
      ['每年的下半年都有 184 天。', '对', '下半年 7–12 月共 31 + 31 + 30 + 31 + 30 + 31 = 184 天，说法正确。'],
    ]
    const [stem, ans, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qJudge(stem, ans, '年月日', 3, why)
  },
]
const g3Calc = [
  // 挑战：凑百巧算
  (rand) => {
    const a = randInt(rand, 23, 97), c = randInt(rand, 11, 88)
    return qCalc(`${a} + ${100 - a} + ${c} = ？`, String(100 + c), '混合运算', 3,
      `${a} + ${100 - a} = 100 先凑成整百数（加法结合律），再加 ${c} 得 ${100 + c}。`)
  },
  (rand) => {
    const a = randInt(rand, 15, 45), b = randInt(rand, 15, 45)
    return qCalc(`${a} + ${b} − ${Math.min(a, b)} = ？`, String(Math.max(a, b)), '混合运算', 3,
      `从左往右算：${a} + ${b} = ${a + b}，再减 ${Math.min(a, b)} 得 ${Math.max(a, b)}。`)
  },
]
const g3Word = [
  // 统计：统计表应用
  (rand) => {
    const a = randInt(rand, 6, 15), b = randInt(rand, 6, 15), c = randInt(rand, 6, 15)
    return qWord(`三(1)班记录了一周借书情况：故事书 ${a} 本、科普书 ${b} 本、漫画书 ${c} 本。这个班一周一共借书多少本？`,
      `${a} + ${b} + ${c} = ${a + b + c}（本）　答：一周一共借书 ${a + b + c} 本。`, '数据的收集', 3,
      `把三类书的本数相加：${a} + ${b} + ${c} = ${a + b + c}（本）。`)
  },
  // 挑战：和差问题
  (rand) => {
    const a = randInt(rand, 12, 30), b = randInt(rand, 6, a - 4)
    const diff = a - b
    return qWord(`小明和小红一共有 ${a + b} 支铅笔，小明比小红多 ${diff} 支，两人各有多少支铅笔？`,
      `小红：(${a + b} − ${diff}) ÷ 2 = ${b}（支），小明：${b} + ${diff} = ${a}（支）　答：小明 ${a} 支，小红 ${b} 支。`, '混合运算', 3,
      `多减少加：${a + b} − ${diff} = ${a + b - diff} 是小红支数的 2 倍，除以 2 得小红 ${b} 支，小明 ${b} + ${diff} = ${a} 支。`)
  },
  // 挑战：倍数两步
  (rand) => {
    const n = randInt(rand, 3, 8), m = randInt(rand, 4, 9)
    return qWord(`果园里有 ${n} 行苹果树，每行 ${m} 棵，还有 5 棵梨树。苹果树比梨树多多少棵？`,
      `${n} × ${m} = ${n * m}（棵），${n * m} − 5 = ${n * m - 5}（棵）　答：苹果树比梨树多 ${n * m - 5} 棵。`, '多位数乘一位数', 3,
      `先算苹果树：${n} × ${m} = ${n * m}（棵）；再和梨树比：${n * m} − 5 = ${n * m - 5}（棵）。`)
  },
]

// ---------- 四年级 ----------
const g4Choice = [
  // 统计：平均数（绝对干扰）
  (rand) => {
    const arr = [randInt(rand, 80, 98), randInt(rand, 80, 98), randInt(rand, 80, 98), randInt(rand, 80, 98)]
    const sum = arr.reduce((s, x) => s + x, 0)
    if (sum % 4 !== 0) return null
    return qcAbs(rand, `小组 4 名同学的身高分别是 ${arr.join('、')} 厘米，平均身高是（　　）厘米。`, sum / 4,
      [sum, sum / 4 + 2, sum / 4 - 2], '平均数', 3,
      `先求总数：${arr.join(' + ')} = ${sum}（厘米），再除以人数：${sum} ÷ 4 = ${sum / 4}（厘米）。`, 70)
  },
  // 统计：条形图（绝对干扰）
  (rand) => {
    const per = randInt(rand, 2, 5), cells = randInt(rand, 3, 6)
    return qcAbs(rand, `条形统计图的纵轴上，1 格代表 ${per} 人，喜欢足球的人数画了 ${cells} 格，喜欢足球的有（　　）人。`,
      per * cells, [per + cells, per * cells + per, cells], '条形统计图', 3,
      `1 格代表 ${per} 人，${cells} 格就是 ${per} × ${cells} = ${per * cells}（人）。`, 1)
  },
  // 挑战：乘法分配律拆因数（delta 模式）
  (rand) => {
    const k = randInt(rand, 3, 9)
    return qc(rand, `用简便方法计算 25 × ${4 * k}，结果是（　　）。`, 100 * k, [100, 25 * 4 * k + 25, 25 * k], '乘法运算定律', 3,
      `把 ${4 * k} 拆成 4 × ${k}：25 × 4 = 100，再乘 ${k} 得 ${100 * k}。`, 0)
  },
  // 统计：平均数应用（delta 模式）
  (rand) => {
    const n = randInt(rand, 3, 5), avg = randInt(rand, 12, 40)
    return qc(rand, `${n} 个同学一共折了 ${n * avg} 只纸鹤，平均每人折（　　）只。`, avg, [1, -1, 2, -2], '平均数', 3,
      `总数 ÷ 人数 = 平均数：${n * avg} ÷ ${n} = ${avg}（只）。`, 1)
  },
]
const g4Blank = [
  // 统计：平均数反推
  (rand) => {
    const avg = randInt(rand, 12, 40), n = randInt(rand, 3, 5)
    return qBlank(`${n} 次测验的平均分是 ${avg} 分，${n} 次测验的总分是（　　）分。`, String(avg * n), '平均数', 3,
      `平均分 × 次数 = 总分：${avg} × ${n} = ${avg * n}（分）。`)
  },
  // 挑战：等差求和（偶数项首尾配对）
  (rand) => {
    const start = randInt(rand, 1, 5), n = [6, 8][randInt(rand, 0, 1)], step = 2
    const last = start + (n - 1) * step
    const sum = (start + last) * n / 2
    return qBlank(`${Array.from({ length: n }, (_, i) => start + i * step).join(' + ')} = （　　）。`,
      String(sum), '加法运算定律', 3,
      `首尾配对：首 ${start} + 末 ${last} = ${start + last}，${n} 个数共 ${n / 2} 组：${start + last} × ${n / 2} = ${sum}。`)
  },
  // 统计：条形图反推
  (rand) => {
    const per = randInt(rand, 2, 4), total = randInt(rand, 3, 8) * per
    return qBlank(`条形统计图中 1 格代表 ${per} 人，共有 ${total} 人应画（　　）格。`, String(total / per), '条形统计图', 3,
      `${total} ÷ ${per} = ${total / per}（格）。`)
  },
]
const g4Judge = [
  // 统计：平均数概念
  (rand) => {
    const pairs = [
      ['平均水深 120 厘米的河，处处都是 120 厘米深。', '错', '平均数反映整体水平，有的地方比 120 厘米深，有的地方浅，说法不对。'],
      ['小组平均体重 35 千克，说明每个人都是 35 千克。', '错', '平均体重是总数除以人数得到的，不代表每个人都正好 35 千克，说法不对。'],
      ['一组数据的平均数在最大值和最小值之间。', '对', '平均数是通过移多补少得到的，一定比最大的小、比最小的大，说法正确。'],
    ]
    const [stem, ans, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qJudge(stem, ans, '平均数', 3, why)
  },
]
const g4Calc = [
  // 挑战：凑百巧算
  (rand) => {
    const a = randInt(rand, 25, 98), c = randInt(rand, 11, 88)
    return qCalc(`${a} + ${100 - a} + ${c} = ？`, String(100 + c), '加法运算定律', 3,
      `${a} + ${100 - a} = 100 先凑整（加法结合律），再加 ${c} 得 ${100 + c}。`)
  },
  (rand) => {
    const a = randInt(rand, 12, 45), b = randInt(rand, 2, 9)
    return qCalc(`${a} × ${b} + ${a} = ？`, String(a * (b + 1)), '乘法运算定律', 3,
      `逆用乘法分配律：${a} × ${b} + ${a} × 1 = ${a} × (${b} + 1) = ${a * (b + 1)}。`)
  },
]
const g4Word = [
  // 挑战：鸡兔同笼
  (rand) => {
    const heads = randInt(rand, 6, 12), rabbits = randInt(rand, 2, heads - 2), chickens = heads - rabbits
    const legs = chickens * 2 + rabbits * 4
    return qWord(`笼子里鸡和兔共 ${heads} 个头、${legs} 条腿，鸡和兔各有几只？`,
      `兔：(${legs} − ${heads} × 2) ÷ 2 = ${rabbits}（只），鸡：${heads} − ${rabbits} = ${chickens}（只）　答：鸡 ${chickens} 只，兔 ${rabbits} 只。`, '混合运算', 3,
      `假设全是鸡：${heads} × 2 = ${heads * 2} 条腿，比实际少 ${legs - heads * 2} 条；每只兔比鸡多 2 条腿，兔有 (${legs} − ${heads * 2}) ÷ 2 = ${rabbits}（只），鸡 ${heads} − ${rabbits} = ${chickens}（只）。`)
  },
  // 统计：平均数应用
  (rand) => {
    const a = randInt(rand, 30, 50), b = randInt(rand, 30, 50), c = randInt(rand, 30, 50)
    const sum = a + b + c
    if (sum % 3 !== 0) return null
    return qWord(`气象小组测得三天最高气温分别是 ${a} 度、${b} 度、${c} 度，这三天的平均最高气温是多少度？`,
      `(${a} + ${b} + ${c}) ÷ 3 = ${sum / 3}（度）　答：平均最高气温是 ${sum / 3} 度。`, '平均数', 3,
      `先求总度数：${a} + ${b} + ${c} = ${sum}（度），再除以天数：${sum} ÷ 3 = ${sum / 3}（度）。`)
  },
  // 统计：条形图应用（保证两格数不同）
  (rand) => {
    const per = randInt(rand, 2, 5), c1 = randInt(rand, 2, 5), delta = randInt(rand, 1, 8 - c1)
    const c2 = c1 + delta
    return qWord(`条形统计图中 1 格代表 ${per} 人，喜欢唱歌的画了 ${c1} 格，喜欢跳舞的画了 ${c2} 格，喜欢跳舞的比喜欢唱歌的多多少人？`,
      `(${c2} − ${c1}) × ${per} = ${delta * per}（人）　答：多 ${delta * per} 人。`, '条形统计图', 3,
      `格数差 ${c2} − ${c1} = ${delta} 格，每格 ${per} 人，所以多 ${delta} × ${per} = ${delta * per}（人）。`)
  },
]

// ---------- 五年级 ----------
const g5Choice = [
  // 统计：可能性（文字选项）
  (rand) => {
    const red = randInt(rand, 3, 8), white = randInt(rand, 1, red - 1)
    return qText(rand, `袋子里有 ${red} 个红球和 ${white} 个白球，任意摸一个，摸出（　　）的可能性大。`,
      '红球', ['白球', '一样大', '无法确定'], '可能性', 3,
      `红球 ${red} 个比白球 ${white} 个多，数量多的摸到的可能性大。`)
  },
  // 统计：统计图选择（文字选项）
  (rand) => {
    const pairs = [
      ['折线统计图最能反映（　　）。', '数量的增减变化', ['各部分与总量的关系', '数量的多少排名', '数据的收集方法'], '折线统计图的点表示数量，线表示增减变化趋势，最能反映变化情况。'],
      ['要清楚地表示各部分数量与总数的关系，用（　　）最合适。', '扇形统计图', ['折线统计图', '条形统计图', '统计表'], '扇形统计图能直观表示部分占总体的百分比。'],
    ]
    const [stem, ans, wrongs, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qText(rand, stem, ans, wrongs, '折线统计图', 3, why)
  },
  // 挑战：因数倍数推理（绝对干扰）
  (rand) => {
    const pairs = [[12, 18, 6, 36], [15, 25, 5, 75], [8, 12, 4, 24], [9, 15, 3, 45]]
    const [a, b, g, lcm] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qcAbs(rand, `${a} 和 ${b} 的最大公因数与最小公倍数的乘积是（　　）。`, g * lcm,
      [a * b + g, g + lcm, lcm], '最大公因数', 3,
      `最大公因数是 ${g}，最小公倍数是 ${lcm}，乘积 ${g} × ${lcm} = ${g * lcm}；它恰好等于 ${a} × ${b}。`, 0)
  },
  // 挑战：方程推理（绝对干扰）
  (rand) => {
    const x = randInt(rand, 3, 15), a = randInt(rand, 2, 9), b = randInt(rand, 5, 30)
    return qcAbs(rand, `方程 ${a}x + ${b} = ${a * x + b} 的解是（　　）。`, x,
      [x + 1, x - 1, x + 2], '简易方程', 3,
      `两边同减 ${b}：${a}x = ${a * x}；两边同除以 ${a}：x = ${x}。`, 0)
  },
]
const g5Blank = [
  // 挑战：奇偶推理
  (rand) => {
    const n = randInt(rand, 10, 40)
    const ans = n % 2 === 0 ? '偶数' : '奇数'
    return qBlank(`${n} + 1 的和是（　　）。（填「奇数」或「偶数」）`, ans, '因数与倍数', 3,
      `${n} 是${n % 2 === 0 ? '偶' : '奇'}数，加 1 后奇偶互换，所以是${ans}。`)
  },
  // 统计：可能性填空
  (rand) => {
    const n = randInt(rand, 4, 9)
    return qBlank(`袋子里有 ${n} 个红球和 1 个白球，任意摸一个，摸到（　　）球的可能性大。（填「红」或「白」）`,
      '红', '可能性', 3, `红球 ${n} 个比白球 1 个多得多，数量多的摸到的可能性大。`)
  },
  // 挑战：等积变形
  (rand) => {
    const a = randInt(rand, 4, 12), h = randInt(rand, 3, 9)
    return qBlank(`一个平行四边形框架拉成长方形后，底 ${a} cm 不变、高变为 ${h} cm，面积是（　　）平方厘米。`,
      String(a * h), '平行四边形面积', 3, `拉成长方形后面积 = 底 × 高 = ${a} × ${h} = ${a * h}（平方厘米）。`)
  },
]
const g5Judge = [
  // 统计：可能性概念
  (rand) => {
    const pairs = [
      ['抛一枚硬币，正面朝上和反面朝上的可能性一样大。', '对', '硬币只有正反两面，两面出现的机会均等，说法正确。'],
      ['盒子里全是红球，摸出一个可能是白球。', '错', '盒子里没有白球，摸出白球是不可能事件，说法不对。'],
      ['太阳明天一定从东方升起是确定事件。', '对', '这是必然发生的确定事件，说法正确。'],
    ]
    const [stem, ans, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qJudge(stem, ans, '可能性', 3, why)
  },
]
const g5Calc = [
  // 挑战：复杂方程
  (rand) => {
    const x = randInt(rand, 2, 12), a = randInt(rand, 2, 6), b = randInt(rand, 1, 8)
    return qCalc(`${a}(x + ${b}) = ${a * (x + b)}，求 x = ？`, String(x), '简易方程', 3,
      `两边同除以 ${a}：x + ${b} = ${x + b}；两边同减 ${b}：x = ${x}。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9), x = randInt(rand, 2, 12), b = randInt(rand, 2, 9)
    return qCalc(`${a}x − ${b} = ${a * x - b}，求 x = ？`, String(x), '简易方程', 3,
      `两边同加 ${b}：${a}x = ${a * x}；两边同除以 ${a}：x = ${x}。`)
  },
]
const g5Word = [
  // 统计：可能性应用（保证蓝、黄球数量不同）
  (rand) => {
    const red = randInt(rand, 4, 8), blue = randInt(rand, 1, 3)
    let yellow = randInt(rand, 1, 3)
    if (yellow === blue) yellow = (blue % 3) + 1
    const least = blue < yellow ? '蓝' : '黄'
    return qWord(`盒子里有 ${red} 个红球、${blue} 个蓝球、${yellow} 个黄球，任意摸一个，摸出哪种颜色球的可能性最大？摸出哪种的可能性最小？`,
      `答：摸出红球的可能性最大，摸出${least}球的可能性最小。`, '可能性', 3,
      `红球 ${red} 个最多，可能性最大；${least === '蓝' ? `蓝球 ${blue} 个最少` : `黄球 ${yellow} 个最少`}，可能性最小。`)
  },
  // 挑战：长方体切割（切一刀新增 2 个截面，增加表面积 = 2a²）
  (rand) => {
    const a = randInt(rand, 3, 6)
    return qWord(`把一个棱长 ${a} 分米的正方体切成两个相同的长方体，表面积增加了多少平方分米？`,
      `${a} × ${a} × 2 = ${a * a * 2}（平方分米）　答：表面积增加了 ${a * a * 2} 平方分米。`, '正方体', 3,
      `切一刀新增两个截面，每个截面是边长 ${a} 分米的正方形：${a} × ${a} = ${a * a}（平方分米），两个截面共增加 ${a} × ${a} × 2 = ${a * a * 2}（平方分米）。`)
  },
  // 统计：折线图应用
  (rand) => {
    const d1 = randInt(rand, 15, 25), d2 = d1 + randInt(rand, 2, 8)
    return qWord(`折线统计图记录小明一周跳绳成绩：周一 ${d1} 个，周五 ${d2} 个，从周一到周五成绩是上升还是下降？变化了多少个？`,
      `答：成绩上升，上升了 ${d2 - d1} 个。`, '折线统计图', 3,
      `${d2} > ${d1}，折线向上走说明成绩上升：${d2} − ${d1} = ${d2 - d1}（个）。`)
  },
]

// ---------- 六年级 ----------
const g6Choice = [
  // 统计：扇形图（绝对干扰）——重复注入提高统计题占比
  (rand) => {
    const total = [200, 400, 500, 600][randInt(rand, 0, 3)]
    const pct = [10, 20, 25, 50][randInt(rand, 0, 3)]
    return qcAbs(rand, `扇形统计图表示全班 ${total} 人参加兴趣小组的情况，参加体育组的人数占总数的 ${pct}%，体育组有（　　）人。`,
      total * pct / 100, [total * pct / 100 + 10, total / 2, total * pct / 100 - 5], '扇形统计图', 3,
      `求一个数的百分之几用乘法：${total} × ${pct}% = ${total} × ${pct / 100} = ${total * pct / 100}（人）。`, 1)
  },
  (rand) => {
    const total = [200, 400, 500, 600][randInt(rand, 0, 3)]
    const pct = [10, 20, 25, 50][randInt(rand, 0, 3)]
    return qcAbs(rand, `扇形统计图表示全班 ${total} 人参加兴趣小组的情况，参加体育组的人数占总数的 ${pct}%，体育组有（　　）人。`,
      total * pct / 100, [total * pct / 100 + 10, total / 2, total * pct / 100 - 5], '扇形统计图', 3,
      `求一个数的百分之几用乘法：${total} × ${pct}% = ${total} × ${pct / 100} = ${total * pct / 100}（人）。`, 1)
  },
  // 挑战：比与比例推理（绝对干扰）
  (rand) => {
    const a = randInt(rand, 2, 6), b = randInt(rand, 2, 8)
    const sum = randInt(rand, 3, 9) * (a + b)
    return qcAbs(rand, `甲、乙两数的比是 ${a} : ${b}，两数之和是 ${sum}，甲数是（　　）。`,
      sum * a / (a + b), [sum * b / (a + b), sum / 2, sum * a / (a + b) + a], '比与比例', 3,
      `总份数 ${a} + ${b} = ${a + b} 份，甲占 ${a} 份：${sum} ÷ ${a + b} × ${a} = ${sum * a / (a + b)}。`, 0)
  },
  // 挑战：圆组合（绝对干扰）
  (rand) => {
    const r = randInt(rand, 2, 6), d = r * 2
    return qcAbs(rand, `一个圆的半径是 ${r} cm，它的直径与周长的和是（　　）cm。（π 取 3.14）`,
      Number((d + 3.14 * d).toFixed(2)), [Number((3.14 * d).toFixed(2)), d * 2, Number((3.14 * r + d).toFixed(2))], '圆的周长与面积', 3,
      `直径 = ${d} cm，周长 = 3.14 × ${d} = ${fmtNum(3.14 * d)} cm，相加得 ${fmtNum(d + 3.14 * d)} cm。`, 0)
  },
]
const g6Blank = [
  // 统计：扇形图反推——重复注入提高统计题占比
  (rand) => {
    const total = [80, 100, 120, 200][randInt(rand, 0, 3)]
    const pct = [25, 50, 75][randInt(rand, 0, 2)]
    return qBlank(`扇形统计图中某部分占 ${pct}%，总量是 ${total}，这部分是（　　）。`, String(total * pct / 100), '扇形统计图', 3,
      `${total} × ${pct}% = ${total} × ${pct / 100} = ${total * pct / 100}。`)
  },
  (rand) => {
    const total = [80, 100, 120, 200][randInt(rand, 0, 3)]
    const pct = [25, 50, 75][randInt(rand, 0, 2)]
    return qBlank(`扇形统计图中某部分占 ${pct}%，总量是 ${total}，这部分是（　　）。`, String(total * pct / 100), '扇形统计图', 3,
      `${total} × ${pct}% = ${total} × ${pct / 100} = ${total * pct / 100}。`)
  },
  // 挑战：圆柱圆锥关系
  (rand) => {
    return qBlank('一个圆柱和一个圆锥等底等高，圆柱体积是圆锥的（　　）倍。', '3', '圆锥的体积', 3,
      '等底等高时，圆锥体积是圆柱的三分之一，所以圆柱体积是圆锥的 3 倍。')
  },
  // 挑战：负数推理
  (rand) => {
    const a = randInt(rand, 3, 9), b = randInt(rand, 2, 5)
    return qBlank(`比 −${a} 大 ${b} 的数是（　　）。`, String(b - a), '负数', 3,
      `在数轴上，比 −${a} 大 ${b} 就是从 −${a} 向右移动 ${b} 个单位：−${a} + ${b} = ${b - a}。`)
  },
]
const g6Judge = [
  // 统计：扇形图概念判断
  (rand) => {
    const pairs = [
      ['扇形统计图中所有扇形的百分比之和是 100%。', '对', '所有部分合起来就是总量 1，即 100%，说法正确。'],
      ['扇形统计图能直接看出每个量的具体数值。', '错', '扇形统计图只表示各部分与总量的关系，不知道总量就算不出具体数值，说法不对。'],
    ]
    const [stem, ans, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qJudge(stem, ans, '扇形统计图', 3, why)
  },
  (rand) => {
    return qJudge('比的前项和后项同时乘一个相同的数（0 除外），比值不变。', '对', '比与比例', 3,
      '这是比的基本性质，与商不变性质一致，说法正确。')
  },
]
const g6Calc = [
  // 挑战：分数乘整数（先约分再乘）
  (rand) => {
    const b = [2, 3, 4, 6, 8][randInt(rand, 0, 4)], a = randInt(rand, 1, b - 1), m = randInt(rand, 2, 6)
    return qCalc(`${a}/${b} × ${b * m} = ？`, String(a * m), '分数乘法', 3,
      `先约分：${b * m} ÷ ${b} = ${m}；再乘分子：${a} × ${m} = ${a * m}。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9)
    return qCalc(`${a} × 3.14 × 2 = ？（结果保留两位小数）`, fmtNum(a * 3.14 * 2), '圆的周长与面积', 3,
      `先算 ${a} × 3.14 = ${fmtNum(a * 3.14)}，再乘 2 得 ${fmtNum(a * 3.14 * 2)}。`)
  },
]
const g6Word = [
  // 统计：扇形应用——扩参数空间，重复注入提高统计题占比
  (rand) => {
    const total = [300, 400, 500, 600, 800][randInt(rand, 0, 4)]
    const [p1, p2] = [[40, 25], [50, 30], [60, 20]][randInt(rand, 0, 2)]
    return qWord(`六年级 ${total} 人参加课后服务，其中体育类占 ${p1}%、艺术类占 ${p2}%，参加体育类的比艺术类的多多少人？`,
      `${total} × (${p1}% − ${p2}%) = ${total} × ${p1 - p2}% = ${total * (p1 - p2) / 100}（人）　答：多 ${total * (p1 - p2) / 100} 人。`, '扇形统计图', 3,
      `先求百分比差：${p1}% − ${p2}% = ${p1 - p2}%；再用总量乘百分比差：${total} × ${p1 - p2}% = ${total * (p1 - p2) / 100}（人）。`)
  },
  (rand) => {
    const total = [300, 400, 500, 600, 800][randInt(rand, 0, 4)]
    const [p1, p2] = [[40, 25], [50, 30], [60, 20]][randInt(rand, 0, 2)]
    return qWord(`六年级 ${total} 人参加课后服务，其中体育类占 ${p1}%、艺术类占 ${p2}%，参加体育类的比艺术类的多多少人？`,
      `${total} × (${p1}% − ${p2}%) = ${total} × ${p1 - p2}% = ${total * (p1 - p2) / 100}（人）　答：多 ${total * (p1 - p2) / 100} 人。`, '扇形统计图', 3,
      `先求百分比差：${p1}% − ${p2}% = ${p1 - p2}%；再用总量乘百分比差：${total} × ${p1 - p2}% = ${total * (p1 - p2) / 100}（人）。`)
  },
  // 挑战：按比分配综合
  (rand) => {
    const a = randInt(rand, 2, 5), b = randInt(rand, 2, 4)
    const unitN = randInt(rand, 3, 8)
    const total = unitN * (a + b)
    return qWord(`把 ${total} 个篮球按 ${a} : ${b} 分给甲、乙两个班，甲班分到多少个？`,
      `${total} ÷ (${a} + ${b}) = ${unitN}（个），${unitN} × ${a} = ${unitN * a}（个）　答：甲班分到 ${unitN * a} 个。`, '比与比例', 3,
      `总份数 ${a} + ${b} = ${a + b} 份，每份 ${total} ÷ ${a + b} = ${unitN}（个），甲班 ${a} 份是 ${unitN} × ${a} = ${unitN * a}（个）。`)
  },
  // 挑战：百分数综合
  (rand) => {
    const price = randInt(rand, 80, 300), pct = [10, 20, 25][randInt(rand, 0, 2)]
    return qWord(`一件外套原价 ${price} 元，商场搞活动降价 ${pct}%，现价多少元？`,
      `${price} × (1 − ${pct}%) = ${price} × ${fmtNum((100 - pct) / 100)} = ${fmtNum(price * (100 - pct) / 100)}（元）　答：现价 ${fmtNum(price * (100 - pct) / 100)} 元。`, '百分数', 3,
      `降价 ${pct}% 后现价是原价的 ${100 - pct}%：${price} × ${fmtNum((100 - pct) / 100)} = ${fmtNum(price * (100 - pct) / 100)}（元）。`)
  },
]

export const mathExtra = {
  1: { 选择题: g1Choice, 填空题: g1Blank, 判断题: g1Judge, 计算题: g1Calc, 应用题: g1Word },
  2: { 选择题: g2Choice, 填空题: g2Blank, 判断题: g2Judge, 计算题: g2Calc, 应用题: g2Word },
  3: { 选择题: g3Choice, 填空题: g3Blank, 判断题: g3Judge, 计算题: g3Calc, 应用题: g3Word },
  4: { 选择题: g4Choice, 填空题: g4Blank, 判断题: g4Judge, 计算题: g4Calc, 应用题: g4Word },
  5: { 选择题: g5Choice, 填空题: g5Blank, 判断题: g5Judge, 计算题: g5Calc, 应用题: g5Word },
  6: { 选择题: g6Choice, 填空题: g6Blank, 判断题: g6Judge, 计算题: g6Calc, 应用题: g6Word },
}
