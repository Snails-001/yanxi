// 应用题生成器：小学常见应用题 18 类，可按单一类型出题，也可「混合生成」随机抽题。
// 每题带题干 text、答案 answerText、作答值 answerValue、列式解析 solution 与 facts（供校验脚本复算）。
// 同一套内严格不重复：参数组合空间远大于单套题量上限（100 题），生成时按种子确定性抽取并去重。
import { hashStr, mulberry32 } from './arith.js'
import { wordGuide } from './word-solutions.js'
import { wordFigure } from './word-figures.js'
import { wordKindsForGrade, wordFitsCap } from './word-grade.js'

export const WORD_MIX = 'mix'

export const wordProblemTypes = [
  { value: 'queue', label: '排队问题', groupKey: 'interval', groupLabel: '排队与间隔类' },
  { value: 'gap', label: '间隔问题', groupKey: 'interval', groupLabel: '排队与间隔类' },
  { value: 'tree', label: '植树问题', groupKey: 'interval', groupLabel: '排队与间隔类' },
  { value: 'stairs', label: '爬楼问题', groupKey: 'interval', groupLabel: '排队与间隔类' },
  { value: 'rope', label: '剪绳子问题', groupKey: 'interval', groupLabel: '排队与间隔类' },
  { value: 'overlap', label: '重叠问题', groupKey: 'interval', groupLabel: '排队与间隔类' },
  { value: 'inclusion', label: '容斥问题', groupKey: 'interval', groupLabel: '排队与间隔类' },
  { value: 'age', label: '年龄问题', groupKey: 'quantity', groupLabel: '数量关系类' },
  { value: 'multiple', label: '倍数问题', groupKey: 'quantity', groupLabel: '数量关系类' },
  { value: 'sumdiff', label: '和差问题', groupKey: 'quantity', groupLabel: '数量关系类' },
  { value: 'half', label: '一半问题', groupKey: 'quantity', groupLabel: '数量关系类' },
  { value: 'return', label: '返回问题', groupKey: 'quantity', groupLabel: '数量关系类' },
  { value: 'money', label: '给钱问题', groupKey: 'quantity', groupLabel: '数量关系类' },
  { value: 'groceries', label: '买菜问题', groupKey: 'quantity', groupLabel: '数量关系类' },
  { value: 'profit', label: '盈亏问题', groupKey: 'classic', groupLabel: '经典模型类' },
  { value: 'chicken', label: '鸡兔同笼问题', groupKey: 'classic', groupLabel: '经典模型类' },
  { value: 'cow', label: '牛吃草问题', groupKey: 'classic', groupLabel: '经典模型类' },
  { value: 'grouping', label: '组数问题', groupKey: 'other', groupLabel: '组数' },
]

export const wordProblemTypeValues = wordProblemTypes.map((t) => t.value)

// 下拉选项：第一项为「混合生成」，其后按大类分组（optgroup）
export const wordProblemOptions = [
  { value: WORD_MIX, label: '混合生成（全部 18 类随机抽题）' },
  ...wordProblemTypes.map((t) => ({ value: t.value, label: t.label, group: t.groupLabel })),
]

export const wordProblemLabel = (kind) =>
  kind === WORD_MIX
    ? '混合生成'
    : (wordProblemTypes.find((t) => t.value === kind) || wordProblemTypes[0]).label

// 按年级取可选的类型列表（供页面下拉）：首项「混合生成」，其后只保留该年级可出的类型并保留大类分组；
// grade = 0（不限年级）返回全部 18 类。
export function wordKindOptions(grade = 0) {
  const kinds = wordKindsForGrade(grade)
  if (!kinds) return wordProblemOptions
  const allowed = new Set(kinds)
  return [
    { value: WORD_MIX, label: `混合生成（本年级 ${kinds.length} 类随机抽题）` },
    ...wordProblemTypes.filter((t) => allowed.has(t.value)).map((t) => ({
      value: t.value,
      label: t.label,
      group: t.groupLabel,
    })),
  ]
}

const randInt = (rand, a, b) => a + Math.floor(rand() * (b - a + 1))
const pickOne = (rand, list) => list[Math.floor(rand() * list.length)]
const NAMES = ['小明', '小红', '小华', '小丽', '小军', '小芳']

function numItem(kind, text, value, unit, solution, facts) {
  return { kind, text, answerText: `${value} ${unit}`, answerValue: value, solution, facts }
}

// ---------------- 排队与间隔类 ----------------

// 排队问题：一列队伍数第几个，两端人数相加要减去被重复数的 1 人
function genQueue(rand) {
  const name = pickOne(rand, NAMES)
  if (rand() < 0.5) {
    const a = randInt(rand, 2, 12)
    const b = randInt(rand, 2, 12)
    const ans = a + b - 1
    return numItem(
      'queue',
      `同学们排队做操，从前面数${name}排第${a}个，从后面数排第${b}个，这一排一共有多少人？`,
      ans,
      '人',
      `${a} + ${b} - 1 = ${ans}（人），${name}被数了两次，要减去 1。`,
      { v: 1, a, b }
    )
  }
  const n = randInt(rand, 5, 20)
  const a = randInt(rand, 2, n - 1)
  const ans = n - a + 1
  return numItem(
    'queue',
    `一排小朋友排队做游戏，一共有${n}人，从前面数${name}排第${a}个，从后面数${name}排第几个？`,
    ans,
    '个',
    `一共${n}人，${name}前面有${a - 1}人，从后面数是第 ${n} - ${a} + 1 = ${ans}（个）。`,
    { v: 2, n, a }
  )
}

