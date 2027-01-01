// 解析补强：对过简的解析补充可核验的解题方法或辨析依据，不臆造例句与事实。
// 仅在生成题落盘前调用；手写题已逐题精校，不经过此处。

function hintFor(subjectKey, type, knowledge) {
  if (subjectKey === 'math') {
    if (knowledge.includes('表内乘法') || knowledge.includes('表内除法')) {
      return '可交换两个因数的位置或用乘法口诀再验算一遍，确保结果准确。'
    }
    if (type === '应用题') return '解题时先找准已知量与所求量，列式后核对单位并写答句。'
    return '先看清已知条件与运算顺序，再按法则逐步计算并核对结果。'
  }

  if (subjectKey === 'chinese') {
    if (knowledge.includes('错别字')) return '辨析时结合字义与词语搭配，先找出形近或音近的误用字。'
    if (knowledge.includes('设问') || knowledge.includes('反问') || knowledge.includes('修辞') || knowledge.includes('说明方法')) {
      return '辨析时先抓句式特点或说明手法，再联系具体语境判断。'
    }
    if (knowledge.includes('文学常识')) return '记忆时把作者、朝代（或国别）与篇名对应起来，避免混淆。'
    return '结合词义、句法规则和具体语境逐项辨析。'
  }

  if (knowledge.includes('词汇')) return '结合词性、字母组合和常见搭配记忆，避免只背中文意思。'
  if (knowledge.includes('介词')) return '区分介词表示的位置或时间关系，再看后面的宾语是地点还是时刻。'
  if (knowledge.includes('代词') || knowledge.includes('be 动词')) return '先确定主语的人称和数，再核对相应的动词形式或代词格。'
  return '结合主语人称、时态标志词与固定搭配核对答案。'
}

export function polishAnalysis(question, subjectKey) {
  if (question.analysis && question.analysis.length >= 16) return question
  const base = (question.analysis || '').trim()
  const sep = /[。！？]$/.test(base) ? '' : '。'
  const hint = hintFor(subjectKey, question.type, question.knowledge)
  return { ...question, analysis: `${base}${sep}${hint}` }
}
