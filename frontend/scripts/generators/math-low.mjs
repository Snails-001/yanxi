// 数学 1–3 年级题库生成器：按年级与题型提供模板，参数化产出准确且题干唯一的题目。

import { choice, randInt, shuffle, sample } from './utils.mjs'
import { numChoice, numDistractors, makeNumChoice, pickName, pickItem, pickPlace, templatePicker } from './math-common.mjs'

function qc(rand, stem, correct, deltas, knowledge, difficulty, analysis, min = -Infinity) {
  return makeNumChoice({ rand, stemFn: () => stem, correct, deltas, knowledge, difficulty, analysis, min })
}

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

// ---------- 一年级 ----------
const g1Choice = [
  (rand) => {
    const a = randInt(rand, 5, 9), b = randInt(rand, 11 - a, 9)
    const s = a + b
    return qc(rand, `计算 ${a} + ${b} 的结果是（　　）。`, s, [1, -1, 2, -2, 10],
      '20 以内进位加法', 1, `用凑十法：把 ${b} 分成 ${10 - a} 和 ${b - (10 - a)}，${a} + ${10 - a} = 10，再加 ${b - (10 - a)} 得 ${s}。`, 0)
  },
  (rand) => {
    const a = randInt(rand, 11, 18), b = randInt(rand, a - 9, 9)
    const s = a - b
    return qc(rand, `计算 ${a} − ${b} 的结果是（　　）。`, s, [1, -1, 2, -2, 10],
      '20 以内退位减法', 1, `用破十法：把 ${a} 分成 10 和 ${a - 10}，10 − ${b} = ${10 - b}，再加 ${a - 10} 得 ${s}。`, 0)
  },
  (rand) => {
    const a = randInt(rand, 5, 14), b = randInt(rand, 1, 5)
    return qc(rand, `比 ${a} 大 ${b} 的数是（　　）。`, a + b, [1, -1, 2, -2],
      '20 以内加减法', 1, `求比一个数大几的数用加法：${a} + ${b} = ${a + b}。`, 0)
  },
  (rand) => {
    const a = randInt(rand, 8, 18), b = randInt(rand, 1, 7)
    return qc(rand, `比 ${a} 小 ${b} 的数是（　　）。`, a - b, [1, -1, 2, -2],
      '20 以内加减法', 1, `求比一个数小几的数用减法：${a} − ${b} = ${a - b}。`, 0)
  },
  (rand) => {
    const t = randInt(rand, 1, 9), o = randInt(rand, 0, 9)
    const n = t * 10 + o
    return qc(rand, `一个数的十位是 ${t}，个位是 ${o}，这个数是（　　）。`, n,
      [o * 10 + t, n + 10, Math.max(0, n - 10), n + 1, n - 1],
      '100 以内数的认识', 1, `十位是 ${t} 表示 ${t} 个十，个位是 ${o} 表示 ${o} 个一，合起来是 ${n}。`)
  },
  (rand) => {
    const y = randInt(rand, 1, 9), j = randInt(rand, 1, 9)
    const s = y * 10 + j
    const c = choice(String(s), [String(y + j), String(s + 10), String(Math.max(0, s - 10)), String(y * 10 - j)], rand)
    if (!c) return null
    return {
      type: '选择题', difficulty: 2, knowledge: '人民币',
      stem: `${y} 元 ${j} 角一共是（　　）角。`,
      options: c.options, answer: c.answer,
      analysis: `1 元 = 10 角，${y} 元 = ${y * 10} 角，再加 ${j} 角是 ${s} 角，选 ${c.answer}。`,
    }
  },
  (rand) => {
    const pairs = [
      ['小明的左手边是小红，小红在小明的（　　）边。', '左', ['左', '右', '前', '后'], '以小明为参照，左手边就是左边，所以选「左」。'],
      ['排队时，小刚站在小丽的前面，小丽站在小刚的（　　）面。', '后', ['后', '前', '左', '右'], '前后是相对的，小刚在前，小丽就在小刚的后面。'],
      ['书桌在床的上面，床在书桌的（　　）面。', '下', ['下', '上', '左', '右'], '上下是相对的，书桌在上，床就在书桌的下面。'],
      ['面向黑板时，你的右手边是（　　）边。', '右', ['右', '左', '前', '后'], '判断左右要以自己面向的方向为准，右手边就是右边。'],
    ]
    const [stem, ans, opts, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    const c = choice(ans, opts.filter((x) => x !== ans), rand)
    if (!c) return null
    return {
      type: '选择题', difficulty: 1, knowledge: '位置',
      stem, options: c.options, answer: c.answer,
      analysis: `${why}所以选 ${c.answer}。`,
    }
  },
  (rand) => {
    const facts = [
      ['正方体有（　　）个面。', 6, '正方体有上下、前后、左右共 6 个面'],
      ['正方体有（　　）个顶点。', 8, '正方体有 8 个顶点'],
      ['长方体有（　　）条棱。', 12, '长方体有 12 条棱'],
      ['长方体有（　　）个面。', 6, '长方体有上下、前后、左右共 6 个面'],
    ]
    const [stem, n, why] = facts[randInt(rand, 0, facts.length - 1)]
    const c = choice(String(n), ['4', '6', '8', '12'], rand)
    if (!c) return null
    return {
      type: '选择题', difficulty: 2, knowledge: '立体图形',
      stem, options: c.options, answer: c.answer,
      analysis: `${why}，所以答案是 ${n}，选 ${c.answer}。`,
    }
  },
  (rand) => {
    const groups = [
      ['下面哪一组都是水果？', ['苹果、梨、桃子', '铅笔、尺子、橡皮', '小猫、小狗、小兔', '桌子、椅子、床'], '苹果、梨、桃子', '水果是可以食用的果实；其余分别是文具、动物和家具。'],
      ['下面哪一组都是文具？', ['铅笔、橡皮、尺子', '苹果、香蕉、橘子', '牛、羊、马', '上衣、裤子、帽子'], '铅笔、橡皮、尺子', '铅笔、橡皮、尺子是学习用的文具；其余是水果、动物和服装。'],
      ['下面哪一组都是动物？', ['小鸟、小鱼、小马', '书包、课本、笔盒', '白菜、萝卜、土豆', '足球、篮球'], '小鸟、小鱼、小马', '小鸟、小鱼、小马都是动物；其余分别是文具、蔬菜和球类。'],
    ]
    const [stem, opts, ans, why] = groups[randInt(rand, 0, groups.length - 1)]
    const c = choice(ans, opts.filter((x) => x !== ans), rand)
    if (!c) return null
    return {
      type: '选择题', difficulty: 2, knowledge: '分类与整理',
      stem, options: c.options, answer: c.answer,
      analysis: `${why}所以选 ${c.answer}。`,
    }
  },
]

const g1Blank = [
  (rand) => {
    const t = randInt(rand, 2, 9), o = randInt(rand, 1, 9)
    return qBlank(`${t} 个十和 ${o} 个一合起来是（　　）。`, String(t * 10 + o),
      '100 以内数的认识', 1, `${t} 个十是 ${t * 10}，加 ${o} 个一得 ${t * 10 + o}。`)
  },
  (rand) => {
    const j = randInt(rand, 2, 9)
    return qBlank(`${j} 元 = （　　）角。`, String(j * 10), '人民币', 1, `1 元 = 10 角，${j} 元 = ${j} × 10 = ${j * 10} 角。`)
  },
  (rand) => {
    const pairs = [
      ['小明面向北，他的后面是（　　）面。', '南', '面向北时，背面是南，前后相对。'],
      ['书在桌子的上面，桌子在书的（　　）面。', '下', '上下相对，书在上，桌子就在书的下面。'],
      ['小红站在小芳的左边，小芳站在小红的（　　）边。', '右', '左右相对，小红在左，小芳就在小红的右边。'],
    ]
    const [stem, ans, why] = pairs[randInt(rand, 0, pairs.length - 1)]
    return qBlank(stem, ans, '位置', 1, `${why}所以填「${ans}」。`)
  },
  (rand) => {
    const a = randInt(rand, 6, 9), b = randInt(rand, 11 - a, 9)
    return qBlank(`${a} + ${b} = （　　）。`, String(a + b), '20 以内进位加法', 1,
      `凑十：${a} + ${10 - a} = 10，10 + ${b - (10 - a)} = ${a + b}。`)
  },
  (rand) => {
    const a = randInt(rand, 11, 18), b = randInt(rand, a - 9, 9)
    return qBlank(`${a} − ${b} = （　　）。`, String(a - b), '20 以内退位减法', 1,
      `破十：10 − ${b} = ${10 - b}，${10 - b} + ${a - 10} = ${a - b}。`)
  },
  (rand) => {
    const a = randInt(rand, 20, 89)
    const b = a - randInt(rand, 1, 9)
    return qBlank(`${a} 比 ${b} 大（　　）。`, String(a - b), '100 以内数的认识', 2,
      `求大几用减法：${a} − ${b} = ${a - b}。`)
  },
  (rand) => {
    const n = randInt(rand, 2, 9)
    return qBlank(`正方体有（　　）个面，每个面都是正方形。`, '6', '立体图形', 2,
      `正方体与长方体一样都有 6 个面，正方体的 6 个面都是大小相同的正方形。`)
  },
  (rand) => {
    const a = randInt(rand, 3, 8), b = randInt(rand, 2, 6)
    return qBlank(`把 ${a} 个苹果和 ${b} 个梨分成水果一类，一共有（　　）个水果。`, String(a + b),
      '分类与整理', 2, `苹果和梨都属于水果，合起来是 ${a} + ${b} = ${a + b}（个）。`)
  },
]

const g1Judge = [
  (rand) => {
    const a = randInt(rand, 5, 9), b = randInt(rand, 3, 9)
    const ok = rand() > 0.45
    const shown = ok ? a + b : a + b + randInt(rand, 1, 3)
    return qJudge(`${a} + ${b} = ${shown}。`, ok ? '对' : '错', '20 以内进位加法', 2,
      ok ? `${a} + ${b} = ${a + b}，算式正确。` : `正确结果是 ${a} + ${b} = ${a + b}，不是 ${shown}。`)
  },
  (rand) => {
    const a = randInt(rand, 12, 19), b = randInt(rand, 3, 9)
    const ok = rand() > 0.45
    const shown = ok ? a - b : Math.max(0, a - b - randInt(rand, 1, 2))
    return qJudge(`${a} − ${b} = ${shown}。`, ok ? '对' : '错', '20 以内退位减法', 2,
      ok ? `${a} − ${b} = ${a - b}，算式正确。` : `正确结果是 ${a} − ${b} = ${a - b}。`)
  },
  (rand) => {
    const t = randInt(rand, 2, 9)
    let o = randInt(rand, 0, 9)
    while (o === t) o = randInt(rand, 0, 9)
    const ok = rand() > 0.5
    const claimT = ok ? t : o
    return qJudge(`${t * 10 + o} 的十位数字是 ${claimT}。`, ok ? '对' : '错', '100 以内数的认识', 2,
      ok ? `十位在左边，${t * 10 + o} 的十位是 ${t}，判断正确。` : `${t * 10 + o} 的十位是 ${t}，个位是 ${o}，题中说十位是 ${claimT} 不对。`)
  },
  (rand) => {
    const y = randInt(rand, 2, 9)
    const ok = rand() > 0.5
    const shown = ok ? y * 10 : y * 10 + randInt(rand, 1, 5)
    return qJudge(`${y} 元等于 ${shown} 角。`, ok ? '对' : '错', '人民币', 2,
      `1 元 = 10 角，${y} 元 = ${y * 10} 角，所以本题判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const ok = rand() > 0.5
    const claim = ok ? '左' : '右'
    return qJudge(`小明举起右手，他举起的是${claim}手。`, ok ? '对' : '错', '位置', 1,
      `右手对应「右」边，题中说「${claim}」，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const a = randInt(rand, 20, 90), b = randInt(rand, 10, a - 1)
    const ok = rand() > 0.5
    const sign = ok ? '>' : '<'
    return qJudge(`${a} ${sign} ${b}。`, ok ? '对' : '错', '100 以内数的认识', 1,
      `比较十位与个位可知 ${a} ${a > b ? '>' : '<'} ${b}，题中符号${ok ? '正确' : '错误'}。`)
  },
]

const g1Calc = [
  (rand) => {
    const a = randInt(rand, 5, 9), b = randInt(rand, 11 - a, 9)
    return qCalc(`${a} + ${b} = ？`, String(a + b), '20 以内进位加法', 1,
      `凑十法：${a} + ${10 - a} = 10，10 + ${b - (10 - a)} = ${a + b}。`)
  },
  (rand) => {
    const a = randInt(rand, 11, 19), b = randInt(rand, a - 9, 9)
    return qCalc(`${a} − ${b} = ？`, String(a - b), '20 以内退位减法', 1,
      `破十法：10 − ${b} = ${10 - b}，${10 - b} + ${a - 10} = ${a - b}。`)
  },
  (rand) => {
    const a = randInt(rand, 1, 8), b = randInt(rand, 1, 8), c = randInt(rand, 1, 5)
    return qCalc(`${a} + ${b} + ${c} = ？`, String(a + b + c), '20 以内连加', 2,
      `从左往右算：${a} + ${b} = ${a + b}，${a + b} + ${c} = ${a + b + c}。`)
  },
  (rand) => {
    const a = randInt(rand, 15, 20), b = randInt(rand, 1, 7), c = randInt(rand, 1, 6)
    return qCalc(`${a} − ${b} − ${c} = ？`, String(a - b - c), '20 以内连减', 2,
      `从左往右算：${a} − ${b} = ${a - b}，${a - b} − ${c} = ${a - b - c}。`)
  },
  (rand) => {
    const a = randInt(rand, 1, 8), b = randInt(rand, 1, 9 - a)
    return qCalc(`${a * 10} + ${b * 10} = ？`, String((a + b) * 10), '整十数加法', 1,
      `十位数字相加 ${a} + ${b} = ${a + b}，末尾添 1 个 0 得 ${(a + b) * 10}。`)
  },
]

const g1Word = [
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const a = randInt(rand, 4, 12), b = randInt(rand, 2, 8)
    return qWord(`${name}有 ${a} 个${item}，又买来 ${b} 个，现在一共有多少个${item}？`,
      `${a} + ${b} = ${a + b}（个）　答：现在一共有 ${a + b} 个${item}。`,
      '20 以内加法应用', 1, `「又买来」表示增加，用加法：${a} + ${b} = ${a + b}（个），记得写单位与答句。`)
  },
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const a = randInt(rand, 10, 19), b = randInt(rand, 2, a - 2)
    return qWord(`${name}原有 ${a} 个${item}，分给同学 ${b} 个，还剩多少个${item}？`,
      `${a} − ${b} = ${a - b}（个）　答：还剩 ${a - b} 个${item}。`,
      '20 以内退位减法', 2, `「分给」表示减少，用减法：${a} − ${b} = ${a - b}（个）。`)
  },
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const a = randInt(rand, 3, 8), b = randInt(rand, 2, 6), c = randInt(rand, 1, 5)
    return qWord(`桌上原来有 ${a} 个${item}，先放上 ${b} 个，又拿走 ${c} 个，现在有多少个${item}？`,
      `${a} + ${b} − ${c} = ${a + b - c}（个）　答：现在有 ${a + b - c} 个${item}。`,
      '加减混合应用', 2, `先加后减：${a} + ${b} = ${a + b}，${a + b} − ${c} = ${a + b - c}（个）。`)
  },
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const price = randInt(rand, 3, 9), paid = price + randInt(rand, 1, 9)
    return qWord(`${name}买一个${item}花了 ${price} 元，付了 ${paid} 元，应找回多少元？`,
      `${paid} − ${price} = ${paid - price}（元）　答：应找回 ${paid - price} 元。`,
      '人民币应用', 2, `找回的钱 = 付出的钱 − 花掉的钱 = ${paid} − ${price} = ${paid - price}（元）。`)
  },
]

