// 数学 4–6 年级题库生成器：按年级与题型提供参数化模板，保证计算与解析准确。

import { choice, randInt, shuffle } from './utils.mjs'
import { makeNumChoice, pickName, pickItem, fmtNum } from './math-common.mjs'
import { qBlank, qCalc, qWord, qJudge, qc } from './math-low.mjs'

// ---------- 四年级 ----------
const g4Choice = [
  (rand) => {
    const a = randInt(rand, 105, 899), b = randInt(rand, 11, 89)
    return qc(rand, `计算 ${a} × ${b} 的结果是（　　）。`, a * b,
      [a * b + a, a * b + b, a * b + 100, a * b - 10], '三位数乘两位数', 1,
      `用竖式计算：${a} × ${b} = ${a * b}。`)
  },
  (rand) => {
    const b = randInt(rand, 12, 45), q = randInt(rand, 12, 90)
    return qc(rand, `计算 ${b * q} ÷ ${b} 的结果是（　　）。`, q,
      [q + 10, Math.max(1, q - 10), q + 1, b], '除数是两位数的除法', 1,
      `从高位除起：${b * q} ÷ ${b} = ${q}。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9), b = randInt(rand, 11, 49)
    const ans = 25 * (4 + a)
    const c = choice(String(ans), [String(100 + a), String(100 + 25 * a + 25), String(25 * 4 + a), String(100 * a)], rand)
    if (!c) return null
    return {
      type: '选择题', difficulty: 2, knowledge: '乘法分配律',
      stem: `用简便方法计算：25 × (4 + ${a}) = （　　）。`,
      options: c.options, answer: c.answer,
      analysis: `用乘法分配律：25 × 4 + 25 × ${a} = 100 + ${25 * a} = ${ans}，选 ${c.answer}。`,
    }
  },
  (rand) => {
    const a = randInt(rand, 11, 89), b = randInt(rand, 2, 9)
    const c = choice(`${a}.${b}`, [`${b}.${a}`, `${a + 1}.${b}`, `${a}.${b + 1}`, `${a}.0${b}`], rand)
    if (!c) return null
    return {
      type: '选择题', difficulty: 2, knowledge: '小数的大小比较',
      stem: `下面各数中，与 ${a}.${b} 相等的是（　　）。`,
      options: c.options, answer: c.answer,
      analysis: `小数末尾添 0 或去 0，小数大小不变，所以 ${a}.${b} = ${a}.${b}0，选 ${c.answer}。`,
    }
  },
  (rand) => {
    const a = randInt(rand, 40, 120)
    return qc(rand, `一个三角形中两个内角分别是 ${randInt(rand, 25, 70)}° 和 ${randInt(rand, 35, 80)}°，第三个角最大可能是（　　）°。`,
      a, [180 - a, a + 10, Math.max(1, a - 10)], '三角形内角和', 2,
      `三角形内角和是 180°，先算两角之和再用 180° 减去即可。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9), b = randInt(rand, 2, 9)
    return qc(rand, `把 ${a}.${b} 的小数点向右移动两位，得到的数是（　　）。`, a * 100 + b * 10,
      [a * 10 + b, a * 1000 + b * 100, a + b / 10], '小数点移动', 2,
      `小数点向右移动两位，原数扩大到原来的 100 倍：${a}.${b} × 100 = ${a * 100 + b * 10}。`)
  },
]

