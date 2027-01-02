// 数学题库生成器的公共工具：干扰项、选择题组装、应用题模板辅助。

import { choice, randInt, shuffle } from './utils.mjs'

// 统一保留两位小数，避免 3.14 × r² × h 之类运算产生 251.20000000000002 的浮点尾数
export function fmtNum(v) {
  return String(Math.round(Number(v) * 100) / 100)
}

export function numDistractors(ans, rand, deltas = [1, -1, 2, -2, 10, -10, 3, -3, 5, -5], min = -Infinity) {
  const right = fmtNum(ans)
  // 强制数值相加，防止误传字符串数组时出现 "9" + "10" = "910" 的拼接
  return deltas.map((d) => fmtNum(ans + Number(d))).filter((v) => v !== right && Number(v) >= min)
}

export function numChoice(correct, rand, deltas) {
  return choice(fmtNum(correct), numDistractors(Number(correct), rand, deltas), rand)
}

// 生成一道「四选一」数值题：stem 由 fn 给出，correct 为数值
export function makeNumChoice({ rand, stemFn, correct, knowledge, difficulty, analysis, deltas, min = -Infinity }) {
  const right = fmtNum(correct)
  const c = choice(right, numDistractors(Number(correct), rand, deltas, min), rand)
  if (!c) return null
  return {
    type: '选择题',
    difficulty,
    knowledge,
    stem: stemFn(),
    options: c.options,
    answer: c.answer,
    analysis: `${analysis}所以答案是 ${right}，选 ${c.answer}。`,
  }
}

// 选项围绕小数值（保留 1–2 位小数）
export function decChoice(correct, rand, step = 0.1) {
  const base = Math.round(Number(correct) * 100) / 100
  const ds = [step, -step, step * 2, -step * 2, step * 10, -step * 10, 0.5, -0.5]
  const pool = []
  for (const d of ds) {
    const v = Math.round((base + d) * 100) / 100
    if (v !== base && v >= 0) pool.push(String(v))
  }
  return choice(String(base), pool, rand)
}

// 情境库：应用题人名、物品、场所，保证题干多样
export const NAMES = ['小明', '小红', '小刚', '丽丽', '乐乐', '天天', '芳芳', '军军', '敏敏', '浩浩', '婷婷', '亮亮', '妞妞', '强强', '云云', '阳阳']
export const ITEMS = ['铅笔', '橡皮', '苹果', '练习本', '糖果', '橘子', '图书', '贴纸', '小棒', '积木', '鸡蛋', '面包', '气球', '彩笔', '桃子', '卡片']
export const PLACES = ['教室', '书架', '盒子', '书包', '篮子', '箱子', '抽屉', '柜台']

export function pickName(rand) {
  return NAMES[randInt(rand, 0, NAMES.length - 1)]
}
export function pickItem(rand) {
  return ITEMS[randInt(rand, 0, ITEMS.length - 1)]
}
export function pickPlace(rand) {
  return PLACES[randInt(rand, 0, PLACES.length - 1)]
}

// 把一组候选模板随机打乱后循环取用，保证题型内分布均衡
export function templatePicker(templates, rand) {
  const order = shuffle(templates.map((_, i) => i), rand)
  let pos = 0
  return function next() {
    const idx = order[pos % order.length]
    pos += 1
    return templates[idx]
  }
}

export function gReLU(val) {
  return Number(val.toFixed(2))
}

// ---------- 知识点标签规范化 ----------
// 「XX应用」并入主标签；同义小类与孤例并入单元级标签，保证筛选与统计口径一致。
// 应用顺序：先精确映射，再去「应用」后缀，归并结果必须仍通过教材对齐校验。
export const KNOWLEDGE_CANON = {
  '100 以内加法': '100 以内加减法',
  '100 以内减法': '100 以内加减法',
  '20 以内加法应用': '20 以内加减法',
  '加减混合应用': '20 以内加减法',
  '时间的换算': '时间换算',
  '四则混合运算': '混合运算',
  '乘法分配律': '乘法运算定律',
  '乘法结合律': '乘法运算定律',
  '百分数与折扣': '百分数',
  '比': '比与比例',
  '化简比': '比与比例',
  '按比分配': '比与比例',
  '解比例': '比与比例',
  '圆的周长': '圆的周长与面积',
  '圆的面积': '圆的周长与面积',
}

