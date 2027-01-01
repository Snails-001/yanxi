import { reactive } from 'vue'

// 题目练习的作答状态：按题目 id 存在内存里，翻页 / 切筛选后回来仍保留本次作答。
// 不写本地存储，刷新页面即清空。
const store = reactive({})

function blank() {
  return {
    values: [], // 填空题 / 计算题各空的输入
    choice: '', // 选择题所选项字母
    judge: '', // 判断题「对 / 错」
    text: '', // 计算题无空位、应用题的作答文本
    submitted: false,
    correct: null,
    revealed: false,
    userText: '',
  }
}

export function useQuestionPractice() {
  function stateOf(id) {
    if (!store[id]) store[id] = blank()
    return store[id]
  }

  function reset(id) {
    Object.assign(stateOf(id), blank())
  }

  // 全部重新作答：清空题目的作答与判定（错题本不受影响）。
  // 传入 ids 时只清这些题目（学科页传本学科全部题目），不传则清空内存里所有作答。
  // 逐项 Object.assign 保持状态对象引用不变，题目卡无需重新挂载；
  // values 保留原长度，避免清空后输入框绑定的下标失效。
  // 返回被清空的「已作答」题目数（提交过 / 看过答案 / 填过内容）。
  function resetAll(ids) {
    const keys = Array.isArray(ids) ? ids.filter((id) => store[id]) : Object.keys(store)
    let cleared = 0
    keys.forEach((id) => {
      const s = store[id]
      const len = Array.isArray(s.values) ? s.values.length : 0
      const answered =
        s.submitted ||
        s.revealed ||
        !!s.choice ||
        !!s.judge ||
        !!String(s.text || '').trim() ||
        s.values.some((v) => String(v || '').trim())
      if (answered) cleared += 1
      Object.assign(s, blank())
      s.values = Array.from({ length: len }, () => '')
    })
    return cleared
  }

  return { stateOf, reset, resetAll }
}