const g4Blank = [
  (rand) => {
    const a = randInt(rand, 30, 80), b = randInt(rand, 40, 85)
    const c = 180 - a - b
    return qBlank(`一个三角形两个内角分别是 ${a}° 和 ${b}°，第三个内角是（　　）°。`, String(c),
      '三角形内角和', 2, `180° − ${a}° − ${b}° = ${c}°。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9)
    return qBlank(`${a}.5 扩大到原来的 10 倍是（　　）。`, String(a * 10 + 5), '小数点移动', 2,
      `小数点向右移动一位：${a}.5 × 10 = ${a * 10 + 5}。`)
  },
  (rand) => {
    const n = randInt(rand, 25, 75)
    return qBlank(`（　　） + ${n} = ${n} + 48，这里运用了加法（　　）律。`, '48；交换',
      '加法运算定律', 2, `加法交换律：a + b = b + a，所以括号里填 48，应用交换律。`)
  },
  (rand) => {
    const sides = randInt(rand, 3, 6)
    return qBlank(`等腰三角形的两个（　　）角相等；等边三角形每个内角都是 60°。`, '底',
      '三角形', 2, '等腰三角形两条腰所对的两个底角相等。')
  },
  (rand) => {
    const a = randInt(rand, 2, 9), b = randInt(rand, 2, 9)
    return qBlank(`25 × ${a * 4} = 25 × 4 × ${a} = 100 × ${a} = （　　）。`, String(100 * a),
      '乘法结合律', 2, `先把 25 × 4 凑成 100，再乘 ${a} 得 ${100 * a}。`)
  },
]

const g4Judge = [
  (rand) => {
    const ok = rand() > 0.5
    return qJudge('平行四边形具有稳定性，不容易变形。', '错', '平行四边形', 2,
      '平行四边形容易变形，具有不稳定性；三角形才具有稳定性。')
  },
  (rand) => {
    const a = randInt(rand, 35, 75), b = randInt(rand, 35, 75)
    const ok = rand() > 0.5
    const c = ok ? 180 - a - b : 180 - a - b + randInt(rand, 1, 5)
    return qJudge(`一个三角形两个角是 ${a}°、${b}°，第三个角是 ${c}°。`, ok ? '对' : '错',
      '三角形内角和', 2, `第三角应为 180° − ${a}° − ${b}° = ${180 - a - b}°，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9)
    const ok = rand() > 0.5
    const shown = ok ? a * 100 + 80 : a * 10
    return qJudge(`把 ${a}.8 的小数点向右移动两位，得到 ${shown}。`, ok ? '对' : '错', '小数点移动', 2,
      `小数点右移两位扩大 100 倍：${a}.8 × 100 = ${a * 100 + 80}，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const ok = rand() > 0.5
    return qJudge('所有的等边三角形都是锐角三角形。', '对', '三角形', 1,
      '等边三角形三个内角都是 60°，都小于 90°，所以一定是锐角三角形。')
  },
  (rand) => {
    const a = randInt(rand, 12, 60), b = randInt(rand, 12, 60)
    const ok = rand() > 0.5
    const shown = ok ? a + b : a * b
    return qJudge(`${a} + ${b} = ${b} + ${a}，结果是 ${shown}。`, ok ? '对' : '错',
      '加法运算定律', 1, `由加法交换律 ${a} + ${b} = ${b} + ${a} = ${a + b}，判断${ok ? '正确' : '错误'}。`)
  },
]

const g4Calc = [
  (rand) => {
    const a = randInt(rand, 105, 890), b = randInt(rand, 12, 89)
    return qCalc(`${a} × ${b} = ？`, String(a * b), '三位数乘两位数', 1,
      `竖式计算：先算 ${a} × ${b % 10}，再算 ${a} × ${Math.floor(b / 10)} × 10，相加得 ${a * b}。`)
  },
  (rand) => {
    const b = randInt(rand, 12, 48), q = randInt(rand, 12, 95)
    return qCalc(`${b * q} ÷ ${b} = ？`, String(q), '除数是两位数的除法', 1,
      `试商：${b} × ${q} = ${b * q}，所以商是 ${q}。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9), b = randInt(rand, 11, 49)
    return qCalc(`用简便方法计算：25 × (${a} × 4) + ${b}`, String(100 * a + b),
      '乘法运算定律', 2, `25 × 4 × ${a} = 100 × ${a} = ${100 * a}，再加 ${b} 得 ${100 * a + b}。`)
  },
  (rand) => {
    const a = randInt(rand, 10, 90), b = randInt(rand, 1, 9)
    const c = randInt(rand, 10, 90), d = randInt(rand, 1, 9)
    const sum = ((a * 10 + b) + (c * 10 + d)) / 10
    const fmt = (v) => String(Number(v.toFixed(1)))
    return qCalc(`${fmt(a + b / 10)} + ${fmt(c + d / 10)} = ？`, fmt(sum),
      '小数加法', 2, `小数点对齐相加：${b} + ${d} = ${b + d} 个十分之一，合计 ${fmt(sum)}。`)
  },
  (rand) => {
    const a = randInt(rand, 20, 90), b = randInt(rand, 2, 9)
    return qCalc(`${a * b} ÷ ${b} + ${a} = ？`, String(2 * a), '四则混合运算', 2,
      `先算除法 ${a * b} ÷ ${b} = ${a}，再算加法 ${a} + ${a} = ${2 * a}。`)
  },
]

