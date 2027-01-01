// 应用题的详细解题思路：每道题给出「思路分析 idea」与「分步算式 steps」。
// 由 data/word-problems.js 在生成题目时按 kind + facts.v 附加到题目对象上；
// 题目下方解析（components/WordExplain.vue，屏幕与打印共用）与打印参考答案页都读这两个字段。
// steps 每项 { title, expr }：title 说明这一步在做什么、为什么这样做；expr 是算式与结果。
// 改生成器参数时若分支变化，须同步本文件（verify:practice 会校验每题都有 idea 与 ≥2 步算式）。

const GUIDES = {
  // ---------------- 排队与间隔类 ----------------
  queue(f) {
    if (f.v === 1) {
      const { a, b } = f
      return {
        idea: `从前面数到第 ${a} 个、从后面数到第 ${b} 个，这个小朋友被数了两次（重复 1 次），所以两次数相加后要减去多数的 1 人。`,
        steps: [
          { title: '先把两次数的结果相加', expr: `${a} + ${b} = ${a + b}（人）` },
          { title: '这个小朋友被重复数了一次，要减去 1', expr: `${a + b} - 1 = ${a + b - 1}（人）` },
        ],
      }
    }
    const { n, a } = f
    return {
      idea: `一共 ${n} 人，从前面数第 ${a} 个，说明这个小朋友前面有 ${a - 1} 人；从后面数时，他自己也要算 1 个。`,
      steps: [
        { title: `总人数去掉前面的人和这个小朋友自己：${n} - ${a}`, expr: `${n} - ${a} = ${n - a}（人）` },
        { title: `后面还有 ${n - a} 人，再加上他自己就是第几个`, expr: `${n - a} + 1 = ${n - a + 1}（个）` },
      ],
    }
  },
  gap(f) {
    const { n, t } = f
    const what = f.v === 1 ? '敲钟的时间只花在两下之间的间隔上' : f.v === 2 ? '发车的时间只花在相邻两班车之间的间隔上' : '两两相邻的电线杆才构成一段间隔'
    const unit = f.v === 1 ? '秒' : f.v === 2 ? '分钟' : '米'
    const noun = f.v === 1 ? '第 1 下到第 ' + n + ' 下' : f.v === 2 ? '第 1 班到第 ' + n + ' 班' : '第 1 根到第 ' + n + ' 根'
    return {
      idea: `${what}，${noun}之间一共有 ${n} - 1 个间隔，间隔数比个数少 1。`,
      steps: [
        { title: '求间隔数（比个数少 1）', expr: `${n} - 1 = ${n - 1}（个）` },
        { title: `每个间隔 ${t} ${unit}，求总长用乘法`, expr: `${n - 1} × ${t} = ${(n - 1) * t}（${unit}）` },
      ],
    }
  },
  tree(f) {
    const { d, L, n } = f
    if (f.v === 4) {
      return {
        idea: `两端都栽时，棵数比间隔数多 1，所以 ${n} 棵树之间有 ${n} - 1 个间隔；每个间隔长 ${d} 米，求路长用乘法。`,
        steps: [
          { title: '求间隔数（棵数比间隔数多 1，反过来间隔数比棵数少 1）', expr: `${n} - 1 = ${n - 1}（个）` },
          { title: '每个间隔长 ' + d + ' 米', expr: `${n - 1} × ${d} = ${(n - 1) * d}（米）` },
        ],
      }
    }
    const k = L / d
    if (f.v === 3) {
      return {
        idea: '圆形是封闭图形，首尾相接，棵数和间隔数相等，没有多出来的端点。',
        steps: [
          { title: '先求间隔数', expr: `${L} ÷ ${d} = ${k}（个）` },
          { title: '封闭图形：棵数 = 间隔数', expr: `${k}（棵）` },
        ],
      }
    }
    const plus = f.v === 1 || f.v === 5
    const unit = f.v === 5 ? '盏' : '棵'
    const thing = f.v === 5 ? '路灯' : '树'
    return {
      idea: `先求小路被分成多少个间隔（间隔数 = 路长 ÷ 间隔长）；${plus ? '两端都' + (f.v === 5 ? '装' : '栽') + '时，' + unit + '数比间隔数多 1' : '两端都不' + (f.v === 5 ? '装' : '栽') + '时，' + unit + '数比间隔数少 1'}。`,
      steps: [
        { title: '求间隔数', expr: `${L} ÷ ${d} = ${k}（个）` },
        {
          title: plus ? `两端都${f.v === 5 ? '装' : '栽'}：${unit}数 = 间隔数 + 1` : `两端都不${f.v === 5 ? '装' : '栽'}：${unit}数 = 间隔数 - 1`,
          expr: plus ? `${k} + 1 = ${k + 1}（${unit}）` : `${k} - 1 = ${k - 1}（${unit}）`,
        },
      ],
    }
  },
  stairs(f) {
    if (f.v === 1) {
      const { s, n } = f
      return {
        idea: `从 1 楼走到 ${n} 楼，1 楼本身不用上楼梯，实际只上了 ${n} - 1 层。`,
        steps: [
          { title: '求要上的楼层数（楼层数比层数多 1）', expr: `${n} - 1 = ${n - 1}（层）` },
          { title: `每层 ${s} 级，求总级数用乘法`, expr: `${n - 1} × ${s} = ${(n - 1) * s}（级）` },
        ],
      }
    }
    const { a, b, t } = f
    const per = t / (a - 1)
    return {
      idea: `先求每上一层楼用多少分钟（归一问题）：从 1 楼到 ${a} 楼上了 ${a} - 1 层，用 ${t} 分钟；再算从 1 楼到 ${b} 楼要上的层数。`,
      steps: [
        { title: `从 1 楼到 ${a} 楼上的层数`, expr: `${a} - 1 = ${a - 1}（层）` },
        { title: '每层用的时间 = 总时间 ÷ 层数', expr: `${t} ÷ ${a - 1} = ${per}（分钟）` },
        { title: `从 1 楼到 ${b} 楼要上 ${b} - 1 层`, expr: `${b} - 1 = ${b - 1}（层）` },
        { title: '总时间 = 每层时间 × 层数', expr: `${b - 1} × ${per} = ${(b - 1) * per}（分钟）` },
      ],
    }
  },
  rope(f) {
    if (f.v === 1) {
      const { n, t } = f
      return {
        idea: `剪绳子的问题和「间隔」一样：剪成 ${n} 段只需要剪 ${n} - 1 次（最后一段不用再剪）。`,
        steps: [
          { title: '求剪的次数（比段数少 1）', expr: `${n} - 1 = ${n - 1}（次）` },
          { title: `每剪一次用 ${t} 分钟`, expr: `${n - 1} × ${t} = ${(n - 1) * t}（分钟）` },
        ],
      }
    }
    if (f.v === 2) {
      const { d, L } = f
      const k = L / d
      return {
        idea: `先求一共能剪成多少段（每段 ${d} 米），再按「剪的次数比段数少 1」求次数。`,
        steps: [
          { title: '求段数', expr: `${L} ÷ ${d} = ${k}（段）` },
          { title: '剪的次数比段数少 1', expr: `${k} - 1 = ${k - 1}（次）` },
        ],
      }
    }
    if (f.v === 3) {
      const { n } = f
      return {
        idea: `剪的次数总比段数少 1，不用画图也能算：段数减 1 就是次数。`,
        steps: [{ title: '剪的次数 = 段数 - 1', expr: `${n} - 1 = ${n - 1}（次）` }],
      }
    }
    if (f.v === 4) {
      const { n } = f
      return {
        idea: `剪的次数比段数少 1，反过来段数比次数多 1。`,
        steps: [{ title: '段数 = 剪的次数 + 1', expr: `${n} + 1 = ${n + 1}（段）` }],
      }
    }
    const { n, t } = f
    return {
      idea: `题目直接给出了「剪的次数」和「每次用时」，每次用时相同，求总时间用乘法（不必再换算段数）。`,
      steps: [{ title: '总时间 = 每次用时 × 次数', expr: `${t} × ${n} = ${t * n}（秒）` }],
    }
  },
  overlap(f) {
    if (f.v === 1) {
      const { a, b, c } = f
      return {
        idea: `两根纸条粘在一起，重叠部分既算在第一根的 ${a} 厘米里，又算在第二根的 ${b} 厘米里，被重复算了一次，所以总长要减去重叠部分。`,
        steps: [
          { title: '两根纸条长度相加（重叠部分被算了两次）', expr: `${a} + ${b} = ${a + b}（厘米）` },
          { title: '减去多算的一次重叠部分', expr: `${a + b} - ${c} = ${a + b - c}（厘米）` },
        ],
      }
    }
    const { a, b } = f
    return {
      idea: `两块木板同样长，先求两块的总长，再减去中间重叠部分（重叠部分被算了两次）。`,
      steps: [
        { title: '两块木板的总长', expr: `${a} × 2 = ${2 * a}（厘米）` },
        { title: '减去重叠部分', expr: `${2 * a} - ${b} = ${2 * a - b}（厘米）` },
      ],
    }
  },
  inclusion(f) {
    if (f.v === 1) {
      const { a, b, c } = f
      return {
        idea: `两个小组的人数相加时，两个小组都参加的 ${c} 人被算了两次，要减去一次，才是不重复的总人数。`,
        steps: [
          { title: '两个小组人数相加', expr: `${a} + ${b} = ${a + b}（人）` },
          { title: '减去重复算了一次的 ' + c + ' 人', expr: `${a + b} - ${c} = ${a + b - c}（人）` },
        ],
      }
    }
    const { N, a, b, c } = f
    const union = a + b - c
    return {
      idea: `先求至少喜欢一种水果的人数（用容斥：两组人数相加减去都喜欢的），再用全班人数减去它，就是两种都不喜欢的人数。`,
      steps: [
        { title: '至少喜欢一种的人数（减去被算两次的）', expr: `${a} + ${b} - ${c} = ${union}（人）` },
        { title: '全班人数减去它', expr: `${N} - ${union} = ${N - union}（人）` },
      ],
    }
  },

  // ---------------- 数量关系类 ----------------
  age(f) {
    if (f.v === 1) {
      const { a, b, x } = f
      return {
        idea: `两个人的年龄差永远不变：${x} 年后爸爸长了 ${x} 岁，小明也长了 ${x} 岁，差仍然是今年的差。`,
        steps: [{ title: '今年的年龄差就是任何一年的年龄差', expr: `${a} - ${b} = ${a - b}（岁）` }],
      }
    }
    if (f.v === 2) {
      const { a, b } = f
      return {
        idea: `求一个数是另一个数的几倍，用除法：妈妈的岁数 ÷ 女儿的岁数。`,
        steps: [{ title: '求倍数用除法', expr: `${a} ÷ ${b} = ${a / b}（倍）` }],
      }
    }
    if (f.v === 3) {
      const { b, d, x } = f
      return {
        idea: `先求爸爸今年的年龄（比小红大 ${d} 岁），${x} 年后爸爸又长了 ${x} 岁，再加 ${x}。`,
        steps: [
          { title: '爸爸今年的年龄', expr: `${b} + ${d} = ${b + d}（岁）` },
          { title: `${x} 年后的年龄`, expr: `${b + d} + ${x} = ${b + d + x}（岁）` },
        ],
      }
    }
    const { a, b, x } = f
    return {
      idea: `今年两人的年龄和是 ${a} + ${b}；${x} 年后哥哥长 ${x} 岁，弟弟也长 ${x} 岁，年龄和一共增加 2 个 ${x}。`,
      steps: [
        { title: '今年的年龄和', expr: `${a} + ${b} = ${a + b}（岁）` },
        { title: `${x} 年后年龄和增加的量（两人各长 ${x} 岁）`, expr: `${x} × 2 = ${2 * x}（岁）` },
        { title: `${x} 年后的年龄和`, expr: `${a + b} + ${2 * x} = ${a + b + 2 * x}（岁）` },
      ],
    }
  },
  multiple(f) {
    if (f.v === 1) {
      const { a, b } = f
      return {
        idea: `求一个数的几倍是多少，就是求 ${b} 个 ${a} 相加是多少，用乘法。`,
        steps: [{ title: '求一个数的几倍用乘法', expr: `${a} × ${b} = ${a * b}（棵）` }],
      }
    }
    if (f.v === 2) {
      const { a, b } = f
      return {
        idea: `先根据倍数关系求六年级植树的棵数（五年级的 ${b} 倍），再加上五年级的棵数。`,
        steps: [
          { title: '六年级植树棵数', expr: `${a} × ${b} = ${a * b}（棵）` },
          { title: '两个年级一共植树', expr: `${a} + ${a * b} = ${a * (b + 1)}（棵）` },
        ],
      }
    }
    if (f.v === 3) {
      const { a, b } = f
      return {
        idea: `先求小明有多少张（小红的 ${b} 倍），再减去小红的张数，就是多出的张数。`,
        steps: [
          { title: '小明的邮票张数', expr: `${a} × ${b} = ${a * b}（张）` },
          { title: '小明比小红多多少张', expr: `${a * b} - ${a} = ${a * (b - 1)}（张）` },
        ],
      }
    }
    const { c, b } = f
    return {
      idea: `已知一个数的 ${b} 倍是 ${c}，求这个数用除法（平均分成 ${b} 份）。`,
      steps: [{ title: '已知几倍求原数用除法', expr: `${c} ÷ ${b} = ${c / b}（个）` }],
    }
  },
  sumdiff(f) {
    if (f.v === 1) {
      const { S, D } = f
      return {
        idea: `和差问题：把较小的数补上差 ${D}，两个数就和较大的数一样多了，这时总数变为 ${S} + ${D}，再平均分成 2 份就是较大数。`,
        steps: [
          { title: '给较小数补上差，使两个数同样多', expr: `${S} + ${D} = ${S + D}（本）` },
          { title: '平均分成 2 份，得到较大的数', expr: `${S + D} ÷ 2 = ${(S + D) / 2}（本）` },
        ],
      }
    }
    if (f.v === 2) {
      const { S, D } = f
      return {
        idea: `和差问题：从总数里去掉相差的 ${D}，两个数就和较小的数一样多了，这时是 ${S} - ${D}，再平均分成 2 份就是较小数。`,
        steps: [
          { title: '从总数里去掉差，使两个数同样多', expr: `${S} - ${D} = ${S - D}（千克）` },
          { title: '平均分成 2 份，得到较小的数', expr: `${S - D} ÷ 2 = ${(S - D) / 2}（千克）` },
        ],
      }
    }
    const { C, D } = f
    const half = C / 2
    const L = (half + D) / 2
    return {
      idea: `长方形的一组邻边（长 + 宽）等于周长的一半；把长和宽的和与差放到一起，就变成了和差问题，用（和 + 差）÷ 2 求长。`,
      steps: [
        { title: '先求长与宽的和（周长 ÷ 2）', expr: `${C} ÷ 2 = ${half}（厘米）` },
        { title: '长 =（和 + 差）÷ 2', expr: `（${half} + ${D}）÷ 2 = ${L}（厘米）` },
      ],
    }
  },
  half(f) {
    if (f.v === 1) {
      const { r } = f
      return {
        idea: `用倒推法：最后剩 ${r} 米是「第二次剪去一半」后剩下的，所以第二次剪之前是 ${r} × 2 米；这也是第一次剪去一半后剩下的，再乘 2 就是原来的长度。`,
        steps: [
          { title: '第二次剪之前的长度（剩下的一半是 ' + r + ' 米）', expr: `${r} × 2 = ${2 * r}（米）` },
          { title: '原来的长度（第一次剪之前）', expr: `${2 * r} × 2 = ${4 * r}（米）` },
        ],
      }
    }
    if (f.v === 2) {
      const { r } = f
      return {
        idea: `倒推法：最后剩 ${r} 个是第二天吃去一半后剩下的，所以第一天吃完后剩 ${r} × 2 个；这也是总数的一半，再乘 2 得到原来的个数。`,
        steps: [
          { title: '第一天吃完后剩下的个数', expr: `${r} × 2 = ${2 * r}（个）` },
          { title: '原来的个数（总数的一半的 2 倍）', expr: `${2 * r} × 2 = ${4 * r}（个）` },
        ],
      }
    }
    if (f.v === 3) {
      const { d, r } = f
      return {
        idea: `第一天看了全书的一半，那么剩下的页数也是全书的一半。剩下的页数 = 第二天看的 ${d} 页 + 最后没看的 ${r} 页，把它乘 2 就是全书的页数。`,
        steps: [
          { title: '第一天看完后剩下的页数', expr: `${d} + ${r} = ${d + r}（页）` },
          { title: '剩下的是一半，求全书用乘法', expr: `${d + r} × 2 = ${(d + r) * 2}（页）` },
        ],
      }
    }
    const { d, r } = f
    return {
      idea: `用去全长的一半多 ${d} 米，还剩 ${r} 米，说明「一半」正好是 ${d} + ${r} 米，全长是它的 2 倍。`,
      steps: [
        { title: '全长的一半是多少', expr: `${d} + ${r} = ${d + r}（米）` },
        { title: '求全长（一半的 2 倍）', expr: `${d + r} × 2 = ${(d + r) * 2}（米）` },
      ],
    }
  },
  return(f) {
    if (f.v === 1) {
      const { d } = f
      return {
        idea: `上学走 ${d} 米，放学沿原路回家也要走 ${d} 米，往返一共是 2 个 ${d} 米。`,
        steps: [{ title: '去与回的路程相加', expr: `${d} + ${d} = ${2 * d}（米）` }],
      }
    }
    const { t, k } = f
    return {
      idea: `返回比去时少用了 ${k} 分钟，先求返回用的时间（${t} - ${k}），再把去时和返回的时间相加。`,
      steps: [
        { title: '返回用的时间', expr: `${t} - ${k} = ${t - k}（分钟）` },
        { title: '往返一共用的时间', expr: `${t} + ${t - k} = ${2 * t - k}（分钟）` },
      ],
    }
  },
  money(f) {
    if (f.v === 1) {
      const { a, b } = f
      return {
        idea: `从带的钱里去掉买笔记本用去的钱，就是剩下的钱。`,
        steps: [{ title: '带的钱 - 用去的钱 = 剩下的钱', expr: `${a} - ${b} = ${a - b}（元）` }],
      }
    }
    if (f.v === 2) {
      const { c, b } = f
      return {
        idea: `付给营业员的钱比用去的钱多，多出来的部分就是应找回的钱。`,
        steps: [{ title: '付的钱 - 用去的钱 = 找回的钱', expr: `${c} - ${b} = ${c - b}（元）` }],
      }
    }
    if (f.v === 3) {
      const { a, b } = f
      return {
        idea: `妈妈和爸爸给的钱合在一起，求总数用加法。`,
        steps: [{ title: '两次给的钱相加', expr: `${a} + ${b} = ${a + b}（元）` }],
      }
    }
    const { a, b } = f
    return {
      idea: `小明比小红多 ${b} 元，也就是说小红比小明少 ${b} 元，用减法求小红的钱。`,
      steps: [{ title: '小红的钱 = 小明的钱 - 多的部分', expr: `${a} - ${b} = ${a - b}（元）` }],
    }
  },
  groceries(f) {
    if (f.v === 1) {
      const { a, b } = f
      return {
        idea: `每千克的价钱是单价，买的千克数是数量，求一共要付的钱就是求总价，用 单价 × 数量 = 总价。`,
        steps: [{ title: '单价 × 数量 = 总价', expr: `${a} × ${b} = ${a * b}（元）` }],
      }
    }
    if (f.v === 2) {
      const { a, b, c, d } = f
      return {
        idea: `两种菜分开算：先分别求黄瓜和西红柿的总价（单价 × 数量），再把两个总价相加。`,
        steps: [
          { title: '黄瓜的总价', expr: `${a} × ${b} = ${a * b}（元）` },
          { title: '西红柿的总价', expr: `${c} × ${d} = ${c * d}（元）` },
          { title: '两种菜一共要付的钱', expr: `${a * b} + ${c * d} = ${a * b + c * d}（元）` },
        ],
      }
    }
    const { m, a, b } = f
    const cost = a * b
    return {
      idea: `先求买菜用去多少钱（单价 × 数量），再用带来的钱减去用去的钱。`,
      steps: [
        { title: '买菜用去的钱', expr: `${a} × ${b} = ${cost}（元）` },
        { title: '还剩的钱', expr: `${m} - ${cost} = ${m - cost}（元）` },
      ],
    }
  },

  // ---------------- 经典模型类 ----------------
  profit(f) {
    const { a, b } = f
    if (f.v === 1) {
      const { e, f: short } = f
      const diff = b - a
      const x = (e + short) / diff
      return {
        idea: `盈亏问题：每人多分 ${diff} 支，一共要多分 ${e} + ${short} = ${e + short} 支（多出的 ${e} 支不够，还少 ${short} 支，合起来就是总差额），用 总差额 ÷ 每人多的支数 = 人数。`,
        steps: [
          { title: '两次分配每人相差的支数', expr: `${b} - ${a} = ${diff}（支）` },
          { title: '两次分配的总差额（多出的 + 缺少的）', expr: `${e} + ${short} = ${e + short}（支）` },
          { title: '人数 = 总差额 ÷ 每人相差的支数', expr: `${e + short} ÷ ${diff} = ${x}（名）` },
        ],
      }
    }
    const { e, g } = f
    const diff = b - a
    const dsum = e - g
    const x = dsum / diff
    return {
      idea: `两次都有多出（双盈）：每人多分 ${diff} 个，多出的苹果从 ${e} 个减少到 ${g} 个，少了 ${e} - ${g} 个，这正好是每人多分 ${diff} 个所需要的总数。用 总差额 ÷ 每人多的个数 = 人数。`,
      steps: [
        { title: '两次分配每人相差的个数', expr: `${b} - ${a} = ${diff}（个）` },
        { title: '两次多出苹果的差额', expr: `${e} - ${g} = ${dsum}（个）` },
        { title: '人数 = 总差额 ÷ 每人相差的个数', expr: `${dsum} ÷ ${diff} = ${x}（名）` },
      ],
    }
  },
  chicken(f) {
    const { heads } = f
    const legs = f.v === 2 ? f.wheels : f.legs
    const lowName = f.v === 1 ? '鸡' : f.v === 2 ? '摩托车' : '鹤'
    const highName = f.v === 1 ? '兔' : f.v === 2 ? '汽车' : '龟'
    const lowUnit = f.v === 1 ? '只' : f.v === 2 ? '辆' : '只'
    const partName = f.v === 1 ? '脚' : f.v === 2 ? '轮子' : '腿'
    return {
      idea: `假设全是${lowName}：${heads} ${f.v === 2 ? '辆' : '只'}${lowName}只有 ${heads} × 2 = ${heads * 2} ${partName}，比实际少 ${legs - heads * 2} ${partName}。每把 1 ${lowUnit}${lowName}换成 1 ${lowUnit}${highName}，就增加 2 ${partName}，所以用少的数量除以 2 就是${highName}的数量，再用总数减去它得到${lowName}的数量。`,
      steps: [
        { title: `假设全是${lowName}，共有的${partName}数`, expr: `${heads} × 2 = ${heads * 2}（${partName}）` },
        { title: `比实际少的${partName}数`, expr: `${legs} - ${heads * 2} = ${legs - heads * 2}（${partName}）` },
        { title: `每换 1 ${lowUnit}${highName}增加 2 ${partName}，求${highName}的数量`, expr: `（${legs} - ${heads * 2}）÷ 2 = ${(legs - heads * 2) / 2}（${lowUnit}）` },
        { title: `用总数减去${highName}的数量，得${lowName}的数量`, expr: `${heads} - ${(legs - heads * 2) / 2} = ${heads - (legs - heads * 2) / 2}（${lowUnit}）` },
      ],
    }
  },
  cow(f) {
    const { n1, d1, n2, d2, n3 } = f
    const g = (n2 * d2 - n1 * d1) / (d2 - d1)
    const G = (n1 - g) * d1
    const d3 = G / (n3 - g)
    return {
      idea: `把 1 头牛 1 天吃的草看作 1 份。草地上的草分成两部分：原有的草（固定不变）和每天新长的草。天数不同，总草量不同，多出来的草就是多长出的天数里新长的草。`,
      steps: [
        { title: `第一种吃法的总草量（${n1} 头牛吃 ${d1} 天）`, expr: `${n1} × ${d1} = ${n1 * d1}（份）` },
        { title: `第二种吃法的总草量（${n2} 头牛吃 ${d2} 天）`, expr: `${n2} × ${d2} = ${n2 * d2}（份）` },
        { title: `总草量的差就是多长的 ${d2 - d1} 天里新长的草`, expr: `${n2 * d2} - ${n1 * d1} = ${n2 * d2 - n1 * d1}（份）` },
        { title: '草每天新长的草量', expr: `${n2 * d2 - n1 * d1} ÷ ${d2 - d1} = ${g}（份）` },
        { title: '原有的草量 =（牛的头数 - 每天新长的草量）× 天数', expr: `（${n1} - ${g}）× ${d1} = ${G}（份）` },
        { title: `${n3} 头牛每天吃掉原有草的份数（新长的草供 ${g} 头牛吃，剩下的吃原有草）`, expr: `${n3} - ${g} = ${n3 - g}（份）` },
        { title: '可以吃的天数', expr: `${G} ÷ ${n3 - g} = ${d3}（天）` },
      ],
    }
  },

  // ---------------- 组数 ----------------
  grouping(f) {
    const len = f.len
    const hasZero = f.v === 2 || f.v === 3
    if (f.v === 3) {
      return {
        idea: `有 0 的卡片组两位数：0 不能放在十位（否则不是两位数），所以先按位选：十位有 3 种选法，个位从剩下的 3 张卡片中选，有 3 种选法。`,
        steps: [
          { title: '十位不能是 0，有 3 种选法', expr: `3（种）` },
          { title: '个位从剩下的 3 张卡片中选', expr: `3（种）` },
          { title: '按乘法原理相乘', expr: `3 × 3 = 9（个）` },
        ],
      }
    }
    if (hasZero) {
      return {
        idea: `有 0 的卡片组三位数：0 不能放在百位（否则不是三位数）。先确定百位，再确定十位、个位，每位有几种选法用乘法原理。`,
        steps: [
          { title: '百位不能是 0，有 2 种选法', expr: `2（种）` },
          { title: '十位从剩下的 2 张卡片（含 0）中选', expr: `2（种）` },
          { title: '个位只剩 1 张卡片', expr: `1（种）` },
          { title: '按乘法原理相乘', expr: `2 × 2 × 1 = 4（个）` },
        ],
      }
    }
    const n = f.digits.length
    const counts = []
    for (let i = 0; i < len; i += 1) counts.push(n - i)
    return {
      idea: `数字卡片都不含 0，按高位到低位依次选：第 1 位有 ${n} 种选法，每选完一位剩下的卡片少 1 张，所以后面各位依次少 1 种，用乘法原理把每位选法相乘。`,
      steps: [
        {
          title: `第 1 位有 ${n} 种、第 2 位有 ${n - 1} 种${len >= 3 ? `、第 3 位有 ${n - 2} 种` : ''}`,
          expr: `${counts.join(' × ')}（种）`,
        },
        { title: '按乘法原理相乘', expr: `${counts.join(' × ')} = ${counts.reduce((a, b) => a * b, 1)}（个）` },
      ],
    }
  },
}

