// 数学专项练习注册表：六种题型的选项元数据、URL 参数归一化、生成入口与卷面文案。
// 页面（views/MathArithView.vue）只按本表渲染，新增题型时在此登记一个 spec 即可。
import {
  arithModes,
  arithFormats,
  arithRanges,
  arithRules,
  arithCounts,
  arithCols,
  arithRows,
  ruleLabel as arithRuleLabel,
  arithTitle,
  generateArith,
} from './arith.js'
import { chainModes, chainRuleLabel, chainAllowedRules, generateChain } from './chain.js'
import { muldivModes, muldivFormats, muldivRuleLabel, generateMulDiv } from './muldiv.js'
import { timeLevels, timeLevelMeta, generateTimeConvert } from './time-convert.js'
import { clockTicks, generateClock } from './clock.js'
import {
  WORD_MIX,
  wordProblemOptions,
  wordProblemLabel,
  wordProblemTypes,
  wordKindOptions,
  generateWordProblems,
} from './word-problems.js'
import {
  wordGrades,
  wordGradeLabel,
  wordGradeCap,
  wordKindsForGrade,
} from './word-grade.js'
import {
  FUN_MATH_ALL,
  funMathPages,
  funMathSelectionOptions,
  selectedFunMathPages,
} from './fun-math.js'

export const practiceTypes = [
  { value: 'arith', label: '加减练习' },
  { value: 'chain', label: '连加连减' },
  { value: 'muldiv', label: '乘除练习' },
  { value: 'time', label: '时间换算' },
  { value: 'clock', label: '认识钟表' },
  { value: 'word', label: '应用题' },
  { value: 'fun', label: '趣味数学' },
]
export const practiceTypeValues = practiceTypes.map((t) => t.value)
export const practiceTypeLabel = (value) =>
  (practiceTypes.find((t) => t.value === value) || practiceTypes[0]).label

// 公共选项（所有题型通用）
export const practiceCounts = arithCounts
export const practiceCols = arithCols
export const practiceRows = arithRows
export const practiceRanges = arithRanges

const labelOf = (list, value) => (list.find((x) => x.value === value) || list[0]).label
const pickValue = (list, raw, fallback) => {
  const hit = list.find((x) => String(x.value) === String(raw))
  return hit ? hit.value : fallback
}

function normalizeShared(raw) {
  const count = arithCounts.includes(Number(raw.count)) ? Number(raw.count) : 20
  const cols = arithCols.includes(Number(raw.cols)) ? Number(raw.cols) : 4
  const rows = arithRows.includes(Number(raw.rows)) ? Number(raw.rows) : 5
  const seedNum = Number(raw.seed)
  const seed = Number.isInteger(seedNum) && seedNum > 0 && seedNum < 1e9 ? seedNum : 1
  // ans 既可能来自 URL（字符串 '0'/'1'），也可能来自已归一化的配置对象（布尔值 false/true）：
  // 只按字符串 '0' 判断会把 false 误判成 true（点其他按钮时答案被自动打开），两者都要识别
  const ansRaw = raw.ans
  const ans = !(ansRaw === false || ansRaw === 0 || ansRaw === '0' || ansRaw === 'false')
  return { count, cols, rows, ans, seed }
}

const ruleOptions = (rules, labelFn) => rules.map((r) => ({ value: r, label: labelFn(r) }))