const g4Word = [
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const a = randInt(rand, 105, 450), b = randInt(rand, 12, 45)
    return qWord(`学校买了 ${b} 箱${item}，每箱 ${a} 个，一共买了多少个${item}？`,
      `${a} × ${b} = ${a * b}（个）　答：一共买了 ${a * b} 个${item}。`,
      '三位数乘两位数应用', 2, `总数 = 每箱个数 × 箱数 = ${a} × ${b} = ${a * b}（个）。`)
  },
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const b = randInt(rand, 12, 40), q = randInt(rand, 15, 90)
    return qWord(`${name}把 ${b * q} 个${item}平均装进 ${b} 个盒子，每盒装多少个？`,
      `${b * q} ÷ ${b} = ${q}（个）　答：每盒装 ${q} 个。`,
      '除数是两位数的除法应用', 2, `平均分用除法：${b * q} ÷ ${b} = ${q}（个）。`)
  },
  (rand) => {
    const a = randInt(rand, 40, 80), b = randInt(rand, 35, 75)
    const c = 180 - a - b
    return qWord(`一个三角形花坛的两个内角分别是 ${a}° 和 ${b}°，第三个内角是多少度？`,
      `180° − ${a}° − ${b}° = ${c}°　答：第三个内角是 ${c}°。`,
      '三角形内角和应用', 2, `三角形内角和 180°，减去已知两角即得第三角 ${c}°。`)
  },
  (rand) => {
    const name = pickName(rand)
    const a = randInt(rand, 10, 60), b = randInt(rand, 1, 9)
    const c = randInt(rand, 10, 60), d = randInt(rand, 1, 9)
    const x = a + b / 10, y = c + d / 10, sum = x + y
    const fmt = (v) => String(Number(v.toFixed(1)))
    return qWord(`${name}买书花了 ${fmt(x)} 元，买本子花了 ${fmt(y)} 元，一共花了多少元？`,
      `${fmt(x)} + ${fmt(y)} = ${fmt(sum)}（元）　答：一共花了 ${fmt(sum)} 元。`,
      '小数加法应用', 2, `小数点对齐相加：${fmt(x)} + ${fmt(y)} = ${fmt(sum)}（元）。`)
  },
]

// ---------- 五年级 ----------
const g5Choice = [
  (rand) => {
    const a = randInt(rand, 12, 98) / 10, b = randInt(rand, 2, 9) / 10
    const prod = Math.round(a * 10) * Math.round(b * 10) / 100
    const c = choice(String(prod), [String(Math.round((a + b) * 100) / 100), String(Math.round(prod * 10) / 10), String(Math.round(prod * 100) / 100)], rand)
    if (!c) return null
    return {
      type: '选择题', difficulty: 2, knowledge: '小数乘法',
      stem: `计算 ${a.toFixed(1)} × ${b.toFixed(1)} 的结果是（　　）。`,
      options: c.options, answer: c.answer,
      analysis: `先按整数算 ${Math.round(a * 10)} × ${Math.round(b * 10)} = ${Math.round(a * 10) * Math.round(b * 10)}，因数中共有两位小数，所以结果是 ${prod}。`,
    }
  },
  (rand) => {
    const x = randInt(rand, 2, 15), k = randInt(rand, 2, 12), b = randInt(rand, 1, 30)
    return qc(rand, `方程 ${k}x + ${b} = ${k * x + b} 的解是（　　）。`, x,
      [x + 1, Math.max(1, x - 1), k, b], '简易方程', 2,
      `两边同减 ${b} 得 ${k}x = ${k * x}，再同除以 ${k} 得 x = ${x}。`)
  },
  (rand) => {
    const k = randInt(rand, 2, 9)
    const ans = k * 10
    const c = choice(String(ans), [String(ans + 5), String(ans + 2), String(ans + 3), String(k * 5)], rand)
    if (!c) return null
    return {
      type: '选择题', difficulty: 2, knowledge: '因数与倍数',
      stem: '下面哪个数既是 2 的倍数又是 5 的倍数？',
      options: c.options, answer: c.answer,
      analysis: `同时是 2 和 5 的倍数的数个位必须是 0，${ans} 符合条件，选 ${c.answer}。`,
    }
  },
  (rand) => {
    const a = randInt(rand, 4, 18), h = randInt(rand, 3, 12)
    return qc(rand, `一个平行四边形底 ${a} 厘米、高 ${h} 厘米，面积是（　　）平方厘米。`, a * h,
      [a * h / 2, (a + h) * 2, a + h], '平行四边形面积', 1,
      `平行四边形面积 = 底 × 高 = ${a} × ${h} = ${a * h}（平方厘米）。`)
  },
  (rand) => {
    const b = randInt(rand, 4, 16), h = randInt(rand, 3, 12)
    return qc(rand, `一个三角形底 ${b} 分米、高 ${h} 分米，面积是（　　）平方分米。`, b * h / 2,
      [b * h, b + h, (b + h) * 2], '三角形面积', 2,
      `三角形面积 = 底 × 高 ÷ 2 = ${b} × ${h} ÷ 2 = ${b * h / 2}（平方分米）。`)
  },
  (rand) => {
    const col = randInt(rand, 2, 8), row = randInt(rand, 2, 8)
    return qc(rand, `数对（${col}，${row}）表示第（　　）列第 ${row} 行。`, col,
      [row, col + 1, Math.max(1, col - 1)], '用数对确定位置', 1,
      `数对先写列、再写行，所以（${col}，${row}）表示第 ${col} 列第 ${row} 行。`)
  },
]