/**
 * 取一道应用题的详细解题思路。
 * @param {object} problem 含 kind 与 facts 的题目对象
 * @returns {{ idea: string, steps: Array<{ title: string, expr: string }> } | null}
 */
export function wordGuide(problem) {
  const guide = GUIDES[problem.kind]
  if (!guide) return null
  return guide(problem.facts || {})
}

// 数量关系式 / 解题模型：给中、高学段看板展示（低学段不展示，改用口语化的 kidTip）
export const WORD_MODELS = {
  queue: '总人数 = 前面数的第几个 + 后面数的第几个 − 1；从后面数第几个 = 总人数 − 前面数的第几个 + 1。',
  gap: '间隔数 = 个数 − 1；总长（总时间）= 间隔数 × 每个间隔的长度（时间）。',
  tree: '间隔数 = 总长 ÷ 间隔长；两端都栽：棵数 = 间隔数 + 1；两端都不栽：棵数 = 间隔数 − 1；封闭图形：棵数 = 间隔数。',
  stairs: '从 1 楼到 n 楼只上 n − 1 层楼梯；每层用时 = 总用时 ÷ 层数。',
  rope: '剪的次数 = 段数 − 1，段数 = 剪的次数 + 1。',
  overlap: '总长 = 各部分长度之和 − 重叠部分。',
  inclusion: '至少参加一项的人数 = 两项人数之和 − 两项都参加的人数。',
  age: '年龄差始终不变；x 年后每人各增加 x 岁。',
  multiple: '求一个数的几倍是多少用乘法；已知一个数的几倍是多少，求这个数用除法。',
  sumdiff: '较大数 =（和 + 差）÷ 2，较小数 =（和 − 差）÷ 2。',
  half: '剩下的正好是一半时，原来的 = 剩下的 × 2（倒推）。',
  return: '往返路程（时间）= 去 + 回。',
  money: '剩下的钱 = 带的钱 − 用去的钱；找回的钱 = 付的钱 − 用去的钱。',
  groceries: '总价 = 单价 × 数量；剩下的钱 = 带的钱 − 总价。',
  profit: '人数 =（盈 + 亏）÷ 两次每人分得之差；两次都盈时用（大盈 − 小盈）÷ 两次每人分得之差。',
  chicken: '假设全是鸡：兔数 =（实际脚数 − 头数 × 2）÷（4 − 2），鸡数 = 头数 − 兔数。',
  cow: '设每头牛每天吃 1 份草：每天新长的草 =（牛数₂ × 天数₂ − 牛数₁ × 天数₁）÷（天数₂ − 天数₁）；原有草 =（牛数 − 每天新长的草）× 天数。',
  grouping: '乘法原理：按数位从高到低，把每一位可选的卡片数相乘；0 不能放在最高位。',
}

