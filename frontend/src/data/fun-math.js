// 趣味数学专项（数字开花）：四张题卡底图保留原图线稿与上下层关系，按原始长宽比等比缩放居中印在 A4 横向页面。
// 原图为正方形（2508 × 2508），等比压缩到 2000 × 2000 WebP 存于 public/fun-math/，
// 200 mm 图高对应约 254 dpi，满足 A4 打印清晰度且不改变原图比例。
// 仅清除四角英文字母水印并清理原图花心/花瓣内的文字；花瓣、花心轮廓与其余线稿元素的位置、遮挡关系均为原图。
// 花心得数按 seed 随机生成且同一张卡内互不重复（题目，始终显示），花瓣算式跟随花心自动生成（答案，可显示 / 关闭），
// 字号与位置由 fun-math-layout.js 按原图文字包围盒实测标定，由 fun-math-generate.js 确定性生成。

export const FUN_MATH_FORMAT = 'landscape'
// A4 横向 297 × 210 mm；正方形题卡按短边等比缩放，图高 200 mm（上下各留 5 mm 安全边）
export const FUN_MATH_SHEET = Object.freeze({
  widthMm: 297,
  heightMm: 210,
  imageHeightMm: 200,
})

export const funMathPages = Object.freeze([
  {
    id: 'flower-1',
    no: 1,
    title: '数字开花（一）',
    src: '/fun-math/flower-1-clean.webp',
    desc: '花心得数随机生成且同卡内互不重复，花瓣算式跟随花心自动生成并结果相等；找出与花心相符的花瓣并涂色。',
  },
  {
    id: 'flower-2',
    no: 2,
    title: '数字开花（二）',
    src: '/fun-math/flower-2-clean.webp',
    desc: '小火车花盆里的 5 朵花，花心得数随机生成且互不重复，花瓣为 10 以内加减算式。',
  },
  {
    id: 'flower-3',
    no: 3,
    title: '数字开花（三）',
    src: '/fun-math/flower-3-clean.webp',
    desc: '花园里的 5 朵花，花心得数随机生成且互不重复，花瓣为 10 以内加减算式。',
  },
  {
    id: 'flower-4',
    no: 4,
    title: '数字开花（四）· 带等式',
    src: '/fun-math/flower-4-clean.webp',
    desc: '花心得数随机生成且同卡内互不重复，花瓣印有跟随生成的完整等式（如 1+4=5）；顶部「数字开花」四个字保留外轮廓、去除黑色填充。',
  },
])

export const FUN_MATH_ALL = 'all'
export const funMathSelectionOptions = Object.freeze([
  { value: FUN_MATH_ALL, label: '全部 4 张' },
  ...funMathPages.map((p) => ({ value: p.id, label: `第 ${p.no} 张` })),
])

export function selectedFunMathPages(selection) {
  if (selection === FUN_MATH_ALL) return [...funMathPages]
  const hit = funMathPages.find((p) => p.id === selection)
  return hit ? [hit] : [...funMathPages]
}

export const funMathSheetStyle = Object.freeze({
  width: `${FUN_MATH_SHEET.widthMm}mm`,
  height: `${FUN_MATH_SHEET.heightMm}mm`,
})

export const funMathImageStyle = Object.freeze({
  height: `${FUN_MATH_SHEET.imageHeightMm}mm`,
})