const g5Blank = [
  (rand) => {
    const a = randInt(rand, 4, 18), h = randInt(rand, 3, 12)
    return qBlank(`一个三角形底 ${a} 厘米、高 ${h} 厘米，面积是（　　）平方厘米。`, `${a * h / 2}`,
      '三角形面积', 1, `${a} × ${h} ÷ 2 = ${a * h / 2}（平方厘米）。`)
  },
  (rand) => {
    const a = randInt(rand, 3, 12), b = randInt(rand, 2, 10), h = randInt(rand, 3, 10)
    return qBlank(`梯形上底 ${a} 米、下底 ${b + a} 米、高 ${h} 米，面积是（　　）平方米。`, `${(a + a + b) * h / 2}`,
      '梯形面积', 2, `（上底 + 下底）× 高 ÷ 2 =（${a} + ${a + b}）× ${h} ÷ 2 = ${(a + a + b) * h / 2}。`)
  },
  (rand) => {
    const x = randInt(rand, 2, 12), k = randInt(rand, 2, 9)
    return qBlank(`解方程：${k}x = ${k * x}，x = （　　）。`, String(x), '简易方程', 1,
      `等式两边同除以 ${k}：x = ${k * x} ÷ ${k} = ${x}。`)
  },
  (rand) => {
    const a = randInt(rand, 12, 60), b = randInt(rand, 12, 60)
    const d = (function gcd(x, y) { while (y) { [x, y] = [y, x % y] } return x })(a, b)
    return qBlank(`${a} 和 ${b} 的最大公因数是（　　）。`, String(d), '最大公因数', 2,
      `用短除法或辗转相除可得最大公因数为 ${d}。`)
  },
  (rand) => {
    const n = randInt(rand, 20, 99)
    const isPrime = (function (v) { for (let i = 2; i * i <= v; i += 1) if (v % i === 0) return false; return v > 1 })(n)
    return qBlank(`${n} 是（　　）数（填「质」或「合」）。`, isPrime ? '质' : '合', '质数与合数', 2,
      isPrime ? `${n} 只有 1 和它本身两个因数，是质数。` : `${n} 除了 1 和本身还有其他因数，是合数。`)
  },
]