// 间隔问题：敲钟、发车、电线杆等「两端都出现」的间隔计数，间隔数 = 次数 - 1
function genGap(rand) {
  const v = randInt(rand, 1, 3)
  if (v === 1) {
    const n = randInt(rand, 3, 20)
    const t = randInt(rand, 2, 12)
    const ans = (n - 1) * t
    return numItem(
      'gap',
      `钟楼上的大钟敲${n}下，每两下之间间隔${t}秒。从第一下敲响到第${n}下敲响，一共经过多少秒？`,
      ans,
      '秒',
      `从第1下到第${n}下共有 ${n} - 1 = ${n - 1}（个）间隔，${n - 1} × ${t} = ${ans}（秒）。`,
      { v: 1, n, t }
    )
  }
  if (v === 2) {
    const n = randInt(rand, 3, 20)
    const t = randInt(rand, 3, 20)
    const ans = (n - 1) * t
    return numItem(
      'gap',
      `公交车站每隔${t}分钟开出一班车，从第1班车开出到第${n}班车开出，一共经过多少分钟？`,
      ans,
      '分钟',
      `第1班到第${n}班之间有 ${n} - 1 = ${n - 1}（个）发车间隔，${n - 1} × ${t} = ${ans}（分钟）。`,
      { v: 2, n, t }
    )
  }
  const n = randInt(rand, 4, 20)
  const t = randInt(rand, 5, 30)
  const ans = (n - 1) * t
  return numItem(
    'gap',
    `一条小路的一侧立着电线杆，从第1根电线杆到第${n}根电线杆，每相邻两根之间相距${t}米。从第1根到第${n}根一共相距多少米？`,
    ans,
    '米',
    `从第1根到第${n}根有 ${n} - 1 = ${n - 1}（个）间隔，${n - 1} × ${t} = ${ans}（米）。`,
    { v: 3, n, t }
  )
}

// 植树问题：两端都栽 / 两端都不栽 / 封闭图形（圆形） / 已知棵数求路长 / 路灯与彩旗变体
function genTree(rand) {
  const d = pickOne(rand, [2, 3, 4, 5, 6])
  const v = randInt(rand, 1, 6)
  if (v === 4) {
    const n = randInt(rand, 4, 20)
    const ans = (n - 1) * d
    return numItem(
      'tree',
      `在一条小路的一侧植树，每隔${d}米栽一棵（两端都栽），一共栽了${n}棵树。这条小路长多少米？`,
      ans,
      '米',
      `${n} 棵树（两端都栽）之间有 ${n} - 1 = ${n - 1}（个）间隔，${n - 1} × ${d} = ${ans}（米）。`,
      { v: 4, d, n }
    )
  }
  const k = v === 3 ? randInt(rand, 3, 20) : randInt(rand, 4, 20)
  const L = d * k
  if (v === 1) {
    const ans = k + 1
    return numItem(
      'tree',
      `在一条长${L}米的小路的一侧植树，每隔${d}米栽一棵，两端都栽，一共要栽多少棵？`,
      ans,
      '棵',
      `间隔数：${L} ÷ ${d} = ${k}（个）；两端都栽，棵数比间隔数多 1，${k} + 1 = ${ans}（棵）。`,
      { v: 1, d, L }
    )
  }
  if (v === 2) {
    const ans = k - 1
    return numItem(
      'tree',
      `在一条长${L}米的小路的一侧植树，每隔${d}米栽一棵，两端都不栽，一共要栽多少棵？`,
      ans,
      '棵',
      `间隔数：${L} ÷ ${d} = ${k}（个）；两端都不栽，棵数比间隔数少 1，${k} - 1 = ${ans}（棵）。`,
      { v: 2, d, L }
    )
  }
  if (v === 3) {
    return numItem(
      'tree',
      `一个圆形花坛的周长是${L}米，沿着花坛边每隔${d}米栽一棵花，一共要栽多少棵？`,
      k,
      '棵',
      `封闭图形中棵数等于间隔数：${L} ÷ ${d} = ${k}（棵）。`,
      { v: 3, d, L }
    )
  }
  if (v === 5) {
    const ans = k + 1
    return numItem(
      'tree',
      `在一条长${L}米的公路一侧安装路灯，每隔${d}米装一盏，两端都装，一共要装多少盏？`,
      ans,
      '盏',
      `间隔数：${L} ÷ ${d} = ${k}（个）；两端都装，盏数比间隔数多 1，${k} + 1 = ${ans}（盏）。`,
      { v: 5, d, L }
    )
  }
  const ans = k - 1
  return numItem(
    'tree',
    `在一条长${L}米的走廊一侧插彩旗，每隔${d}米插一面，两端都不插，一共要插多少面？`,
    ans,
    '面',
    `间隔数：${L} ÷ ${d} = ${k}（个）；两端都不插，面数比间隔数少 1，${k} - 1 = ${ans}（面）。`,
    { v: 6, d, L }
  )
}