export function normalizeKnowledge(k) {
  // 迭代到不动点：「XX折扣应用」需先去「应用」再查映射（百分数与折扣应用 → 折扣 → 百分数）
  let cur = k
  for (;;) {
    const next = KNOWLEDGE_CANON[cur] ?? (cur.endsWith('应用') ? cur.slice(0, -2) : cur)
    if (next === cur) return cur
    cur = next
  }
}

// ---------- 题目元数据：易错提醒 + 数学思想方法 ----------
// 按规范知识点给出高频易错点，生成题注入 mistakeNote；无匹配的知识点不注入。
export const MISTAKE_NOTES = {
  '20 以内进位加法': '凑十时别忘了把分出去的数和剩下的数合起来，得数容易少加 1。',
  '20 以内退位减法': '破十法先算 10 减几，再把剩下的加上个位，别把两步的顺序弄反。',
  '20 以内加减法': '「比一个数大几」用加法，「小几」用减法，先圈出「大」还是「小」再列式。',
  '100 以内加减法': '相同数位要对齐，进位和退位容易漏写。',
  '100 以内数的认识': '十位上的数表示几个十，别把数位顺序看反了。',
  '人民币': '1 元 = 10 角，1 角 = 10 分；几元几角化成角时别忘了乘 10。',
  '位置': '上下、左右都是相对的，先想清楚「以谁为准」再判断。',
  '立体图形': '长方体和正方体都有 6 个面、12 条棱、8 个顶点，正方体的面都是正方形。',
  '分类与整理': '按同一个标准分类，每组物品不能重复也不能遗漏。',
  '表内乘法': '乘法是几个相同加数连加的简便算法，别和加法混淆。',
  '表内除法': '平均分用除法，先想清楚是把多少平均分成几份。',
  '有余数的除法': '余数一定要比除数小；用「进一法」还是「去尾法」要看实际情境。',
  '混合运算': '先乘除后加减，有小括号先算小括号里的。',
  '认识时间': '时针过了几就是几时多，分针走一大格是 5 分钟。',
  '时间换算': '1 时 = 60 分，满 60 分要向小时进 1。',
  '长度单位': '1 米 = 100 厘米，先统一单位再比较或计算。',
  '质量单位': '1 千克 = 1000 克，别把两个单位直接相加减。',
  '长方形周长': '周长是四条边长度的和 =（长 + 宽）× 2，别漏乘 2。',
  '正方形周长': '正方形四条边都相等，周长 = 边长 × 4。',
  '长方形面积': '面积 = 长 × 宽，单位是平方米、平方厘米，与周长单位不同。',
  '分数的初步认识': '分母表示平均分成几份，分子表示取几份，必须是平均分。',
  '分数的大小比较': '分母越大每份越小：分子相同看分母，分母大的反而小。',
  '小数的大小比较': '先比整数部分，再从高位到低位逐位比小数部分。',
  '小数加法': '小数点对齐再相加，得数末尾的 0 可以省略。',
  '小数点移动': '小数点向右移动一位扩大到原数的 10 倍，向左移动一位缩小到原数的十分之一。',
  '小数乘法': '先按整数乘法算，再看因数中一共有几位小数，就从右起点几位。',
  '小数除法': '商的小数点要和被除数的小数点对齐。',
  '简易方程': '解方程每一步都用等式的性质，两边同时加减乘除同一个数。',
  '加法运算定律': '凑整时要用加法交换律和结合律，别改变数的位置又忘了配对。',
  '乘法运算定律': '乘法分配律是 (a+b)×c = a×c + b×c，别和结合律混淆。',
  '平行四边形面积': '面积 = 底 × 高，底和高必须对应，别用邻边相乘。',
  '三角形面积': '面积 = 底 × 高 ÷ 2，最后一定要除以 2。',
  '三角形内角和': '三角形三个内角的和是 180°，与三角形的大小无关。',
  '梯形面积': '面积 =（上底 + 下底）× 高 ÷ 2，别只加一条底。',
  '多边形的面积': '组合图形先分割或添补成基本图形，再分别求面积。',
  '因数与倍数': '一个数最大的因数是它本身，最小的倍数也是它本身。',
  '最大公因数': '公因数中最大的一个；两个数成倍数关系时，小数就是最大公因数。',
  '质数与合数': '质数只有 1 和它本身两个因数；1 既不是质数也不是合数。',
  '分数乘法': '分子乘分子、分母乘分母，能约分的先约分再乘更简便。',
  '分数除法': '除以一个数等于乘它的倒数，「除号变乘号、除数翻过来」。',
  '分数的意义': '分母是几分数单位就是几分之一。',
  '圆的周长与面积': '周长 = πd = 2πr，面积 = πr²；别把直径当半径代入面积公式。',
  '百分数': '求一个数的百分之几用乘法；「增加百分之几」要先算多的部分。',
  '比与比例': '化简比用比的基本性质，比值是一个数；两数相除又叫两个数的比。',
  '负数': '负号表示比 0 小；负数比大小，绝对值大的反而小。',
  '圆柱的体积': '体积 = 底面积 × 高 = πr²h；容积要从容器的里面量。',
  '圆锥的体积': '圆锥体积 = 底面积 × 高 ÷ 3，别忘除以 3。',
  '平均数': '平均数 = 总数 ÷ 个数；平均数不代表每个数据都等于它。',
  '条形统计图': '先看 1 格代表多少，再看直条格数，别直接数格数当数量。',
  '折线统计图': '点表示数量的多少，线的升降表示增减变化。',
  '扇形统计图': '所有部分的百分比之和是 100%；不知道总量算不出具体数值。',
  '可能性': '数量多的摸到的可能性大；数量相同则可能性一样大。',
  '观察物体': '从不同方向看同一物体，看到的形状可能不同；先想站在哪一侧。',
  '图形的运动': '轴对称图形沿对称轴对折能完全重合；平移不改变形状和大小。',
  '万以内数的认识': '中间或末尾有 0 的读写是易错点，数位要对齐。',
  '用数对确定位置': '数对先列后行：（列，行），别把两个数弄反。',
}

// 数学思想方法映射（新课标核心素养关键词）
export const KNOWLEDGE_METHOD = {
  计算类: '转化思想',
  '图形与几何': '数形结合',
  应用类: '模型思想',
}

// 思想方法按知识点粗分类：优先精确匹配，再按关键词归类
const METHOD_RULES = [
  [/周长|面积|体积|图形|角|钟|位置|数对|观察|统计图|圆柱|圆锥|圆的|负数/, '数形结合'],
  [/加减|乘法|除法|进位|退位|连加|连减|混合|运算|凑|小数点|时间换算|长度|质量|人民币|百分|比/, '转化思想'],
  [/应用|平均|可能性|数据的收集|简易方程|分数的意义|因数|公因数|质数|找规律|可能性/, '模型思想'],
]

export function knowledgeMethod(k) {
  for (const [re, method] of METHOD_RULES) if (re.test(k)) return method
  return '分类讨论'
}

// 给题目注入 mistakeNote / method（数学题专用）
export function attachMeta(q) {
  const note = MISTAKE_NOTES[q.knowledge]
  return {
    ...q,
    ...(note ? { mistakeNote: note } : {}),
    method: knowledgeMethod(q.knowledge),
  }
}