// ---------------- 加减练习 ----------------
const arithSpec = {
  eyebrow: 'MATH · 加减练习',
  heading: '数学加减练习',
  lead: '加法、减法、加减混合专项练习：横式口算或竖式计算，可设数值范围、进位（退位）规则、题量与行列，每点一次「换一套」即时生成新题，支持打印并附参考答案。',
  generatorName: '加减练习生成器',
  gridFormat: (cfg) => cfg.format,
  normalize(raw) {
    return {
      ...normalizeShared(raw),
      mode: pickValue(arithModes, raw.mode, 'add'),
      format: pickValue(arithFormats, raw.format, 'horizontal'),
      max: pickValue(arithRanges, raw.max, 20),
      rule: pickValue(arithRules.map((r) => ({ value: r })), raw.rule, 'any'),
    }
  },
  groups(cfg) {
    return [
      { key: 'mode', label: '练习类型', value: cfg.mode, options: arithModes },
      { key: 'format', label: '书写形式', value: cfg.format, options: arithFormats },
      { key: 'max', label: '数值范围（操作数与结果均不超过上限）', value: cfg.max, options: arithRanges },
      {
        key: 'rule',
        label: '进位规则',
        value: cfg.rule,
        options: ruleOptions(arithRules, (r) => arithRuleLabel(cfg.mode, r)),
      },
    ]
  },
  generate(cfg) {
    const { problems, uniqueCount, poolCount } = generateArith({
      mode: cfg.mode,
      max: cfg.max,
      rule: cfg.rule,
      count: cfg.count,
      seed: cfg.seed,
    })
    return {
      problems: problems.map((p) => ({
        ...p,
        answerText: `${p.a}${p.op}${p.b} = ${p.result}`,
        ansPrefix: `${p.a}${p.op}${p.b} = `,
        ansText: String(p.result),
      })),
      uniqueCount,
      poolCount,
    }
  },
  sheetTitle: (cfg) => arithTitle({ mode: cfg.mode, max: cfg.max }),
  sheetMeta: (cfg) =>
    `${labelOf(arithFormats, cfg.format)} · 进位规则：${arithRuleLabel(cfg.mode, cfg.rule)} · 共 ${cfg.count} 题`,
  cardBody: (cfg, uniqueCount) =>
    `数值范围指两个数与计算结果都不超过上限；减法被减数不小于减数，结果至少为 1。调换两个数的位置（如 3+5 与 5+3）各算一道不同的题；同一套内先把所有不同算式各出一次，用尽后才重复，本套 ${cfg.count} 题中 ${uniqueCount} 题不重复。`,
  hint: '「换一套」不设次数上限，每点一次都会生成一套新题并更新题组编号；屏幕上「显示参考答案」直接显示在等号后（竖式在横线下方），打印时答案单独成页，「只打印练习」适合发给学生。',
}

// ---------------- 连加连减 ----------------
const chainSpec = {
  eyebrow: 'MATH · 连加连减',
  heading: '数学连加连减练习',
  lead: '三个数连加、连减、加减混合专项练习：横式口算或竖式计算，可设数值范围、进位（退位）规则、题量与行列，每点一次「换一套」即时生成新题，支持打印并附参考答案。',
  generatorName: '连加连减生成器',
  gridFormat: (cfg) => cfg.format,
  normalize(raw) {
    const mode = pickValue(chainModes, raw.mode, 'add')
    const max = pickValue(arithRanges, raw.max, 20)
    const allowed = chainAllowedRules(mode, max)
    const rule = pickValue(allowed.map((r) => ({ value: r })), raw.rule, 'any')
    return {
      ...normalizeShared(raw),
      mode,
      format: pickValue(arithFormats, raw.format, 'horizontal'),
      max,
      rule,
    }
  },
  groups(cfg) {
    return [
      { key: 'mode', label: '练习类型', value: cfg.mode, options: chainModes },
      { key: 'format', label: '书写形式', value: cfg.format, options: arithFormats },
      {
        key: 'max',
        label: '数值范围（每步中间结果与最终结果均不超过上限）',
        value: cfg.max,
        options: arithRanges,
      },
      {
        key: 'rule',
        label: '进位规则',
        value: cfg.rule,
        options: ruleOptions(chainAllowedRules(cfg.mode, cfg.max), (r) => chainRuleLabel(cfg.mode, r)),
      },
    ]
  },
  generate(cfg) {
    return generateChain({
      mode: cfg.mode,
      max: cfg.max,
      rule: cfg.rule,
      count: cfg.count,
      seed: cfg.seed,
    })
  },
  sheetTitle: (cfg) => `${labelOf(arithRanges, cfg.max)}${labelOf(chainModes, cfg.mode)}`,
  sheetMeta: (cfg) =>
    `${labelOf(arithFormats, cfg.format)} · 进位规则：${chainRuleLabel(cfg.mode, cfg.rule)} · 共 ${cfg.count} 题`,
  cardBody: (cfg, uniqueCount) =>
    `三个数连加、连减或加减混合：每一步的中间结果与最终结果都不超过上限且不小于 1（减法不出现 0 或负数）；10 以内连加、连减没有「两步都进位/退位」的题，因此不提供该项规则。调换加数或减数的位置（如 3+5+2 与 5+3+2、9-2-3 与 9-3-2）各算一道不同的题；同一套内先把不同算式各出一次，用尽后才重复，本套 ${cfg.count} 题中 ${uniqueCount} 题不重复。`,
  hint: '「换一套」不设次数上限，每点一次都会生成一套新题并更新题组编号；屏幕上「显示参考答案」直接显示在等号后（连加连减竖式的答案在横线下方），打印时答案单独成页，「只打印练习」适合发给学生。',
}