// 爬楼问题：楼层数与楼梯层数相差 1（从 1 楼出发）
function genStairs(rand) {
  if (rand() < 0.5) {
    const s = pickOne(rand, [9, 10, 11, 12, 14, 15, 16, 18, 20, 24, 25, 28])
    const n = randInt(rand, 3, 15)
    const ans = (n - 1) * s
    return numItem(
      'stairs',
      `每上一层楼要走${s}级台阶，小明从1楼走到${n}楼，一共要走多少级台阶？`,
      ans,
      '级',
      `从1楼到${n}楼要上 ${n} - 1 = ${n - 1}（层）楼梯，${n - 1} × ${s} = ${ans}（级）。`,
      { v: 1, s, n }
    )
  }
  const f = randInt(rand, 1, 9)
  const a = randInt(rand, 3, 7)
  const b = randInt(rand, a + 1, 15)
  const t = (a - 1) * f
  const ans = (b - 1) * f
  return numItem(
    'stairs',
    `小华从1楼走到${a}楼用了${t}分钟，照这样的速度，他从1楼走到${b}楼要用多少分钟？`,
    ans,
    '分钟',
    `从1楼到${a}楼上了 ${a} - 1 = ${a - 1}（层），每层用 ${t} ÷ ${a - 1} = ${f}（分钟）；从1楼到${b}楼要上 ${b} - 1 = ${b - 1}（层），${b - 1} × ${f} = ${ans}（分钟）。`,
    { v: 2, a, b, t }
  )
}

// 剪绳子问题：剪的次数比段数少 1
function genRope(rand) {
  const v = randInt(rand, 1, 5)
  if (v === 1) {
    const n = randInt(rand, 4, 20)
    const t = randInt(rand, 2, 12)
    const ans = (n - 1) * t
    return numItem(
      'rope',
      `把一根绳子剪成${n}段，每剪一次要用${t}分钟，一共需要多少分钟？`,
      ans,
      '分钟',
      `剪成${n}段要剪 ${n} - 1 = ${n - 1}（次），${n - 1} × ${t} = ${ans}（分钟）。`,
      { v: 1, n, t }
    )
  }
  if (v === 2) {
    const d = pickOne(rand, [2, 3, 4, 5, 6])
    const k = randInt(rand, 4, 20)
    const L = d * k
    const ans = k - 1
    return numItem(
      'rope',
      `一根绳子长${L}米，每${d}米剪成一段，一共要剪多少次？`,
      ans,
      '次',
      `一共可以剪成 ${L} ÷ ${d} = ${k}（段），剪的次数比段数少 1，${k} - 1 = ${ans}（次）。`,
      { v: 2, d, L }
    )
  }
  if (v === 3) {
    const n = randInt(rand, 4, 25)
    return numItem(
      'rope',
      `把一根绳子剪成${n}段，一共要剪多少次？`,
      n - 1,
      '次',
      `剪的次数比段数少 1，${n} - 1 = ${n - 1}（次）。`,
      { v: 3, n }
    )
  }
  if (v === 4) {
    const n = randInt(rand, 3, 25)
    return numItem(
      'rope',
      `一根绳子一共剪了${n}次，剪成了多少段？`,
      n + 1,
      '段',
      `剪的次数比段数少 1，段数比次数多 1：${n} + 1 = ${n + 1}（段）。`,
      { v: 4, n }
    )
  }
  const n = randInt(rand, 3, 20)
  const t = randInt(rand, 2, 12)
  const ans = n * t
  return numItem(
    'rope',
    `一根绳子每剪一次要用${t}秒，一共剪了${n}次，一共用了多少秒？`,
    ans,
    '秒',
    `${t} × ${n} = ${ans}（秒）。`,
    { v: 5, n, t }
  )
}

// 重叠问题：两根纸条 / 两块木板叠在一起，总长 = 两根长度之和 - 重叠部分
function genOverlap(rand) {
  if (rand() < 0.5) {
    const a = randInt(rand, 8, 25)
    const b = randInt(rand, 8, 25)
    const c = randInt(rand, 2, Math.min(a, b) - 2)
    const ans = a + b - c
    return numItem(
      'overlap',
      `两根纸条分别长${a}厘米和${b}厘米，把它们粘在一起，中间重叠部分是${c}厘米。粘好后的纸条长多少厘米？`,
      ans,
      '厘米',
      `两根纸条的总长减去重叠部分：${a} + ${b} - ${c} = ${ans}（厘米）。`,
      { v: 1, a, b, c }
    )
  }
  const a = randInt(rand, 12, 30)
  const b = randInt(rand, 2, a - 3)
  const ans = 2 * a - b
  return numItem(
    'overlap',
    `把两块同样长的木板钉在一起，每块木板长${a}厘米，中间重叠部分是${b}厘米。钉好后的木板长多少厘米？`,
    ans,
    '厘米',
    `两块木板总长 ${a} × 2 = ${2 * a}（厘米），减去重叠部分：${2 * a} - ${b} = ${ans}（厘米）。`,
    { v: 2, a, b }
  )
}

