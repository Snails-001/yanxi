import { reactive } from 'vue'

// 看拼音写词的「书写位逐位打字」作答：一个词一组括号，括号内每个拼音正下方一个位，可单独输入一个字，
// 全部存在模块级响应式对象里（A4 多页与小册子各页共用；切换版式 / 翻页不丢）。
// 键 = 词（各音节以空格连接）+ '#' + 音节序号，整词去重后词文本唯一，故键稳定；
// 作答本身只存于内存，可由「打印记录」手动保存快照并在恢复记录时回填，刷新页面即清空。
const answers = reactive({})

export function pinyinAnswerKey(word, index) {
  const text = Array.isArray(word) ? word.join(' ') : String(word ?? '')
  return `${text}#${index}`
}

export function clearAnswers() {
  for (const key of Object.keys(answers)) delete answers[key]
}

// 手动保存打印记录时导出快照；恢复记录时回填（不残留之前的旧作答）
export function snapshotAnswers() {
  return { ...answers }
}

export function restoreAnswers(map) {
  clearAnswers()
  if (map && typeof map === 'object' && !Array.isArray(map)) {
    for (const [key, val] of Object.entries(map)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
      if (typeof val === 'string' && val) answers[key] = val.slice(0, 10)
    }
  }
}

export function usePinyinAnswers() {
  const getAnswer = (key) => answers[key] || ''
  const setAnswer = (key, value) => {
    const ch = String(value ?? '')
    if (ch) answers[key] = ch
    else delete answers[key]
  }
  return { answers, getAnswer, setAnswer, clearAnswers, snapshotAnswers, restoreAnswers }
}
