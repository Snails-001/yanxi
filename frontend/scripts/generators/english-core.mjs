// 英语题库生成引擎：由分级词表与语法规则表派生填空题、选择题、判断题。
// 解析给出词性、词义与拼写线索（或语法依据），避免只复述答案。

const WORD_POS = new Map([
  ['one', '数词'], ['two', '数词'], ['three', '数词'], ['four', '数词'], ['five', '数词'],
  ['six', '数词'], ['seven', '数词'], ['eight', '数词'], ['nine', '数词'], ['ten', '数词'],
  ['first', '序数词'], ['second', '序数词'], ['third', '序数词'], ['fourth', '序数词'], ['fifth', '序数词'],
  ['sixth', '序数词'], ['seventh', '序数词'], ['eighth', '序数词'], ['ninth', '序数词'], ['tenth', '序数词'],
  ['I', '代词'], ['you', '代词'], ['he', '代词'], ['she', '代词'], ['it', '代词'], ['we', '代词'], ['they', '代词'],
  ['my', '物主代词'], ['your', '物主代词'], ['his', '物主代词'], ['her', '物主代词'], ['our', '物主代词'], ['their', '物主代词'],
  ['in', '介词'], ['on', '介词'], ['under', '介词'], ['near', '介词'], ['behind', '介词'], ['between', '介词'],
  ['at', '介词'], ['for', '介词'], ['to', '介词'], ['with', '介词'], ['by', '介词'], ['from', '介词'],
  ['and', '连词'], ['but', '连词'], ['or', '连词'],
  ['hello', '感叹词'], ['goodbye', '感叹词'], ['sorry', '感叹词'],
  ['run', '动词'], ['jump', '动词'], ['swim', '动词'], ['play', '动词'], ['read', '动词'],
  ['write', '动词'], ['sing', '动词'], ['dance', '动词'], ['draw', '动词'], ['clean', '动词'],
  ['get up', '动词短语'], ['go to school', '动词短语'], ['have lunch', '动词短语'], ['go home', '动词短语'],
  ['go to bed', '动词短语'], ['do homework', '动词短语'], ['watch TV', '动词短语'], ['play sports', '动词短语'],
  ['went', '动词过去式'], ['did', '动词过去式'], ['had', '动词过去式'], ['saw', '动词过去式'],
  ['ate', '动词过去式'], ['bought', '动词过去式'], ['took', '动词过去式'], ['came', '动词过去式'],
  ['gave', '动词过去式'], ['wrote', '动词过去式'], ['read', '动词过去式'], ['played', '动词过去式'],
  ['learn', '动词'], ['remember', '动词'], ['forget', '动词'], ['understand', '动词'],
  ['improve', '动词'], ['practise', '动词'], ['discuss', '动词'], ['explain', '动词'],
  ['recycle', '动词'], ['protect', '动词'],
  ['red', '颜色形容词'], ['blue', '颜色形容词'], ['green', '颜色形容词'], ['yellow', '颜色形容词'],
  ['black', '颜色形容词'], ['white', '颜色形容词'], ['pink', '颜色形容词'], ['brown', '颜色形容词'],
  ['sunny', '天气形容词'], ['rainy', '天气形容词'], ['cloudy', '天气形容词'], ['windy', '天气形容词'], ['snowy', '天气形容词'],
  ['warm', '形容词'], ['hot', '形容词'], ['cool', '形容词'], ['cold', '形容词'],
  ['always', '频度副词'], ['usually', '频度副词'], ['often', '频度副词'], ['sometimes', '频度副词'], ['never', '频度副词'],
  ['happy', '形容词'], ['sad', '形容词'], ['angry', '形容词'], ['excited', '形容词'],
  ['tired', '形容词'], ['worried', '形容词'], ['bored', '形容词'], ['surprised', '形容词'],
  ['taller', '比较级'], ['shorter', '比较级'], ['bigger', '比较级'], ['smaller', '比较级'],
  ['longer', '比较级'], ['older', '比较级'], ['younger', '比较级'], ['stronger', '比较级'],
])

const SPELLING_HINTS = [
  ['ee', '含字母组合 ee，两 e 相邻'], ['oo', '含字母组合 oo，两 o 相邻'],
  ['sh', '含字母组合 sh'], ['ch', '含字母组合 ch'], ['th', '含字母组合 th'],
  ['ph', '含字母组合 ph'], ['ng', '含字母组合 ng'], ['ck', '含字母组合 ck'],
]

function wordNote(word) {
  const hits = SPELLING_HINTS.filter(([p]) => word.toLowerCase().includes(p))
  if (hits.length) return `拼写注意其中的「${hits[0][0]}」（${hits[0][1]}）`
  const pair = word.toLowerCase().match(/([a-z])\1/)
  if (pair) return `注意双写字母「${pair[1]}${pair[1]}」`
  if (word.includes(' ')) return '这是两个词组成的短语，中间留一个空格'
  return `共 ${word.length} 个字母，首字母是 ${word[0].toUpperCase()}`
}

function wordPos(word, cn) {
  if (WORD_POS.has(word)) return WORD_POS.get(word)
  if (cn.endsWith('的')) return '形容词'
  if (cn.startsWith('在') || cn.includes('……')) return '介词'
  if (cn.startsWith('去') || cn.startsWith('做') || cn.startsWith('吃') || cn.startsWith('买')) return '动词'
  if (cn.endsWith('星期') || cn.endsWith('月') || cn.includes('钟')) return '名词'
  return '名词'
}

export function wordFacts(rows) {
  const words = rows.map((r) => r[0])
  const meanings = rows.map((r) => r[1])
  const out = []
  for (const [word, cn] of rows) {
    const pos = wordPos(word, cn)
    const note = wordNote(word)
    out.push({
      k: '词汇理解',
      q: `单词「${word}」的中文意思是（　　）。`,
      a: cn, d: meanings, lv: 1,
      e: `「${word}」是${pos}，中文意思是「${cn}」；${note}。`,
    })
    out.push({
      k: '词汇拼写',
      q: `「${cn}」的英文单词是（　　）。`,
      a: word, d: words, lv: 1,
      e: `「${cn}」对应的英文是 ${word}（${pos}）；${note}。`,
    })
  }
  return out
}

export function grammarFacts(rows, defaultKnowledge = '语法与句型') {
  return rows.map(([q, a, d, e, knowledge, lv]) => ({
    k: knowledge || defaultKnowledge,
    q: q.includes('（　　）') ? q : `${q}　答案：（　　）`,
    a, d, e, lv: lv || 2,
  }))
}