// ---------------- 乘除练习 ----------------
const muldivSpec = {
  eyebrow: 'MATH · 乘除练习',
  heading: '数学乘除练习',
  lead: '乘法、除法、乘除混合专项练习：横式或竖式计算，可设数值范围、进位（退位）规则、题量与行列，每点一次「换一套」即时生成新题，支持打印并附参考答案。',
  generatorName: '乘除练习生成器',
  gridFormat: (cfg) => cfg.format,
  normalize(raw) {
    return {
      ...normalizeShared(raw),
      mode: pickValue(muldivModes, raw.mode, 'mul'),
      format: pickValue(muldivFormats, raw.format, 'horizontal'),
      max: pickValue(arithRanges, raw.max, 20),
      rule: pickValue(arithRules.map((r) => ({ value: r })), raw.rule, 'any'),
    }
  },
  groups(cfg) {
    return [
      { key: 'mode', label: '练习类型', value: cfg.mode, options: muldivModes },
      { key: 'format', label: '书写形式', value: cfg.format, options: muldivFormats },
      { key: 'max', label: '数值范围（两个数与计算结果均不超过上限）', value: cfg.max, options: arithRanges },
      {
        key: 'rule',
        label: '进位规则',
        value: cfg.rule,
        options: ruleOptions(arithRules, (r) => muldivRuleLabel(cfg.mode, r)),
      },
    ]
  },
  generate(cfg) {
    return generateMulDiv({
      mode: cfg.mode,
      max: cfg.max,
      rule: cfg.rule,
      count: cfg.count,
      seed: cfg.seed,
    })
  },
  sheetTitle: (cfg) => `${labelOf(arithRanges, cfg.max)}${labelOf(muldivModes, cfg.mode)}`,
  sheetMeta: (cfg) =>
    `${labelOf(muldivFormats, cfg.format)} · 进位规则：${muldivRuleLabel(cfg.mode, cfg.rule)} · 共 ${cfg.count} 题`,
  cardBody: (cfg, uniqueCount) =>
    `乘数为 1–9 的一位数且积不超过上限，被乘数、乘数都可取 1（如 1×8、8×1）；除法均为整除（商为正整数），除数在 1–9 之间、被除数不超过上限（如 8÷1、8÷8、1÷1）。进位判定：乘法某一位「数字 × 乘数 + 低位进位」满十即进位，除法某一位不够除需与下一位合起来再除即退位（乘数或除数为 1 时不进位也不退位）。调换乘数与被乘数的位置（如 2×8 与 8×2）各算一道不同的题，除法调换除数与商（如 12÷3 与 12÷4）同理；同一套内先出两个数都大于 1 的常规题，常规题出完才补充含 1 的题，所有不同算式各出一次后才重复，本套 ${cfg.count} 题中 ${uniqueCount} 题不重复。`,
  hint: '「换一套」不设次数上限，每点一次都会生成一套新题并更新题组编号；屏幕上「显示参考答案」：横式答案跟在等号后，乘法竖式答案在横线下方，除法竖式答案在商的位置；打印时答案单独成页，「只打印练习」适合发给学生。',
}