// 低年级（1–2 年级）口语化的「先想一想」：不出现公式术语，只讲清先求什么、再求什么
export const WORD_KID_TIPS = {
  queue: '数队伍时，这个小朋友从前面数了一次、从后面又数了一次，被数了两次，所以加起来以后要减去 1。',
  gap: '敲几下、开几班车、立几根电线杆，中间的「间隔」都比个数少 1；先数出有几个间隔，再算一共多少。',
  tree: '先算小路被分成了几段，再看两端：两端都栽要多 1 棵，两端都不栽要少 1 棵，围成一圈正好和段数一样多。',
  stairs: '从 1 楼往上走时，1 楼不用爬，走到几楼就只爬了「几减 1」层楼梯。',
  rope: '剪绳子时最后一段不用再剪，所以剪的次数比段数少 1。',
  overlap: '两根纸条粘在一起，中间叠住的那一段被算了两次，要减掉一次。',
  inclusion: '两个小组都参加的小朋友在两个组里都被数了一次，合起来时要减掉 1 次。',
  age: '两个人年龄的差一直不变；过了几年，你长几岁，别人也长几岁。',
  multiple: '求一个数的几倍，就是求几个这个数相加，用乘法；反过来求原来的数用除法。',
  sumdiff: '把少的一份补上和差一样多再平分，就能求出大的数；从总数里去掉差再平分，求出小的数。',
  half: '一半就是平均分成 2 份取 1 份；倒着推，剩下多少就先乘 2。',
  return: '去和回走的是同一条路，去走了一遍、回来再走一遍。',
  money: '带的钱去掉用去的就是剩下的；付出的钱去掉用去的就是找回的；两人给的钱合起来就是一共的；比谁多几元，就用多的数减去多出的部分。',
  groceries: '每千克多少钱是单价，买了几千克是数量，一共多少钱就是总价，用单价乘数量。',
  profit: '两次分东西，每人多拿几个，总共就要多拿多少；把多出来的和不够的合起来，就能算出有多少人。',
  chicken: '先假设全是鸡，数一数脚就少了；少的脚是因为把兔当成了鸡，每换 1 只兔就多 2 只脚。',
  cow: '草地上的草一边被牛吃一边还在长；先算出每天新长多少草，剩下的草才是一点点被吃掉的原有草。',
  grouping: '先看最高位有几种选法，再看下一位有几种，把每一位的选法相乘就是一共能组出的个数，0 不能放在最高位。',
}

export const wordModel = (kind) => WORD_MODELS[kind] || ''
export const wordKidTip = (kind) => WORD_KID_TIPS[kind] || ''