// ---------- 二年级 ----------
const g2Choice = [
  (rand) => {
    const a = randInt(rand, 2, 9), b = randInt(rand, 2, 9)
    return qc(rand, `计算 ${a} × ${b} 的结果是（　　）。`, a * b, [a + b, a * b + a, a * b - b, a * b + 1],
      '表内乘法', 1, `用乘法口诀计算：${a} × ${b} = ${a * b}。`)
  },
  (rand) => {
    const b = randInt(rand, 2, 9), q = randInt(rand, 2, 9)
    return qc(rand, `计算 ${b * q} ÷ ${b} 的结果是（　　）。`, q, [b, q + 1, Math.max(1, q - 1), b * q],
      '表内除法', 1, `想口诀：${b} × ${q} = ${b * q}，所以 ${b * q} ÷ ${b} = ${q}。`)
  },
  (rand) => {
    const d = randInt(rand, 3, 9), q = randInt(rand, 2, 9), r = randInt(rand, 1, d - 1)
    const n = d * q + r
    return qc(rand, `${n} ÷ ${d} 的余数是（　　）。`, r, [d, q, r + 1, Math.max(0, r - 1)],
      '有余数的除法', 2, `${d} × ${q} = ${d * q}，${n} − ${d * q} = ${r}，余数是 ${r}（小于除数 ${d}）。`)
  },
  (rand) => {
    const m = randInt(rand, 2, 9), cm = randInt(rand, 10, 99)
    const c = choice(String(m * 100 + cm), [String(m * 100 + cm + 100), String(m * 10 + cm), String(m * 100 + cm - 10), String(m * 1000 + cm)], rand)
    if (!c) return null
    return {
      type: '选择题', difficulty: 2, knowledge: '长度单位',
      stem: `${m} 米 ${cm} 厘米等于（　　）厘米。`,
      options: c.options, answer: c.answer,
      analysis: `1 米 = 100 厘米，${m} 米 = ${m * 100} 厘米，加 ${cm} 厘米得 ${m * 100 + cm} 厘米。`,
    }
  },
  (rand) => {
    const a = randInt(rand, 25, 85), b = randInt(rand, 10, 99 - a)
    return qc(rand, `计算 ${a} + ${b} 的结果是（　　）。`, a + b, [a + b + 10, a + b - 10, a + b + 1, a + b - 1],
      '100 以内加法', 1, `个位相加、十位相加（满十进一）：${a} + ${b} = ${a + b}。`)
  },
  (rand) => {
    const h = randInt(rand, 1, 11), m = randInt(rand, 1, 5) * 10
    const c = choice(`${h} 时 ${m} 分`, [`${h + 1} 时 ${m} 分`, `${h} 时 ${m + 10} 分`, `${h} 时 ${Math.max(0, m - 10)} 分`, `${h + 2} 时 ${m} 分`], rand)
    if (!c) return null
    return {
      type: '选择题', difficulty: 2, knowledge: '认识时间',
      stem: `钟面上时针刚过 ${h}，分针指向 ${m / 5}，这时的时刻是（　　）。`,
      options: c.options, answer: c.answer,
      analysis: `分针指向 ${m / 5} 表示 ${m} 分，时针刚过 ${h} 表示 ${h} 时多，所以是 ${h} 时 ${m} 分。`,
    }
  },
]