// ---------------- 时间单位换算 ----------------
const timeSpec = {
  eyebrow: 'MATH · 时间单位换算',
  heading: '时间单位换算',
  lead: '天、时、分、秒单位换算练习：基础换算只涉及相邻单位（1天 = 24时、1时 = 60分、1分 = 60秒）的整倍数换算，进阶换算含复合单位，可设题量与行列，无限「换一套」并支持打印。',
  generatorName: '时间换算生成器',
  gridFormat: () => 'text',
  normalize(raw) {
    return {
      ...normalizeShared(raw),
      level: pickValue(timeLevels, raw.level, 'basic'),
    }
  },
  groups(cfg) {
    return [{ key: 'level', label: '换算难度', value: cfg.level, options: timeLevels }]
  },
  generate(cfg) {
    return generateTimeConvert({ level: cfg.level, count: cfg.count, seed: cfg.seed })
  },
  sheetTitle: (cfg) => `时间单位换算（${timeLevelMeta[cfg.level].short}）`,
  sheetMeta: (cfg) => `${timeLevelMeta[cfg.level].hint} · 共 ${cfg.count} 题`,
  cardBody: (cfg, uniqueCount) =>
    `1天 = 24时，1时 = 60分，1分 = 60秒。${cfg.level === 'advanced' ? '进阶换算含复合单位，如「1时30分 = ( )分」与「90分 = ( )时( )分」。' : '基础换算只出现天↔时、时↔分、分↔秒的整倍数换算。'}同一套内优先不重复，本套 ${cfg.count} 题中 ${uniqueCount} 题不重复。`,
  hint: '「换一套」不设次数上限，每点一次都会生成一套新题并更新题组编号；屏幕上「显示参考答案」直接填在括号里，打印时括号留空，「只打印练习」适合发给学生。',
}

// ---------------- 认识钟表 ----------------
const clockSpec = {
  eyebrow: 'MATH · 认识钟表',
  heading: '认识钟表',
  lead: '看钟面写时刻练习：刻度可选整时与半时、5 分钟间隔或任意时刻，可设题量与行列，无限「换一套」并支持打印。',
  generatorName: '认识钟表生成器',
  gridFormat: () => 'clock',
  normalize(raw) {
    return {
      ...normalizeShared(raw),
      tick: pickValue(clockTicks, raw.tick, 'five'),
    }
  },
  groups(cfg) {
    return [{ key: 'tick', label: '钟面刻度', value: cfg.tick, options: clockTicks }]
  },
  generate(cfg) {
    return generateClock({ tick: cfg.tick, count: cfg.count, seed: cfg.seed })
  },
  sheetTitle: (cfg) => `认识钟表（${labelOf(clockTicks, cfg.tick)}）`,
  sheetMeta: (cfg) => `看钟面写时刻 · 共 ${cfg.count} 题`,
  cardBody: (cfg, uniqueCount) =>
    `钟面为 12 时制：整时与半时只出现分针指 12 或 6 的时刻；5 分钟间隔为分针落在 12 个大格刻度上；任意为 1 分钟的任意时刻。同一套内优先不重复，本套 ${cfg.count} 题中 ${uniqueCount} 题不重复。`,
  hint: '「换一套」不设次数上限，每点一次都会生成一套新题并更新题组编号；屏幕上「显示参考答案」在钟面下方显示时刻（如 3时30分），打印时钟面下方留空，「只打印练习」适合发给学生。',
}

