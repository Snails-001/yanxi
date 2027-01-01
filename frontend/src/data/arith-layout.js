// 加减练习版面配置：竖式块列宽规则集中在此，页面与后续新增题型统一从这里读取。
//
// 规则：竖式数字列按本套数值范围的最大位数预留（至少两位，如 20/50 以内 → 2 位、
// 100 以内 → 3 位、1000 以内 → 4 位、1 万以内 → 5 位），同一套题内所有竖式块等宽。
// 这样一位数答案（如 5+3=8）与两位数答案（如 8+6=14）的竖式块宽度一致，不会因为
// 进位多出一位而整块变宽，看起来像被缩放。

export const arithVerticalLayout = {
  // 第一列：运算符（+ / -）占位宽度
  opWidthEm: 1.25,
  // 运算符列与数字列的间距
  columnGapEm: 0.3,
  // 数字列至少预留的位数：一位数答案与两位数答案的竖式块等宽
  minDigits: 2,
  // 数字列宽度的计量单位：ch（等宽字体下 1ch = 一位数字宽）
  digitUnit: 'ch',
}

// 数值范围上限 → 竖式数字列位数：取上限的位数，且不少于 minDigits。
// 例如 10/20/50 → 2 位，100 → 3 位，1000 → 4 位，10000 → 5 位；新增更大范围自动适配。
export function verticalDigits(max, layout = arithVerticalLayout) {
  const n = Math.abs(Math.trunc(Number(max) || 0))
  return Math.max(layout.minDigits, String(n).length)
}

// 绑定到 .arith 容器上的 CSS 变量集合（styles/main.css 的 .arith-v 读取这些变量）：
//   --v-op-w    第一列运算符列宽（em）
//   --v-digits  第二列数字列位数，与 --v-digit-w 组合成 calc(N * 1ch)
//   --v-digit-w 一位数字的宽度（由 digitUnit 决定，默认 1ch）
//   --v-gap     两列间距（em）
export function verticalLayoutVars(max, layout = arithVerticalLayout) {
  return {
    '--v-digits': String(verticalDigits(max, layout)),
    '--v-op-w': `${layout.opWidthEm}em`,
    '--v-digit-w': `1${layout.digitUnit}`,
    '--v-gap': `${layout.columnGapEm}em`,
  }
}