// 容斥问题：两集合的并集 = 两集合人数之和 - 交集人数
function genInclusion(rand) {
  if (rand() < 0.5) {
    const a = randInt(rand, 12, 25)
    const b = randInt(rand, 12, 25)
    const c = randInt(rand, 3, Math.min(a, b) - 2)
    const ans = a + b - c
    return numItem(
      'inclusion',
      `三年级一班参加绘画小组的有${a}人，参加书法小组的有${b}人，两个小组都参加的有${c}人。参加这两个兴趣小组的一共有多少人？`,
      ans,
      '人',
      `把两个小组的人数相加，都参加的被算了两次，要减去一次：${a} + ${b} - ${c} = ${ans}（人）。`,
      { v: 1, a, b, c }
    )
  }
  const a = randInt(rand, 12, 22)
  const b = randInt(rand, 12, 22)
  const c = randInt(rand, 3, Math.min(a, b) - 2)
  const union = a + b - c
  const none = randInt(rand, 1, 4)
  const N = union + none
  return numItem(
    'inclusion',
    `班里有${N}名同学，喜欢吃苹果的有${a}人，喜欢吃香蕉的有${b}人，两种水果都喜欢吃的有${c}人。两种水果都不喜欢吃的有多少人？`,
    none,
    '人',
    `喜欢吃苹果或香蕉的一共有 ${a} + ${b} - ${c} = ${union}（人），两种都不喜欢吃的有 ${N} - ${union} = ${none}（人）。`,
    { v: 2, N, a, b, c }
  )
}

// ---------------- 数量关系类 ----------------

// 年龄问题：年龄差不变；几年后每人各长相同的岁数
function genAge(rand) {
  const v = randInt(rand, 1, 4)
  if (v === 1) {
    const a = randInt(rand, 32, 45)
    const b = randInt(rand, 7, 12)
    const x = randInt(rand, 2, 8)
    const ans = a - b
    return numItem(
      'age',
      `今年爸爸${a}岁，小明${b}岁，${x}年后爸爸比小明大多少岁？`,
      ans,
      '岁',
      `两人的年龄差永远不变，今年相差 ${a} - ${b} = ${ans}（岁），${x}年后仍然相差${ans}岁。`,
      { v: 1, a, b, x }
    )
  }
  if (v === 2) {
    const b = randInt(rand, 6, 10)
    const mult = randInt(rand, 3, 6)
    const a = b * mult
    return numItem(
      'age',
      `今年妈妈${a}岁，女儿${b}岁，今年妈妈的年龄是女儿的几倍？`,
      mult,
      '倍',
      `求一个数是另一个数的几倍用除法：${a} ÷ ${b} = ${mult}（倍）。`,
      { v: 2, a, b }
    )
  }
  if (v === 3) {
    const b = randInt(rand, 7, 11)
    const d = randInt(rand, 24, 32)
    const x = randInt(rand, 2, 8)
    const ans = b + d + x
    return numItem(
      'age',
      `今年小红${b}岁，爸爸比小红大${d}岁，${x}年后爸爸多少岁？`,
      ans,
      '岁',
      `爸爸今年 ${b} + ${d} = ${b + d}（岁），${x}年后 ${b + d} + ${x} = ${ans}（岁）。`,
      { v: 3, b, d, x }
    )
  }
  const b = randInt(rand, 5, 9)
  const a = randInt(rand, b + 2, b + 5)
  const x = randInt(rand, 2, 8)
  const ans = a + b + 2 * x
  return numItem(
    'age',
    `今年哥哥${a}岁，弟弟${b}岁，${x}年后兄弟俩的年龄和是多少岁？`,
    ans,
    '岁',
    `今年年龄和 ${a} + ${b} = ${a + b}（岁），${x}年后两人各长${x}岁，年龄和增加 ${x} × 2 = ${2 * x}（岁），${a + b} + ${2 * x} = ${ans}（岁）。`,
    { v: 4, a, b, x }
  )
}

// 倍数问题：求一个数的几倍（乘法）、已知几倍求原数（除法）、两数之和 / 之差
function genMultiple(rand) {
  const v = randInt(rand, 1, 4)
  if (v === 1) {
    const a = randInt(rand, 4, 30)
    const b = randInt(rand, 2, 8)
    const ans = a * b
    return numItem(
      'multiple',
      `果园里有苹果树${a}棵，梨树的棵数是苹果树的${b}倍，梨树有多少棵？`,
      ans,
      '棵',
      `求一个数的几倍是多少用乘法：${a} × ${b} = ${ans}（棵）。`,
      { v: 1, a, b }
    )
  }
  if (v === 2) {
    const a = randInt(rand, 5, 30)
    const b = randInt(rand, 2, 6)
    const ans = a * (b + 1)
    return numItem(
      'multiple',
      `五年级植树${a}棵，六年级植树的棵数是五年级的${b}倍，两个年级一共植树多少棵？`,
      ans,
      '棵',
      `六年级植树 ${a} × ${b} = ${a * b}（棵），两个年级一共 ${a} + ${a * b} = ${ans}（棵）。`,
      { v: 2, a, b }
    )
  }
  if (v === 3) {
    const a = randInt(rand, 4, 25)
    const b = randInt(rand, 2, 8)
    const ans = a * (b - 1)
    return numItem(
      'multiple',
      `小红有${a}张邮票，小明的邮票张数是小红的${b}倍，小明比小红多多少张？`,
      ans,
      '张',
      `小明有 ${a} × ${b} = ${a * b}（张），比小红多 ${a * b} - ${a} = ${ans}（张）。`,
      { v: 3, a, b }
    )
  }
  const b = randInt(rand, 2, 8)
  const q = randInt(rand, 3, 15)
  const c = b * q
  return numItem(
    'multiple',
    `学校买来${c}个足球，是篮球个数的${b}倍，买来篮球多少个？`,
    q,
    '个',
    `已知一个数的几倍是多少，求这个数用除法：${c} ÷ ${b} = ${q}（个）。`,
    { v: 4, c, b }
  )
}