const g5Judge = [
  (rand) => {
    const ok = rand() > 0.5
    return qJudge('所有的奇数都是质数。', '错', '质数与合数', 2,
      '9、15、21 都是奇数，但能被 3 整除，是合数；1 也是奇数但既不是质数也不是合数。')
  },
  (rand) => {
    const a = randInt(rand, 4, 16), h = randInt(rand, 3, 12)
    const ok = rand() > 0.5
    const shown = ok ? a * h / 2 : a * h
    return qJudge(`底 ${a} 厘米、高 ${h} 厘米的三角形面积是 ${shown} 平方厘米。`, ok ? '对' : '错',
      '三角形面积', 2, `三角形面积 = ${a} × ${h} ÷ 2 = ${a * h / 2} 平方厘米，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const x = randInt(rand, 2, 12), k = randInt(rand, 2, 9)
    const ok = rand() > 0.5
    const claim = ok ? x : x + 1
    return qJudge(`方程 ${k}x = ${k * x} 的解是 x = ${claim}。`, ok ? '对' : '错', '简易方程', 1,
      `两边同除以 ${k} 得 x = ${x}，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const ok = rand() > 0.5
    return qJudge('平行四边形面积等于底乘高。', '对', '平行四边形面积', 1,
      '把平行四边形沿高剪拼可转化成长方形，面积 = 底 × 高，判断正确。')
  },
  (rand) => {
    const ok = rand() > 0.5
    return qJudge('两个数的最大公因数一定小于这两个数。', '错', '最大公因数', 2,
      '若小数是大数的因数，如 6 和 12 的最大公因数就是 6，等于其中较小的数。')
  },
]

const g5Calc = [
  (rand) => {
    let a = randInt(rand, 12, 98), b = randInt(rand, 11, 95)
    while (a % 10 === 0) a = randInt(rand, 12, 98)
    while (b % 10 === 0) b = randInt(rand, 11, 95)
    const fmt = (v) => String(Number(v.toFixed(2)))
    return qCalc(`${a / 10} × ${b / 10} = ？`, fmt(a * b / 100),
      '小数乘法', 2, `${a} × ${b} = ${a * b}，两因数共两位小数，积为 ${fmt(a * b / 100)}。`)
  },
  (rand) => {
    const b = randInt(rand, 2, 9) * 10, q = randInt(rand, 12, 98)
    return qCalc(`${(b * q / 10).toFixed(1)} ÷ ${(b / 10).toFixed(1)} = ？`, String(q),
      '小数除法', 2, `被除数和除数同时扩大 10 倍，转化为 ${b * q} ÷ ${b} = ${q}。`)
  },
  (rand) => {
    const x = randInt(rand, 2, 15), k = randInt(rand, 2, 12), b = randInt(rand, 1, 30)
    return qCalc(`解方程：${k}x + ${b} = ${k * x + b}`, `x = ${x}`, '简易方程', 2,
      `两边同减 ${b} 得 ${k}x = ${k * x}，再同除以 ${k} 得 x = ${x}。`)
  },
  (rand) => {
    const a = randInt(rand, 4, 18), h = randInt(rand, 2, 12) * 2
    return qCalc(`计算三角形面积：底 ${a} cm，高 ${h} cm`, `${a * h / 2} 平方厘米`,
      '三角形面积', 1, `${a} × ${h} ÷ 2 = ${a * h / 2}（平方厘米）。`)
  },
  (rand) => {
    const a = randInt(rand, 12, 60), b = randInt(rand, 12, 60)
    const d = (function gcd(x, y) { while (y) { [x, y] = [y, x % y] } return x })(a, b)
    return qCalc(`求 ${a} 和 ${b} 的最大公因数`, String(d), '最大公因数', 2,
      `用短除法或辗转相除法求得最大公因数是 ${d}。`)
  },
]

const g5Word = [
  (rand) => {
    const a = randInt(rand, 5, 20), h = randInt(rand, 4, 14)
    return qWord(`一块平行四边形草地底 ${a} 米、高 ${h} 米，面积是多少平方米？`,
      `${a} × ${h} = ${a * h}（平方米）　答：面积是 ${a * h} 平方米。`,
      '平行四边形面积应用', 2, `面积 = 底 × 高 = ${a} × ${h} = ${a * h}（平方米）。`)
  },
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const price = randInt(rand, 12, 48), n = randInt(rand, 3, 12)
    return qWord(`${name}买了 ${n} 份${item}，每份 ${price}.5 元，一共需要多少元？`,
      `${price}.5 × ${n} = ${(price * 10 + 5) * n / 10} 元　答：一共需要 ${(price * 10 + 5) * n / 10} 元。`,
      '小数乘法应用', 2, `总价 = 单价 × 数量 = ${price}.5 × ${n} = ${(price * 10 + 5) * n / 10}（元）。`)
  },
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const x = randInt(rand, 5, 40), more = randInt(rand, 3, 20)
    return qWord(`${name}原有 ${x} 个${item}，妈妈又买来 ${more} 个后一共有 ${x + more} 个。求原来有多少个${item}，设原来有 x 个，列方程并求解。`,
      `x + ${more} = ${x + more}　x = ${x}　答：原来有 ${x} 个${item}。`,
      '简易方程应用', 2, `设原来有 x 个，依题意 x + ${more} = ${x + more}，解得 x = ${x}。`)
  },
  (rand) => {
    const a = randInt(rand, 3, 12), b = randInt(rand, 2, 10), h = randInt(rand, 4, 12)
    return qWord(`一块梯形菜地，上底 ${a} 米、下底 ${a + b} 米、高 ${h} 米，面积是多少平方米？`,
      `（${a} + ${a + b}）× ${h} ÷ 2 = ${(2 * a + b) * h / 2}（平方米）　答：面积是 ${(2 * a + b) * h / 2} 平方米。`,
      '梯形面积应用', 2, `梯形面积 =（上底 + 下底）× 高 ÷ 2 =（${a} + ${a + b}）× ${h} ÷ 2。`)
  },
]