const g2Blank = [
  (rand) => {
    const a = randInt(rand, 3, 9), b = randInt(rand, 3, 9)
    return qBlank(`根据口诀计算：${a} × ${b} = （　　）。`, String(a * b), '表内乘法', 1,
      `口诀得 ${a} × ${b} = ${a * b}。`)
  },
  (rand) => {
    const b = randInt(rand, 2, 9), q = randInt(rand, 2, 9)
    return qBlank(`${b * q} ÷ ${b} = （　　）。`, String(q), '表内除法', 1, `因为 ${b} × ${q} = ${b * q}，所以商是 ${q}。`)
  },
  (rand) => {
    const m = randInt(rand, 2, 9)
    return qBlank(`${m} 米 = （　　）厘米。`, String(m * 100), '长度单位', 1, `1 米 = 100 厘米，${m} 米 = ${m * 100} 厘米。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9), b = randInt(rand, 1, 9)
    return qBlank(`${a} 个千和 ${b} 个百组成的数是（　　）。`, String(a * 1000 + b * 100),
      '万以内数的认识', 2, `${a} 个千是 ${a * 1000}，${b} 个百是 ${b * 100}，合起来是 ${a * 1000 + b * 100}。`)
  },
  (rand) => {
    const d = randInt(rand, 3, 9), q = randInt(rand, 2, 9), r = randInt(rand, 1, d - 1)
    return qBlank(`${d * q + r} ÷ ${d} = ${q}……（　　）。`, String(r), '有余数的除法', 2,
      `${d} × ${q} = ${d * q}，${d * q + r} − ${d * q} = ${r}，余数是 ${r}。`)
  },
  (rand) => {
    const h = randInt(rand, 1, 11), m = randInt(rand, 1, 5) * 10
    return qBlank(`${h} 时 = （　　）分，${h} 时 ${m} 分 = ${h * 60 + m} 分。`, String(h * 60),
      '时间的换算', 2, `1 时 = 60 分，${h} 时 = ${h} × 60 = ${h * 60} 分。`)
  },
]

const g2Judge = [
  (rand) => {
    const a = randInt(rand, 3, 9), b = randInt(rand, 3, 9)
    const ok = rand() > 0.5
    const shown = ok ? a * b : a * b + randInt(rand, 1, 9)
    return qJudge(`${a} × ${b} = ${shown}。`, ok ? '对' : '错', '表内乘法', 1,
      `正确结果是 ${a} × ${b} = ${a * b}，所以判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const ok = rand() > 0.5
    return qJudge('推拉抽屉时，抽屉的运动是平移。', '对', '图形的运动', 2,
      '平移是沿直线移动，物体的方向和形状不变；推拉抽屉正是平移现象。')
  },
  (rand) => {
    const m = randInt(rand, 2, 9)
    const ok = rand() > 0.5
    const shown = ok ? m * 100 : m * 10
    return qJudge(`${m} 米 = ${shown} 厘米。`, ok ? '对' : '错', '长度单位', 2,
      `1 米 = 100 厘米，${m} 米 = ${m * 100} 厘米，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const d = randInt(rand, 4, 9), r = randInt(rand, 1, d - 1)
    const ok = rand() > 0.5
    const claim = ok ? r : d + randInt(rand, 0, 3)
    return qJudge(`一个数除以 ${d}，余数可能是 ${claim}。`, claim < d ? '对' : '错', '有余数的除法', 2,
      `余数必须小于除数 ${d}，所以 ${claim} ${claim < d ? '可以作余数' : '不能作余数'}。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9)
    const ok = rand() > 0.5
    const shown = ok ? a * 1000 : a * 100
    return qJudge(`${a} 个千是 ${shown}。`, ok ? '对' : '错', '万以内数的认识', 2,
      `1 个千是 1000，${a} 个千是 ${a * 1000}，判断${ok ? '正确' : '错误'}。`)
  },
]

const g2Calc = [
  (rand) => {
    const a = randInt(rand, 2, 9), b = randInt(rand, 2, 9)
    return qCalc(`${a} × ${b} = ？`, String(a * b), '表内乘法', 1, `用乘法口诀直接计算：${a} × ${b} = ${a * b}。`)
  },
  (rand) => {
    const b = randInt(rand, 2, 9), q = randInt(rand, 2, 9)
    return qCalc(`${b * q} ÷ ${b} = ？`, String(q), '表内除法', 1, `想 ${b} × ${q} = ${b * q}，所以商是 ${q}。`)
  },
  (rand) => {
    const d = randInt(rand, 3, 9), q = randInt(rand, 2, 9), r = randInt(rand, 1, d - 1)
    return qCalc(`${d * q + r} ÷ ${d} = ？……？`, `${q}……${r}`, '有余数的除法', 2,
      `${d} × ${q} = ${d * q}，余 ${r}；写作 ${d * q + r} ÷ ${d} = ${q}……${r}。`)
  },
  (rand) => {
    const a = randInt(rand, 28, 89), b = randInt(rand, 12, 65)
    return qCalc(`${a} + ${b} = ？`, String(a + b), '100 以内加法', 1,
      `相同数位对齐相加，满十向前一位进 1：${a} + ${b} = ${a + b}。`)
  },
  (rand) => {
    const a = randInt(rand, 45, 99), b = randInt(rand, 12, a - 5)
    return qCalc(`${a} − ${b} = ？`, String(a - b), '100 以内减法', 1,
      `相同数位对齐相减，不够减时向前一位借 1：${a} − ${b} = ${a - b}。`)
  },
]

const g2Word = [
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const rows = randInt(rand, 3, 9), per = randInt(rand, 3, 9)
    return qWord(`${name}把${item}摆成 ${rows} 行，每行 ${per} 个，一共有多少个${item}？`,
      `${rows} × ${per} = ${rows * per}（个）　答：一共有 ${rows * per} 个${item}。`,
      '表内乘法应用', 1, `求几个相同加数的和用乘法：${rows} × ${per} = ${rows * per}（个）。`)
  },
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const per = randInt(rand, 3, 9), groups = randInt(rand, 2, 9)
    return qWord(`${name}有 ${per * groups} 个${item}，每 ${per} 个装一袋，可以装几袋？`,
      `${per * groups} ÷ ${per} = ${groups}（袋）　答：可以装 ${groups} 袋。`,
      '表内除法应用', 1, `按每 ${per} 个一份平均分，用除法：${per * groups} ÷ ${per} = ${groups}（袋）。`)
  },
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const d = randInt(rand, 4, 8), q = randInt(rand, 3, 9), r = randInt(rand, 1, d - 1)
    const n = d * q + r
    return qWord(`有 ${n} 个${item}，每 ${d} 个装一盒，最多能装满几盒？还剩几个？`,
      `${n} ÷ ${d} = ${q}（盒）……${r}（个）　答：最多装满 ${q} 盒，还剩 ${r} 个。`,
      '有余数的除法应用', 2, `${d} × ${q} = ${d * q}，余 ${r} 个不够再装满一盒，所以最多 ${q} 盒、剩 ${r} 个。`)
  },
  (rand) => {
    const name = pickName(rand)
    const m = randInt(rand, 2, 8), cm = randInt(rand, 10, 90)
    return qWord(`${name}的绳子长 ${m} 米 ${cm} 厘米，用去 ${cm} 厘米，还剩多少厘米？`,
      `${m} 米 ${cm} 厘米 = ${m * 100 + cm} 厘米　${m * 100 + cm} − ${cm} = ${m * 100}（厘米）　答：还剩 ${m * 100} 厘米。`,
      '长度单位应用', 2, `先统一换算成厘米，再相减：${m * 100 + cm} − ${cm} = ${m * 100}（厘米）。`)
  },
]