// 和差问题：较大数 =（和 + 差）÷ 2，较小数 =（和 - 差）÷ 2
function genSumdiff(rand) {
  const v = randInt(rand, 1, 3)
  if (v === 1) {
    const small = randInt(rand, 4, 30)
    const D = randInt(rand, 2, 15)
    const S = small * 2 + D
    const ans = (S + D) / 2
    return numItem(
      'sumdiff',
      `小明和小红一共有${S}本书，小明比小红多${D}本，小明有多少本书？`,
      ans,
      '本',
      `（和 + 差）÷ 2 = 较大数：（${S} + ${D}）÷ 2 = ${ans}（本）。`,
      { v: 1, S, D }
    )
  }
  if (v === 2) {
    const small = randInt(rand, 6, 30)
    const D = randInt(rand, 2, 15)
    const S = small * 2 + D
    const ans = (S - D) / 2
    return numItem(
      'sumdiff',
      `两筐苹果一共重${S}千克，甲筐比乙筐重${D}千克，乙筐重多少千克？`,
      ans,
      '千克',
      `（和 - 差）÷ 2 = 较小数：（${S} - ${D}）÷ 2 = ${ans}（千克）。`,
      { v: 2, S, D }
    )
  }
  const W = randInt(rand, 4, 20)
  const D = randInt(rand, 2, 10)
  const L = W + D
  const C = 2 * (L + W)
  return numItem(
    'sumdiff',
    `一个长方形的周长是${C}厘米，长比宽多${D}厘米，长是多少厘米？`,
    L,
    '厘米',
    `长与宽的和是周长的一半：${C} ÷ 2 = ${L + W}（厘米）；长 =（和 + 差）÷ 2 =（${L + W} + ${D}）÷ 2 = ${L}（厘米）。`,
    { v: 3, C, D }
  )
}

// 一半问题：连续取一半用倒推（每次剩多少就乘 2）
function genHalf(rand) {
  const v = randInt(rand, 1, 4)
  if (v === 1) {
    const r = randInt(rand, 2, 20)
    const ans = r * 4
    return numItem(
      'half',
      `一根绳子，第一次剪去全长的一半，第二次又剪去剩下的一半，最后还剩${r}米。这根绳子原来长多少米？`,
      ans,
      '米',
      `倒推：第二次剪之前有 ${r} × 2 = ${r * 2}（米），第一次剪之前有 ${r * 2} × 2 = ${ans}（米）。`,
      { v: 1, r }
    )
  }
  if (v === 2) {
    const r = randInt(rand, 2, 20)
    const ans = r * 4
    return numItem(
      'half',
      `小猴摘了一堆桃子，第一天吃了一半，第二天吃了剩下的一半，最后还剩${r}个。这堆桃子原来有多少个？`,
      ans,
      '个',
      `倒推：第二天吃之前有 ${r} × 2 = ${r * 2}（个），原来有 ${r * 2} × 2 = ${ans}（个）。`,
      { v: 2, r }
    )
  }
  if (v === 3) {
    const d = randInt(rand, 3, 20)
    const r = randInt(rand, 3, 30)
    const ans = (d + r) * 2
    return numItem(
      'half',
      `一本书，第一天看了全书的一半，第二天看了剩下的${d}页，最后还剩${r}页没看。这本书一共有多少页？`,
      ans,
      '页',
      `第一天看完后剩下 ${d} + ${r} = ${d + r}（页），全书有 ${d + r} × 2 = ${ans}（页）。`,
      { v: 3, d, r }
    )
  }
  const d = randInt(rand, 2, 15)
  const r = randInt(rand, 2, 25)
  const ans = (d + r) * 2
  return numItem(
    'half',
    `一根彩带，用去全长的一半多${d}米，还剩${r}米。这根彩带原来长多少米？`,
    ans,
    '米',
    `全长的一半是 ${d} + ${r} = ${d + r}（米），全长 ${d + r} × 2 = ${ans}（米）。`,
    { v: 4, d, r }
  )
}

// 返回问题：往返一次 = 去与回各走一遍；返回少用时间时总用时 = 去时 × 2 - 少用的时间
function genReturn(rand) {
  if (rand() < 0.5) {
    const d = randInt(rand, 3, 30) * 50
    const ans = d * 2
    return numItem(
      'return',
      `小明从家到学校要走${d}米，放学后沿原路返回。他上学和放学回家一共要走多少米？`,
      ans,
      '米',
      `上学走${d}米，返回再走${d}米，${d} + ${d} = ${ans}（米）。`,
      { v: 1, d }
    )
  }
  const t = randInt(rand, 20, 90)
  const k = randInt(rand, 3, 20)
  const ans = t * 2 - k
  return numItem(
    'return',
    `爸爸开车去姥姥家用了${t}分钟，返回时少用了${k}分钟。爸爸往返一共用了多少分钟？`,
    ans,
    '分钟',
    `返回用了 ${t} - ${k} = ${t - k}（分钟），往返一共 ${t} + ${t - k} = ${ans}（分钟）。`,
    { v: 2, t, k }
  )
}