// ---------- 六年级 ----------
const g6Choice = [
  (rand) => {
    const d = randInt(rand, 2, 9), m = randInt(rand, 2, 9), n = d * m, a = randInt(rand, 1, d - 1)
    const val = m * a
    return qc(rand, `计算 ${n} × ${a}/${d} 的结果是（　　）。`, val,
      [a * d, m + a, val + 1, val + m], '分数乘法', 2,
      `${n} ÷ ${d} = ${m}，所以 ${n} × ${a}/${d} = ${m} × ${a} = ${val}。`)
  },
  (rand) => {
    const price = randInt(rand, 5, 50) * 20, rate = randInt(rand, 6, 9) * 10
    return qc(rand, `标价 ${price} 元的商品打${rate / 10}折，售价是（　　）元。`, price * rate / 100,
      [price - rate, price * (100 - rate) / 100, price + rate], '百分数与折扣', 2,
      `打${rate / 10}折就是按原价的 ${rate}% 出售：${price} × ${rate}% = ${price * rate / 100}（元）。`)
  },
  (rand) => {
    const r = randInt(rand, 2, 10)
    return qc(rand, `一个圆的半径是 ${r} 厘米，周长是（　　）厘米。（π 取 3.14）`, Math.round(2 * 3.14 * r * 100) / 100,
      [Math.round(3.14 * r * r * 100) / 100, Math.round(3.14 * r * 100) / 100, Math.round(6.28 * r * 100) / 100 + 1],
      '圆的周长', 2, `C = 2πr = 2 × 3.14 × ${r} = ${Math.round(2 * 3.14 * r * 100) / 100}（厘米）。`)
  },
  (rand) => {
    const r = randInt(rand, 2, 9), h = randInt(rand, 3, 12)
    return qc(rand, `一个圆柱底面半径 ${r} 分米、高 ${h} 分米，体积是（　　）立方分米。（π 取 3.14）`,
      Math.round(3.14 * r * r * h * 100) / 100,
      [Math.round(2 * 3.14 * r * h * 100) / 100, Math.round(3.14 * r * h * 100) / 100, Math.round(3.14 * r * r * h * 100) / 100 + 10],
      '圆柱的体积', 3, `V = πr²h = 3.14 × ${r}² × ${h} = ${Math.round(3.14 * r * r * h * 100) / 100}（立方分米）。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9), t = randInt(rand, 2, 9), b = a * t
    return qc(rand, `如果 3 : ${a} = x : ${b}，那么 x = （　　）。`, 3 * t,
      [3 * a, a * t, 3 * t + 1, Math.max(1, 3 * t - 1)],
      '解比例', 2, `内项之积等于外项之积：${a}x = 3 × ${b} = ${3 * b}，所以 x = ${3 * b} ÷ ${a} = ${3 * t}。`)
  },
  (rand) => {
    const t = randInt(rand, 2, 9)
    // qc 第 4 参数是相对正确答案的增量；-t + [2t, t, -1, 1] 得到 [t, 0, -t-1, -t+1] 作为规范干扰项
    return qc(rand, `零下 ${t}℃ 用负数表示为（　　）℃。`, -t,
      [2 * t, t, -1, 1], '负数', 1, `零下温度记为负，零下 ${t}℃ 记作 −${t}℃。`)
  },
]

const g6Blank = [
  (rand) => {
    const r = randInt(rand, 2, 10)
    return qBlank(`一个圆的半径是 ${r} 厘米，面积是（　　）平方厘米。（π 取 3.14）`,
      `${Math.round(3.14 * r * r * 100) / 100}`, '圆的面积', 2,
      `S = πr² = 3.14 × ${r}² = ${Math.round(3.14 * r * r * 100) / 100}（平方厘米）。`)
  },
  (rand) => {
    const p = randInt(rand, 10, 90)
    return qBlank(`${p}% 化成小数是（　　）。`, `${p / 100}`, '百分数', 1,
      `百分数化小数，去掉百分号并把小数点向左移两位：${p}% = ${p / 100}。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9), b = randInt(rand, 2, 9)
    return qBlank(`把 ${a} : ${b} 化成最简整数比是（　　）。`,
      (function () { const g = (function (x, y) { while (y) { [x, y] = [y, x % y] } return x })(a, b); return `${a / g}:${b / g}` })(),
      '化简比', 2, `前项和后项同时除以最大公因数，化成最简整数比。`)
  },
  (rand) => {
    const r = randInt(rand, 1, 8), h = randInt(rand, 3, 12)
    return qBlank(`一个圆锥底面半径 ${r} 厘米、高 ${h} 厘米，体积是（　　）立方厘米。（π 取 3.14，保留两位小数）`,
      `${Math.round(3.14 * r * r * h / 3 * 100) / 100}`, '圆锥的体积', 3,
      `V = 1/3 πr²h = 3.14 × ${r}² × ${h} ÷ 3 ≈ ${Math.round(3.14 * r * r * h / 3 * 100) / 100}（立方厘米）。`)
  },
  (rand) => {
    const t = randInt(rand, 2, 12)
    return qBlank(`比 0 低 ${t}℃ 的温度记作（　　）℃。`, `−${t}`, '负数', 1,
      `以 0℃ 为基准，低于 0℃ 记负数：−${t}℃。`)
  },
]

