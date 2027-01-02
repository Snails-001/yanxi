// 语文题库生成引擎：由结构化事实表派生填空题、选择题、判断题。
// 每条事实含：k 知识点、q 含「（　　）」的题干、a 正确答案、d 干扰项池、e 解析、lv 难度。

import { choice } from './utils.mjs'

export function factToQuestion(fact, type, rand) {
  const { k, q, a, d, e, lv } = fact
  if (!q.includes('（　　）')) throw new Error(`事实题干缺少填空位：${q}`)
  const distractors = d.filter((v) => String(v) !== String(a))

  if (type === '填空题') {
    return {
      type, difficulty: lv, knowledge: k, stem: q,
      answer: String(a), analysis: e,
    }
  }

  if (type === '选择题') {
    const c = choice(String(a), distractors, rand)
    if (!c) return null
    return {
      type, difficulty: lv, knowledge: k, stem: q,
      options: c.options, answer: c.answer,
      analysis: `${e}所以选 ${c.answer}。`,
    }
  }

  if (type === '判断题') {
    const ok = rand() > 0.5
    const shown = ok ? String(a) : String(distractors[Math.floor(rand() * distractors.length)])
    if (shown === String(a)) return null
    // 判断题题干不留空括号：所有「（　　）」都填入展示值。
    // 多空关联词题按「……」拆开依次填入各空（如「虽然 / 但是」），避免第二空残留「（　　）」。
    const blankCount = q.split('（　　）').length - 1
    const pairParts = shown.split('……').filter(Boolean)
    let stem = q
    if (blankCount > 1 && pairParts.length === blankCount) {
      for (const part of pairParts) stem = stem.replace('（　　）', part)
    } else {
      stem = stem.replaceAll('（　　）', shown)
    }
    // 关联词事实以「应填」收尾，判断题是完整陈述句，去掉该后缀
    stem = stem.replace(/」应填$/, '」')
    return {
      type, difficulty: lv, knowledge: k,
      stem,
      answer: ok ? '对' : '错',
      analysis: ok ? `${e}题中表述正确。` : `${e}题中填「${shown}」不对，正确答案是「${a}」。`,
    }
  }
  return null
}

// 由诗句表派生 4 类事实：补下句、补上句、作者、篇名
export function poemFacts(poems) {
  const authors = [...new Set(poems.map((p) => p[2]))]
  const titles = [...new Set(poems.map((p) => p[3]))]
  const firsts = poems.map((p) => p[0])
  const seconds = poems.map((p) => p[1])
  const out = []
  for (const [up, down, author, title, dynasty] of poems) {
    const source = `出自${dynasty}代${author}《${title}》：「${up}，${down}。」`
    out.push({
      k: '古诗默写', q: `补写诗句：「${up}，（　　）。」`, a: down,
      d: [...seconds, ...firsts],
      e: `${source}默写时先想下句描写的景物或情感，再逐字核对，不写错别字。`, lv: 1,
    })
    out.push({
      k: '古诗默写', q: `补写诗句：「（　　），${down}。」`, a: up,
      d: [...firsts, ...seconds],
      e: `${source}由上句引出下句，注意上下句的对仗与顺序。`, lv: 2,
    })
    out.push({
      k: '古诗积累', q: `「${up}，${down}」的作者是（　　）。`, a: author,
      d: authors,
      e: `这两句出自${dynasty}代诗人${author}的《${title}》；记作者时可与朝代、篇名一起记。`, lv: 1,
    })
    out.push({
      k: '文学常识', q: `「${up}，${down}」出自（　　）的《${title}》。`, a: `${dynasty}代${author}`,
      d: [...new Set(poems.map((p) => `${p[4]}代${p[2]}`))],
      e: `《${title}》是${dynasty}代${author}的作品；答题要同时核对朝代与作者。`, lv: 2,
    })
  }
  return out
}