// 给钱问题：带钱 - 用去 = 剩下；付钱 - 用去 = 找回；两人给钱求和
function genMoney(rand) {
  const v = randInt(rand, 1, 4)
  if (v === 1) {
    const a = randInt(rand, 10, 50)
    const b = randInt(rand, 2, a - 2)
    const ans = a - b
    return numItem(
      'money',
      `小明带了${a}元钱，买了一本${b}元的笔记本，还剩多少元？`,
      ans,
      '元',
      `${a} - ${b} = ${ans}（元）。`,
      { v: 1, a, b }
    )
  }
  if (v === 2) {
    const c = pickOne(rand, [10, 20, 50])
    const b = randInt(rand, 2, c - 2)
    const ans = c - b
    return numItem(
      'money',
      `小红买一支钢笔用了${b}元，付给营业员${c}元，应找回多少元？`,
      ans,
      '元',
      `付的钱减去用去的钱：${c} - ${b} = ${ans}（元）。`,
      { v: 2, c, b }
    )
  }
  if (v === 3) {
    const a = randInt(rand, 5, 30)
    const b = randInt(rand, 5, 30)
    const ans = a + b
    return numItem(
      'money',
      `妈妈给小明${a}元，爸爸又给他${b}元，小明现在一共有多少元？`,
      ans,
      '元',
      `${a} + ${b} = ${ans}（元）。`,
      { v: 3, a, b }
    )
  }
  const a = randInt(rand, 10, 40)
  const b = randInt(rand, 2, a - 3)
  const ans = a - b
  return numItem(
    'money',
    `小明有${a}元，比小红多${b}元，小红有多少元？`,
    ans,
    '元',
    `小红的钱比小明少${b}元：${a} - ${b} = ${ans}（元）。`,
    { v: 4, a, b }
  )
}

// 买菜问题：单价 × 数量 = 总价；两种菜分别求总价后相加
function genGroceries(rand) {
  const v = randInt(rand, 1, 3)
  if (v === 1) {
    const a = pickOne(rand, [2, 3, 4, 5, 6, 7, 8])
    const b = randInt(rand, 2, 8)
    const ans = a * b
    return numItem(
      'groceries',
      `白菜每千克${a}元，妈妈买了${b}千克，一共要付多少元？`,
      ans,
      '元',
      `单价 × 数量 = 总价：${a} × ${b} = ${ans}（元）。`,
      { v: 1, a, b }
    )
  }
  if (v === 2) {
    const a = randInt(rand, 3, 8)
    const b = randInt(rand, 2, 5)
    const c = randInt(rand, 4, 10)
    const d = randInt(rand, 2, 5)
    const ans = a * b + c * d
    return numItem(
      'groceries',
      `黄瓜每千克${a}元，妈妈买了${b}千克；西红柿每千克${c}元，买了${d}千克。妈妈一共要付多少元？`,
      ans,
      '元',
      `黄瓜 ${a} × ${b} = ${a * b}（元），西红柿 ${c} × ${d} = ${c * d}（元），一共 ${a * b} + ${c * d} = ${ans}（元）。`,
      { v: 2, a, b, c, d }
    )
  }
  const a = randInt(rand, 2, 6)
  const b = randInt(rand, 2, 5)
  const cost = a * b
  const rest = randInt(rand, 1, 20)
  const m = cost + rest
  return numItem(
    'groceries',
    `妈妈带了${m}元钱去买菜，买了${b}千克每千克${a}元的白菜，还剩多少元？`,
    rest,
    '元',
    `买菜用去 ${a} × ${b} = ${cost}（元），还剩 ${m} - ${cost} = ${rest}（元）。`,
    { v: 3, m, a, b }
  )
}

// ---------------- 经典模型类 ----------------

// 盈亏问题：把若干物分给若干人，盈（多）与亏（少）之和 ÷ 两次每人分得之差 = 人数
function genProfit(rand) {
  const x = randInt(rand, 3, 12)
  const a = randInt(rand, 2, 4)
  const diff = randInt(rand, 1, 2)
  const b = a + diff
  if (rand() < 0.5) {
    const e = randInt(rand, 1, diff * x - 1)
    const f = diff * x - e
    return numItem(
      'profit',
      `老师给同学们分铅笔。如果每人分${a}支，就多出${e}支；如果每人分${b}支，就少${f}支。一共有多少名同学？`,
      x,
      '名',
      `每人多分 ${b} - ${a} = ${diff}（支），一共要多分 ${e} + ${f} = ${e + f}（支），同学人数 ${e + f} ÷ ${diff} = ${x}（名）。`,
      { v: 1, a, b, e, f }
    )
  }
  const g = randInt(rand, 1, 5)
  const e = g + diff * x
  return numItem(
    'profit',
    `老师给同学们分苹果。如果每人分${a}个，就多出${e}个；如果每人分${b}个，就多出${g}个。一共有多少名同学？`,
    x,
    '名',
    `每人多分 ${b} - ${a} = ${diff}（个），多出的苹果少了 ${e} - ${g} = ${diff * x}（个），同学人数 ${diff * x} ÷ ${diff} = ${x}（名）。`,
    { v: 2, a, b, e, g }
  )
}