const g6Judge = [
  (rand) => {
    const r = randInt(rand, 2, 20)
    const ok = rand() > 0.5
    const right = Math.round(2 * 3.14 * r * 100) / 100
    let wrong = randInt(rand, 1, 4) === 1 ? Math.round(3.14 * r * r * 100) / 100 : Math.round(right + randInt(rand, 1, 5))
    if (wrong === right) wrong = Math.round(right + 1)
    const claim = ok ? right : wrong
    return qJudge(`半径 ${r} 厘米的圆，周长是 ${claim} 厘米。（π 取 3.14）`, ok ? '对' : '错',
      '圆的周长', 2, `C = 2πr = 2 × 3.14 × ${r} = ${fmtNum(2 * 3.14 * r)} 厘米，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const r = randInt(rand, 2, 15)
    const ok = rand() > 0.5
    const claim = ok ? Math.round(3.14 * r * r * 100) / 100 : Math.round(2 * 3.14 * r * 100) / 100
    return qJudge(`半径 ${r} 厘米的圆，面积是 ${claim} 平方厘米。（π 取 3.14）`, ok ? '对' : '错',
      '圆的面积', 2, `S = πr² = 3.14 × ${r}² = ${Math.round(3.14 * r * r * 100) / 100} 平方厘米，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const price = randInt(rand, 5, 40) * 20, rate = randInt(rand, 5, 9) * 10
    const ok = rand() > 0.5
    const claim = ok ? price * rate / 100 : price - rate
    return qJudge(`标价 ${price} 元的商品打${rate / 10}折，售价是 ${claim} 元。`, ok ? '对' : '错',
      '百分数与折扣', 2, `售价 = ${price} × ${rate}% = ${price * rate / 100} 元，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const r = randInt(rand, 2, 7), h = randInt(rand, 3, 12)
    const ok = rand() > 0.5
    const claim = ok ? Math.round(3.14 * r * r * h * 100) / 100 : Math.round(2 * 3.14 * r * h * 100) / 100
    return qJudge(`底面半径 ${r} 分米、高 ${h} 分米的圆柱，体积是 ${claim} 立方分米。（π 取 3.14）`, ok ? '对' : '错',
      '圆柱的体积', 3, `V = πr²h = 3.14 × ${r}² × ${h} = ${Math.round(3.14 * r * r * h * 100) / 100} 立方分米，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const t = randInt(rand, 1, 30)
    const ok = rand() > 0.5
    return qJudge(`−${t}℃ 比 0℃ ${ok ? '低' : '高'} ${t}℃。`, ok ? '对' : '错', '负数', 1,
      `−${t}℃ 比 0℃ 低 ${t}℃，判断${ok ? '正确' : '错误'}。`)
  },
  (rand) => {
    const p = randInt(rand, 5, 95)
    const ok = rand() > 0.5
    const claim = ok ? p / 100 : p / 10
    return qJudge(`${p}% 化成小数是 ${claim}。`, ok ? '对' : '错', '百分数', 1,
      `${p}% = ${p} ÷ 100 = ${p / 100}，判断${ok ? '正确' : '错误'}。`)
  },
]

const g6Calc = [
  (rand) => {
    const d = randInt(rand, 2, 9), m = randInt(rand, 2, 9), n = d * m, a = randInt(rand, 1, d - 1)
    return qCalc(`${n} × ${a}/${d} = ？`, `${m * a}`,
      '分数乘法', 2, `${n} ÷ ${d} = ${m}，所以 ${n} × ${a}/${d} = ${m} × ${a} = ${m * a}。`)
  },
  (rand) => {
    const a = randInt(rand, 2, 9), t = randInt(rand, 2, 9), b = a * t
    return qCalc(`解比例：3 : ${a} = x : ${b}`, `x = ${3 * t}`,
      '解比例', 2, `${a}x = 3 × ${b} = ${3 * b}，所以 x = ${3 * b} ÷ ${a} = ${3 * t}。`)
  },
  (rand) => {
    const r = randInt(rand, 2, 9)
    return qCalc(`求半径 ${r} 厘米的圆的周长和面积。（π 取 3.14）`,
      `周长 ${fmtNum(2 * 3.14 * r)} 厘米；面积 ${Math.round(3.14 * r * r * 100) / 100} 平方厘米`,
      '圆的周长与面积', 2, `C = 2πr = ${fmtNum(2 * 3.14 * r)} 厘米；S = πr² = ${Math.round(3.14 * r * r * 100) / 100} 平方厘米。`)
  },
  (rand) => {
    const price = randInt(rand, 5, 40) * 20, rate = randInt(rand, 6, 9) * 10
    return qCalc(`计算 ${price} 元的${rate / 10}折售价`, `${price * rate / 100} 元`,
      '百分数与折扣', 2, `${price} × ${rate}% = ${price * rate / 100}（元）。`)
  },
  (rand) => {
    const r = randInt(rand, 2, 6), h = randInt(rand, 3, 10)
    return qCalc(`求底面半径 ${r} 分米、高 ${h} 分米的圆柱体积。（π 取 3.14）`,
      `${Math.round(3.14 * r * r * h * 100) / 100} 立方分米`,
      '圆柱的体积', 2, `V = πr²h = 3.14 × ${r}² × ${h} = ${Math.round(3.14 * r * r * h * 100) / 100}（立方分米）。`)
  },
]

const g6Word = [
  (rand) => {
    const price = randInt(rand, 5, 40) * 20, rate = randInt(rand, 6, 9) * 10
    return qWord(`一件衣服标价 ${price} 元，打${rate / 10}折出售，实际售价多少元？`,
      `${price} × ${rate}% = ${price * rate / 100}（元）　答：实际售价 ${price * rate / 100} 元。`,
      '百分数与折扣应用', 2, `打${rate / 10}折按原价的 ${rate}% 计算：${price} × ${rate}% = ${price * rate / 100}（元）。`)
  },
  (rand) => {
    const r = randInt(rand, 2, 10)
    return qWord(`一个圆形花坛半径 ${r} 米，绕花坛走 3 圈一共走多少米？（π 取 3.14）`,
      `2 × 3.14 × ${r} × 3 = ${fmtNum(2 * 3.14 * r * 3)}（米）　答：一共走 ${fmtNum(2 * 3.14 * r * 3)} 米。`,
      '圆的周长应用', 2, `一圈周长 2πr = ${fmtNum(2 * 3.14 * r)} 米，3 圈为 ${fmtNum(2 * 3.14 * r * 3)} 米。`)
  },
  (rand) => {
    const name = pickName(rand), item = pickItem(rand)
    const total = randInt(rand, 4, 20) * 3, a = randInt(rand, 1, 2), b = 3 - a
    return qWord(`${name}有 ${total} 个${item}，按 ${a} : ${b} 分给甲、乙两人，每人各得多少个？`,
      `甲：${total} × ${a}/${a + b} = ${total * a / 3}（个）　乙：${total} × ${b}/${a + b} = ${total * b / 3}（个）　答：甲 ${total * a / 3} 个，乙 ${total * b / 3} 个。`,
      '按比分配', 3, `总份数 ${a} + ${b} = 3，甲占 ${a}/3、乙占 ${b}/3，分别相乘即得。`)
  },
  (rand) => {
    const r = randInt(rand, 2, 6), h = randInt(rand, 3, 9)
    return qWord(`一个圆柱形水桶底面半径 ${r} 分米、高 ${h} 分米，能装多少升水？（π 取 3.14，1 立方分米 = 1 升）`,
      `3.14 × ${r}² × ${h} = ${Math.round(3.14 * r * r * h * 100) / 100}（立方分米）　答：能装 ${Math.round(3.14 * r * r * h * 100) / 100} 升水。`,
      '圆柱的体积应用', 3, `容积 = πr²h = ${Math.round(3.14 * r * r * h * 100) / 100} 立方分米，1 立方分米 = 1 升。`)
  },
]

export const mathHigh = {
  4: { 选择题: g4Choice, 填空题: g4Blank, 判断题: g4Judge, 计算题: g4Calc, 应用题: g4Word },
  5: { 选择题: g5Choice, 填空题: g5Blank, 判断题: g5Judge, 计算题: g5Calc, 应用题: g5Word },
  6: { 选择题: g6Choice, 填空题: g6Blank, 判断题: g6Judge, 计算题: g6Calc, 应用题: g6Word },
}