// 偏旁表意提示：帮助学生由形旁推知字义，而非机械背诵
const RADICAL_HINT = {
  木: '「木」旁多与树木、木制品有关',
  氵: '「氵」是三点水，多与水有关',
  艹: '「艹」是草字头，多与草木植物有关',
  讠: '「讠」是言字旁，多与说话、语言有关',
  亻: '「亻」是单人旁，多与人有关',
  女: '「女」旁多与女性有关',
  口: '「口」旁多与嘴或围合有关',
  日: '「日」旁多与太阳、时间有关',
  月: '「月」旁多与月亮或身体部位有关',
  雨: '「雨」字头多与天气、降水有关',
  山: '「山」旁多与山石、地势有关',
  土: '「土」旁多与土地、泥土有关',
  田: '「田」旁多与田地、农事有关',
  禾: '「禾」旁多与庄稼、谷物有关',
  鸟: '「鸟」旁多与鸟类有关',
  鱼: '「鱼」旁多与鱼类有关',
  马: '「马」旁多与马有关',
  牛: '「牛」旁多与牛有关',
  羊: '「羊」旁多与羊有关',
  风: '「风」旁多与风有关',
  戈: '「戈」旁多与兵器、动作有关',
  工: '「工」旁多与工具、劳作有关',
  大: '「大」部多与大小、人的姿态有关',
  人: '「人」部多与人有关',
  一: '「一」是横部，作部首时笔画为横',
  二: '「二」部由两横组成',
  十: '「十」部由横竖相交组成',
  丨: '「丨」是竖部，作部首时笔画为竖',
}

const TONES = { ā: '一声', á: '二声', ǎ: '三声', à: '四声', ē: '一声', é: '二声', ě: '三声', è: '四声',
  ī: '一声', í: '二声', ǐ: '三声', ì: '四声', ō: '一声', ó: '二声', ǒ: '三声', ò: '四声',
  ū: '一声', ú: '二声', ǔ: '三声', ù: '四声', ǖ: '一声', ǘ: '二声', ǚ: '三声', ǜ: '四声', ü: '一声' }

function toneOf(pinyin) {
  for (const [ch, tone] of Object.entries(TONES)) {
    if (pinyin.includes(ch)) return tone
  }
  return '轻声'
}

// 由汉字表派生拼音、笔画、偏旁 3 类事实，解析给出认读、数画或形旁依据
export function hanziFacts(rows) {
  const py = rows.map((r) => r[1])
  const strokes = rows.map((r) => String(r[2]))
  const radicals = [...new Set(rows.map((r) => r[3]))]
  const nums = ['2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']
  const out = []
  for (const [zi, pinyin, n, radical] of rows) {
    out.push({
      k: '汉语拼音', q: `「${zi}」字的正确读音是（　　）。`, a: pinyin,
      d: py, e: `「${zi}」读作 ${pinyin}，声调是${toneOf(pinyin)}；拼读时先读准声母和韵母，再标声调。`, lv: 1,
    })
    out.push({
      k: '笔画', q: `「${zi}」字一共有（　　）画。`, a: String(n),
      d: nums, e: `按规范笔顺逐笔数，「${zi}」共 ${n} 画；连笔不能算作一画，要一笔一笔地数。`, lv: 2,
    })
    out.push({
      k: '偏旁部首', q: `「${zi}」字的偏旁是（　　）。`, a: radical,
      d: radicals,
      e: `「${zi}」的偏旁是「${radical}」，${RADICAL_HINT[radical] || '可结合字形与字义记忆部首'}。`, lv: 2,
    })
  }
  return out
}

// 由成语表派生「补充成语」与「释义」两类事实
export function idiomFacts(rows) {
  const meanings = rows.map((r) => r[1])
  const allChars = [...new Set(rows.map((r) => r[0]).join('').split(''))]
  const out = []
  for (const [idiom, meaning, keyChar] of rows) {
    const blank = idiom.replace(keyChar, '（　　）')
    out.push({
      k: '成语积累', q: `把成语补充完整：${blank}`, a: keyChar,
      d: allChars,
      e: `成语「${idiom}」的意思是：${meaning}。补字时结合整体词义，不要只凭单个字猜。`, lv: 1,
    })
    out.push({
      k: '成语释义', q: `成语「${idiom}」的意思是（　　）。`, a: meaning,
      d: meanings, e: `「${idiom}」：${meaning}。可联系出处或造句来巩固词义。`, lv: 2,
    })
  }
  return out
}

// 由反义词、量词、词语释义、文学常识等二元组派生事实
export function pairFacts(rows, knowledge, stemFn, poolKind = 'right') {
  const left = rows.map((r) => r[0])
  const right = rows.map((r) => r[1])
  const pool = poolKind === 'left' ? left : right
  return rows.map(([a, b]) => {
    let e
    if (knowledge === '反义词') {
      e = `「${a}」与「${b}」词义相对，是一组反义词；先弄清「${a}」的意思，再找意义相反的词。`
    } else if (knowledge === '量词' || knowledge === '量词搭配') {
      e = `「一${b}${a}」中「${b}」是搭配「${a}」的常用量词；量词要依据事物的形状、单位来选用。`
    } else {
      e = `「${a}」与「${b}」相配对，可结合词义和具体语境来记忆。`
    }
    return { k: knowledge, q: stemFn(a, b), a: String(b), d: pool.map(String), e, lv: 2 }
  })
}