// 鸡兔同笼：假设全是鸡（或全是摩托车），先求差再除以每只脚数之差
function genChicken(rand) {
  const v = randInt(rand, 1, 3)
  if (v === 1) {
    const rabbit = randInt(rand, 2, 15)
    const chicken = randInt(rand, 2, 20)
    const heads = rabbit + chicken
    const legs = chicken * 2 + rabbit * 4
    return {
      kind: 'chicken',
      text: `笼子里有若干只鸡和兔，从上面数有${heads}个头，从下面数有${legs}只脚。笼子里鸡和兔各有多少只？`,
      answerText: `鸡${chicken}只，兔${rabbit}只`,
      answerValue: { a: chicken, b: rabbit },
      solution: `假设全是鸡，脚有 ${heads} × 2 = ${heads * 2}（只），少了 ${legs} - ${heads * 2} = ${legs - heads * 2}（只）；兔有 ${legs - heads * 2} ÷ 2 = ${rabbit}（只），鸡有 ${heads} - ${rabbit} = ${chicken}（只）。`,
      facts: { v: 1, heads, legs },
    }
  }
  if (v === 2) {
    const car = randInt(rand, 2, 15)
    const moto = randInt(rand, 2, 20)
    const heads = car + moto
    const wheels = car * 4 + moto * 2
    return {
      kind: 'chicken',
      text: `停车场里停着汽车和摩托车共${heads}辆，一共有${wheels}个轮子。汽车和摩托车各有多少辆？`,
      answerText: `汽车${car}辆，摩托车${moto}辆`,
      answerValue: { a: car, b: moto },
      solution: `假设全是摩托车，轮子有 ${heads} × 2 = ${heads * 2}（个），少了 ${wheels} - ${heads * 2} = ${wheels - heads * 2}（个）；汽车有 ${wheels - heads * 2} ÷ 2 = ${car}（辆），摩托车有 ${heads} - ${car} = ${moto}（辆）。`,
      facts: { v: 2, heads, wheels },
    }
  }
  const turtle = randInt(rand, 2, 15)
  const crane = randInt(rand, 2, 20)
  const heads = turtle + crane
  const legs = turtle * 4 + crane * 2
  return {
    kind: 'chicken',
    text: `池塘边有鹤和龟共${heads}只，数一数一共有${legs}条腿。鹤和龟各有多少只？`,
    answerText: `鹤${crane}只，龟${turtle}只`,
    answerValue: { a: crane, b: turtle },
    solution: `假设全是鹤，腿有 ${heads} × 2 = ${heads * 2}（条），少了 ${legs} - ${heads * 2} = ${legs - heads * 2}（条）；龟有 ${legs - heads * 2} ÷ 2 = ${turtle}（只），鹤有 ${heads} - ${turtle} = ${crane}（只）。`,
    facts: { v: 3, heads, legs },
  }
}

// 牛吃草：枚举满足「整数生长量 + 整数天数」的参数组合，抽题时直接从题池里取
let cowPoolCache = null
function cowPool() {
  if (cowPoolCache) return cowPoolCache
  const pool = []
  for (let d1 = 2; d1 <= 6; d1 += 1) {
    for (let d2 = d1 + 1; d2 <= 10; d2 += 1) {
      for (let n1 = 4; n1 <= 15; n1 += 1) {
        for (let n2 = 2; n2 < n1; n2 += 1) {
          const g = (n2 * d2 - n1 * d1) / (d2 - d1)
          if (!Number.isInteger(g) || g <= 0 || g >= n2) continue
          const G = (n1 - g) * d1
          if (G <= 0) continue
          for (let n3 = g + 1; n3 <= 20; n3 += 1) {
            if (n3 === n1 || n3 === n2 || n3 - g <= 0) continue
            if (G % (n3 - g) !== 0) continue
            const d3 = G / (n3 - g)
            if (d3 < 1 || d3 === d1 || d3 === d2) continue
            pool.push({ n1, d1, n2, d2, n3, d3, g, G })
          }
        }
      }
    }
  }
  cowPoolCache = pool
  return pool
}

function genCow(rand) {
  const p = pickOne(rand, cowPool())
  return {
    kind: 'cow',
    text: `一片草地，草每天匀速生长。这片草地可供${p.n1}头牛吃${p.d1}天，或者可供${p.n2}头牛吃${p.d2}天。那么可供${p.n3}头牛吃多少天？`,
    answerText: `${p.d3} 天`,
    answerValue: p.d3,
    solution: `设每头牛每天吃1份草。草每天新长：（${p.n2} × ${p.d2} - ${p.n1} × ${p.d1}）÷（${p.d2} - ${p.d1}） = ${p.g}（份）；原有草量：（${p.n1} - ${p.g}）× ${p.d1} = ${p.G}（份）；${p.n3}头牛每天吃掉原有草的 ${p.n3} - ${p.g} = ${p.n3 - p.g}（份），可以吃 ${p.G} ÷ ${p.n3 - p.g} = ${p.d3}（天）。`,
    facts: { n1: p.n1, d1: p.d1, n2: p.n2, d2: p.d2, n3: p.n3 },
  }
}

// ---------------- 组数 ----------------
function shufflePick(rand, arr, k) {
  const copy = arr.slice()
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy.slice(0, k)
}

const NONZERO_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9]

