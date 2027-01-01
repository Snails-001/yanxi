// 轻量展示标签：与小体积组件共用，避免为了一个标签把整套题库拉进首屏包
export const difficultyLabels = { 1: '基础', 2: '进阶', 3: '挑战' }

export function difficultyLabel(d) {
  return difficultyLabels[d] || '基础'
}