// ---------------- 应用题 ----------------
const wordSpec = {
  eyebrow: 'MATH · 应用题',
  heading: '数学应用题',
  lead: '小学常见应用题专项练习：可按一至六年级适配出题（每年级限定可出的题型与数字范围），也可「不限年级」出全部 18 类；可选某一类单独出题或「混合生成」。每题附示意图与详细解题思路（图在上、思路在下单列，按年级调整讲解深度），显示答案时直接展开在题目下方；打印时解析同样印在每题下方。',
  generatorName: '应用题生成器',
  gridFormat: () => 'word',
  // 应用题题干较长，固定每题一行（单列），只保留「每页行数」可调
  colsFixed: 1,
  dimsLabel: '版面布局（每题一行，行数可选到 25 行）',
  normalize(raw) {
    const gradeNum = Number(raw.grade)
    const grade = Number.isInteger(gradeNum) && gradeNum >= 1 && gradeNum <= 6 ? gradeNum : 0
    const kind = pickValue(wordKindOptions(grade), raw.kind, WORD_MIX)
    return {
      ...normalizeShared(raw),
      cols: 1,
      grade,
      kind,
    }
  },
  groups(cfg) {
    return [
      {
        key: 'grade',
        label: '适用年级（按年级适配可出题型与数字范围）',
        value: cfg.grade,
        options: wordGrades,
      },
      {
        key: 'kind',
        label: '应用题类型',
        control: 'select',
        value: cfg.kind,
        options: wordKindOptions(cfg.grade),
      },
    ]
  },
  generate(cfg) {
    return generateWordProblems({ kind: cfg.kind, count: cfg.count, seed: cfg.seed, grade: cfg.grade })
  },
  sheetTitle: (cfg) => {
    const kindText = cfg.kind === WORD_MIX ? '混合生成' : wordProblemLabel(cfg.kind)
    return cfg.grade
      ? `应用题（${wordGradeLabel(cfg.grade)} · ${kindText}）`
      : `应用题（${kindText}）`
  },
  sheetMeta: (cfg) => `每题一行 · 共 ${cfg.count} 题`,
  cardBody: (cfg, uniqueCount) => {
    if (!cfg.grade) {
      return `共 18 类应用题：排队与间隔类（${wordProblemTypes
        .filter((t) => t.groupKey === 'interval')
        .map((t) => t.label.replace('问题', ''))
        .join('、')}）、数量关系类（${wordProblemTypes
        .filter((t) => t.groupKey === 'quantity')
        .map((t) => t.label.replace('问题', ''))
        .join('、')}）、经典模型类（${wordProblemTypes
        .filter((t) => t.groupKey === 'classic')
        .map((t) => t.label.replace('问题', ''))
        .join('、')}）与组数。${
        cfg.kind === WORD_MIX ? '当前为混合生成，每道题从 18 类中随机抽取。' : `当前只出「${wordProblemLabel(cfg.kind)}」。`
      }同一套内不重复，本套 ${cfg.count} 题中 ${uniqueCount} 题不重复。`
    }
    const kinds = wordKindsForGrade(cfg.grade)
    const labels = wordProblemTypes
      .filter((t) => kinds.includes(t.value))
      .map((t) => t.label.replace('问题', ''))
      .join('、')
    return `${wordGradeLabel(cfg.grade)}适配：可出 ${kinds.length} 类（${labels}），题面数字与答案均不超过 ${wordGradeCap(cfg.grade)}。${
      cfg.kind === WORD_MIX ? '当前为混合生成，每道题从本年级可出的类型中随机抽取。' : `当前只出「${wordProblemLabel(cfg.kind)}」。`
    }同一套内不重复，本套 ${cfg.count} 题中 ${uniqueCount} 题不重复。`
  },
  hint: '「换一套」不设次数上限，每点一次都会生成一套新题并更新题组编号；同套内不会出现重复题目。屏幕上「显示参考答案」在每题「答：」后显示答案，并在每题下方直接展开示意图与解题思路（单列：图在上、思路在下，按当前年级调整讲解深度）；打印「练习 + 答案」时解析同样印在每题下方，参考答案另起一页；「只打印练习」留出答语横线、不含答案与解析，适合发给学生。',
}