// 组数问题：数字卡片组没有重复数字的两位数 / 三位数（含 0 时首位不能是 0）
function genGrouping(rand) {
  const v = randInt(rand, 1, 5)
  if (v === 1) {
    const digits = shufflePick(rand, NONZERO_DIGITS, 3)
    return numItem(
      'grouping',
      `用数字卡片${digits.join('、')}组成没有重复数字的三位数，一共可以组成多少个？`,
      6,
      '个',
      `百位有 3 种选法，十位有 2 种选法，个位剩 1 种：3 × 2 × 1 = 6（个）。`,
      { v: 1, digits, len: 3 }
    )
  }
  if (v === 2) {
    const [a, b] = shufflePick(rand, NONZERO_DIGITS, 2)
    return numItem(
      'grouping',
      `用数字卡片0、${a}、${b}组成没有重复数字的三位数，一共可以组成多少个？`,
      4,
      '个',
      `百位不能是 0，有 2 种选法；十位有 2 种选法，个位剩 1 种：2 × 2 × 1 = 4（个）。`,
      { v: 2, digits: [0, a, b], len: 3 }
    )
  }
  if (v === 3) {
    const [a, b, c] = shufflePick(rand, NONZERO_DIGITS, 3)
    return numItem(
      'grouping',
      `用数字卡片0、${a}、${b}、${c}组成没有重复数字的两位数，一共可以组成多少个？`,
      9,
      '个',
      `十位不能是 0，有 3 种选法；个位从剩下的 3 张卡片中选，有 3 种选法：3 × 3 = 9（个）。`,
      { v: 3, digits: [0, a, b, c], len: 2 }
    )
  }
  if (v === 4) {
    const digits = shufflePick(rand, NONZERO_DIGITS, 3)
    return numItem(
      'grouping',
      `用数字卡片${digits.join('、')}组成没有重复数字的两位数，一共可以组成多少个？`,
      6,
      '个',
      `十位有 3 种选法，个位有 2 种选法：3 × 2 = 6（个）。`,
      { v: 4, digits, len: 2 }
    )
  }
  const digits = shufflePick(rand, NONZERO_DIGITS, 4)
  return numItem(
    'grouping',
    `用数字卡片${digits.join('、')}组成没有重复数字的三位数，一共可以组成多少个？`,
    24,
    '个',
    `百位有 4 种选法，十位有 3 种选法，个位有 2 种选法：4 × 3 × 2 = 24（个）。`,
    { v: 5, digits, len: 3 }
  )
}

const generators = {
  queue: genQueue,
  gap: genGap,
  tree: genTree,
  stairs: genStairs,
  rope: genRope,
  overlap: genOverlap,
  inclusion: genInclusion,
  age: genAge,
  multiple: genMultiple,
  sumdiff: genSumdiff,
  half: genHalf,
  return: genReturn,
  money: genMoney,
  groceries: genGroceries,
  profit: genProfit,
  chicken: genChicken,
  cow: genCow,
  grouping: genGrouping,
}

// 单道题最多重试次数：题池远大于单套上限 100，重试 5000 次仍凑不出新题的概率可忽略
const MAX_ATTEMPTS = 5000

/**
 * 生成一套应用题。
 * @param {{ kind?: string, count?: number, seed?: number, grade?: number }} options
 *   kind = 18 个分类之一，或 'mix'（混合生成，每道题随机抽类型）
 *   grade = 0 不限年级（全部 18 类、不限数字）；1–6 按年级限题型与数字上限（见 data/word-grade.js）
 * @returns {{ problems: Array<object>, uniqueCount: number }}
 */
export function generateWordProblems({ kind = WORD_MIX, count = 20, seed = 1, grade = 0 } = {}) {
  const g = Number.isInteger(Number(grade)) && Number(grade) >= 1 && Number(grade) <= 6 ? Number(grade) : 0
  const pool = wordKindsForGrade(g) || wordProblemTypeValues
  const effectiveKind =
    kind !== WORD_MIX && pool.includes(kind) ? kind : WORD_MIX
  const rand = mulberry32(hashStr(g ? `word|${g}|${effectiveKind}|${seed}` : `word|${effectiveKind}|${seed}`))
  const seen = new Set()
  const problems = []

  for (let i = 0; i < count; i += 1) {
    let picked = null
    for (let attempt = 0; attempt < MAX_ATTEMPTS && !picked; attempt += 1) {
      const k =
        effectiveKind === WORD_MIX
          ? pool[Math.floor(rand() * pool.length)]
          : effectiveKind
      const tpl = generators[k](rand)
      // 按年级限制数字：题面数字与答案超过上限的题直接弃用（重试直到凑齐或达到上限）
      if (!wordFitsCap(tpl, g)) continue
      const key = `${k}|${tpl.text}`
      if (seen.has(key)) continue
      seen.add(key)
      picked = { ...tpl, kind: k }
    }
    // 理论上不会走到这里（各分类参数空间均大于单套 100 题、且年级池足够）；兜底保证题量
    if (!picked) {
      const k = effectiveKind === WORD_MIX ? pool[0] : effectiveKind
      picked = { ...generators[k](rand), kind: k }
    }
    const guide = wordGuide(picked)
    problems.push({
      no: i + 1,
      ...picked,
      idea: guide ? guide.idea : '',
      steps: guide ? guide.steps : [],
      figure: wordFigure(picked),
    })
  }

  const uniqueCount = new Set(problems.map((p) => `${p.kind}|${p.text}`)).size
  return { problems, uniqueCount }
}