// ---------- 三年级 ----------
const g3Choice = [
  (rand) => {
    const a = randInt(rand, 12, 98), b = randInt(rand, 2, 9)
    return qc(rand, `计算 ${a} × ${b} 的结果是（　　）。`, a * b, [a * b + a, a * b + b, a * b - 10, a * b + 10],
      '两位数乘一位数', 1, `用竖式或口算拆分：${a} × ${b} = ${a * b}。`)
  },
  (rand) => {
    const b = randInt(rand, 2, 9), q = randInt(rand, 12, 98)
    return qc(rand, `计算 ${b * q} ÷ ${b} 的结果是（　　）。`, q, [q + 10, Math.max(1, q - 10), q + 1, b],
      '一位数除法', 1, `除法是乘法的逆运算：${q} × ${b} = ${b * q}，所以商是 ${q}。`)
  },
  (rand) => {
    const l = randInt(rand, 5, 20), w = randInt(rand, 2, l - 1)
    return qc(rand, `一个长方形长 ${l} 厘米、宽 ${w} 厘米，周长是（　　）厘米。`, (l + w) * 2,
      [l * w, l + w, (l + w) * 2 + 2, (l + w) * 2 - 2],
      '长方形周长', 2, `周长 =（长 + 宽）× 2 =（${l} + ${w}）× 2 = ${(l + w) * 2}（厘米）。`)
  },
  (rand) => {
    const side = randInt(rand, 3, 15)
    return qc(rand, `一个正方形边长 ${side} 分米，周长是（　　）分米。`, side * 4,
      [side * side, side + 4, side * 4 + 4, side * 2],
      '正方形周长', 2, `正方形周长 = 边长 × 4 = ${side} × 4 = ${side * 4}（分米）。`)
  },
  (rand) => {
    const d = randInt(rand, 2, 9)
    const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((x) => x < d)
    const a = nums[randInt(rand, 0, nums.length - 1)], b = randInt(rand, a + 1, d - 1)
    const c = choice(`${b}/${d}`, [`${Math.max(1, a - 1)}/${d}`, `${a}/${d * 2}`, `${a + 1}/${d * 3}`], rand)
    if (!c) return null
    return {
      type: '选择题', difficulty: 2, knowledge: '分数的大小比较',
      stem: `下面哪个分数大于 ${a}/${d}？`,
      options: c.options, answer: c.answer,
      analysis: `同分母分数比分子，${b} > ${a}，所以 ${b}/${d} > ${a}/${d}；其余选项均不大于 ${a}/${d}。`,
    }
  },
  (rand) => {
    const m = randInt(rand, 1, 12)
    return qc(rand, `${m} 年 = （　　）个月。`, m * 12, [m * 10, m + 12, m * 12 + 1, m * 6],
      '年月日', 2, `1 年 = 12 个月，${m} 年 = ${m} × 12 = ${m * 12} 个月。`)
  },
]