// ---------------- 趣味数学（数字开花题卡） ----------------
// 与其余六类参数化出题不同：题面为四张固定线稿题卡，按原比例等比缩放印在 A4 横向页面，
// 由视图走独立的图片预览分支；此处仍登记 spec 以保持题型注册表与侧栏文案统一。
const funSpec = {
  eyebrow: 'MATH · 趣味数学',
  heading: '趣味数学 · 数字开花',
  lead: '数字开花涂色题卡：花心得数随机生成（题目，始终显示），花瓣算式跟随花心自动生成且结果恒等于花心（答案，可显示 / 关闭）；字号与位置按原图实测标定，四张底图保留原图线稿轮廓与上下层关系，按正方形原始比例等比缩放居中排入 A4 横向页面。仅清除四角英文字母水印；第 4 张顶部「数字开花」四个字保留外轮廓、去除黑色填充（空心字）。',
  generatorName: '数字开花题卡',
  isImageType: true,
  groups(cfg) {
    return [
      { key: 'card', label: '题卡选择', value: cfg.card, options: funMathSelectionOptions },
    ]
  },
  normalize(raw) {
    const hit = funMathSelectionOptions.find((o) => String(o.value) === String(raw.card))
    // 保留公共字段的默认值，避免视图中依赖 count/cols/rows 的派生量出现 NaN（URL 只写 type 与 card）
    return { ...normalizeShared(raw), card: hit ? hit.value : FUN_MATH_ALL }
  },
  generate(cfg) {
    return { problems: [], uniqueCount: 0, pages: selectedFunMathPages(cfg.card) }
  },
  sheetTitle: (cfg) =>
    cfg.card === FUN_MATH_ALL ? '数字开花（共 4 张题卡）' : selectedFunMathPages(cfg.card)[0].title,
  sheetMeta: (cfg) => `A4 横向 · 原图等比缩放 · 共 ${selectedFunMathPages(cfg.card).length} 页`,
  cardBody: (cfg) =>
    `共 ${funMathPages.length} 张「数字开花」涂色题卡：花心得数随机生成（4–9），花瓣同步生成结果等于花心的 10 以内加减算式（第 4 张印完整等式），字号与位置按原图文字包围盒实测标定；底图保留原图轮廓、线稿细节与上下层关系，仅清除四角英文字母水印，第 4 张顶部「数字开花」四个字保留外轮廓、去除黑色填充。原图保持正方形原始比例，等比缩放到 200 mm 高居中排入 297 × 210 mm 的 A4 横向页面；当前显示 ${selectedFunMathPages(cfg.card).length} 页。${
      cfg.ans ? '当前显示花瓣算式（答案）' : '当前已关闭答案（花瓣留空，学生按花心自行写出算式并涂色）'
    }，可在下方切换；点「换一套」重新随机生成花心与花瓣算式。`,
  hint: '花心数字随机生成、花瓣算式跟随花心自动生成；「换一套」不设次数上限。「关闭答案」隐藏花瓣算式留空花瓣，花心数字始终显示，打印跟随当前答案状态。文字字号与位置按原图实测，不覆盖原图花瓣轮廓。预览栏按 A4 横向显示整张题卡，视口不够宽时可在预览图上按住鼠标左键左右拖动查看；打印使用 A4 横向、缩放 100%、关闭浏览器页眉页脚，每张题卡各占一页。',
}

export const practiceSpecs = {
  arith: arithSpec,
  chain: chainSpec,
  muldiv: muldivSpec,
  time: timeSpec,
  clock: clockSpec,
  word: wordSpec,
  fun: funSpec,
}

export const getPracticeSpec = (type) => practiceSpecs[type] || practiceSpecs.arith