const g3Blank = [
  (rand) => {
    const l = randInt(rand, 6, 18), w = randInt(rand, 3, l - 1)
    return qBlank(`一个长方形长 ${l} 厘米、宽 ${w} 厘米，周长是（　　）厘米。`, String((l + w) * 2),
      '长方形周长', 1, `（${l} + ${w}）× 2 = ${(l + w) * 2}（厘米）。`)
  },
  (rand) => {
    const h = randInt(rand, 2, 9)
    return qBlank(`${h} 时 = （　　）分。`, String(h * 60), '时间换算', 1,
      `1 时 = 60 分，${h} × 60 = ${h * 60} 分。`)
  },
  (rand) => {
    const d = randInt(rand, 3, 9), n = randInt(rand, 1, d - 1)
    return qBlank(`把一张纸平均分成 ${d} 份，其中 ${n} 份是这张纸的（　　）。`, `${n}/${d}`,
      '分数的初步认识', 1, `平均分成 ${d} 份，每份是 1/${d}，${n} 份就是 ${n}/${d}。`)
  },
  (rand) => {
    const kg = randInt(rand, 2, 9)
    return qBlank(`${kg} 吨 = （　　）千克。`, String(kg * 1000), '质量单位', 2,
      `1 吨 = 1000 千克，${kg} 吨 = ${kg * 1000} 千克。`)
  },
  (rand) => {
    const y = randInt(rand, 2020, 2030)
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
    return qBlank(`${y} 年是${leap ? '闰' : '平'}年，全年有（　　）天。`, leap ? '366' : '365',
      '年月日', 2, `公历年份能被 4 整除且不能被 100 整除（或能被 400 整除）为闰年；${y} 年是${leap ? '闰' : '平'}年，共 ${leap ? 366 : 365} 天。`)
  },
]

const g3Judge = [
  (rand) => {
    const y = randInt(rand, 2016, 2032)
    const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
    const ok = rand() > 0.5
    const claim = ok ? leap : !leap
    return qJudge(`${y} 年是${claim ? '闰' : '平'}年。`, claim === leap ? '对' : '错', '年月日', 2,
      `${y} ${leap ? '能被 4 整除（且非整百年）' : '不能被 4 整除'}，实际是${leap ? '闰' : '平'}年，判断${claim === leap ? '正确' : '错误'}。`)
  },
  (rand) => {
    const l = randInt(rand, 6, 15), w = randInt(rand, 2, l - 1)
    const ok = rand() > 0.5
    const claim = ok ? (l + w) * 2 : l * w
    return qJudge(`长 ${l} 厘米、宽 ${w} 厘米的长方形周长是 ${claim} 厘米。`, ok ? '对' : '错', '长方形周长', 2,
      `周长 =（${l} + ${w}）× 2 = ${(l + w) * 2} 厘米，${l * w} 是面积，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const d = randInt(rand, 4, 9), a = randInt(rand, 1, d - 2), b = randInt(rand, a + 1, d - 1)
    const ok = rand() > 0.5
    const left = ok ? `${b}/${d}` : `${a}/${d}`
    return qJudge(`${left} 大于 ${a}/${d}。`, ok ? '对' : '错', '分数的大小比较', 2,
      `同分母分数分子越大值越大，${b}/${d} > ${a}/${d}，所以判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const h = randInt(rand, 2, 9)
    const ok = rand() > 0.5
    const shown = ok ? h * 60 : h * 100
    return qJudge(`${h} 时 = ${shown} 分。`, ok ? '对' : '错', '时间换算', 2,
      `1 时 = 60 分，${h} 时 = ${h * 60} 分，判断${ok ? '正确' : '错误'}。`)
  },
]

const g3Calc = [
  (rand) => {
    const a = randInt(rand, 12, 90), b = randInt(rand, 2, 9), c = randInt(rand, 5, 40)
    return qCalc(`${a} + ${b} × ${c} = ？`, String(a + b * c), '混合运算', 2,
      `先算乘法再算加法：${b} × ${c} = ${b * c}，${a} + ${b * c} = ${a + b * c}。`)
  },
  (rand) => {
    const q = randInt(rand, 3, 15), b = randInt(rand, 2, 9), c = randInt(rand, 3, 30)
    const a = b * q + c
    return qCalc(`(${a} − ${c}) ÷ ${b} = ？`, String(q), '混合运算', 2,
      `先算括号内：${a} − ${c} = ${b * q}，再除以 ${b} 得 ${q}。`)
  },
  (rand) => {
    const a = randInt(rand, 23, 199), b = randInt(rand, 2, 9)
    return qCalc(`${a} × ${b} = ？`, String(a * b), '两位数乘一位数', 1,
      `拆分计算：${a} × ${b} = ${a * b}。`)
  },
  (rand) => {
    const b = randInt(rand, 2, 9), q = randInt(rand, 12, 120)
    return qCalc(`${b * q} ÷ ${b} = ？`, String(q), '除数是一位数的除法', 1,
      `从高位除起：${b * q} ÷ ${b} = ${q}。`)
  },
  (rand) => {
    const d = randInt(rand, 4, 9), a = randInt(rand, 1, d - 2), b = randInt(rand, 1, d - a - 1)
    return qCalc(`${a}/${d} + ${b}/${d} = ？`, `${a + b}/${d}`, '同分母分数加减', 2,
      `分母不变、分子相加：${a}/${d} + ${b}/${d} = ${a + b}/${d}。`)
  },
]

const g3Word = [
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const price = randInt(rand, 12, 48), n = randInt(rand, 3, 9)
    return qWord(`${name}买了 ${n} 盒${item}，每盒 ${price} 元，一共花了多少元？`,
      `${price} × ${n} = ${price * n}（元）　答：一共花了 ${price * n} 元。`,
      '两位数乘一位数应用', 2, `总价 = 单价 × 数量 = ${price} × ${n} = ${price * n}（元）。`)
  },
  (rand) => {
    const l = randInt(rand, 8, 25), w = randInt(rand, 4, l - 2)
    return qWord(`一块长方形菜地长 ${l} 米、宽 ${w} 米，围一圈篱笆需要多少米？`,
      `（${l} + ${w}）× 2 = ${(l + w) * 2}（米）　答：需要 ${(l + w) * 2} 米篱笆。`,
      '长方形周长应用', 2, `围一圈就是求周长：（长 + 宽）× 2 =（${l} + ${w}）× 2 = ${(l + w) * 2}（米）。`)
  },
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const total = randInt(rand, 20, 60), per = randInt(rand, 3, 8), used = randInt(rand, 2, 15)
    const left = total - used
    return qWord(`${name}有 ${total} 个${item}，用掉 ${used} 个后，把剩下的平均放进 ${per} 个盒子，每盒放几个？（写除法算式并说明余数）`,
      `${total} − ${used} = ${left}（个）　${left} ÷ ${per} = ${Math.floor(left / per)}（个）……${left % per}（个）　答：每盒 ${Math.floor(left / per)} 个，余 ${left % per} 个。`,
      '混合运算', 3, `先算剩下 ${total} − ${used} = ${left} 个，再平均分：${left} ÷ ${per} = ${Math.floor(left / per)}……${left % per}。`)
  },
  (rand) => {
    const s = randInt(rand, 4, 18)
    return qWord(`一个正方形花坛边长 ${s} 米，绕它走两圈一共走了多少米？`,
      `${s} × 4 × 2 = ${s * 8}（米）　答：一共走了 ${s * 8} 米。`,
      '正方形周长应用', 2, `一圈是 ${s} × 4 = ${s * 4} 米，两圈是 ${s * 4} × 2 = ${s * 8} 米。`)
  },
]

export const mathLow = {
  1: { 选择题: g1Choice, 填空题: g1Blank, 判断题: g1Judge, 计算题: g1Calc, 应用题: g1Word },
  2: { 选择题: g2Choice, 填空题: g2Blank, 判断题: g2Judge, 计算题: g2Calc, 应用题: g2Word },
  3: { 选择题: g3Choice, 填空题: g3Blank, 判断题: g3Judge, 计算题: g3Calc, 应用题: g3Word },
}

export { qBlank, qCalc, qWord, qJudge, qc, choice, randInt, shuffle, sample, templatePicker }
