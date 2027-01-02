// 题库生成器公共工具：确定性随机、选项组装、题干去重。
// 使用固定种子，保证每次生成结果完全一致、可复现。

export function makeRand(seed) {
  let a = seed >>> 0
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function hashSeed(...parts) {
  let h = 2166136261
  for (const part of parts) {
    const s = String(part)
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i)
      h = Math.imul(h, 16777619)
    }
  }
  return h >>> 0
}

export function randInt(rand, min, max) {
  return min + Math.floor(rand() * (max - min + 1))
}

export function shuffle(arr, rand) {
  const out = arr.slice()
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// 从候选池中取 n 个不重复项（按值去重）
export function sample(pool, n, rand) {
  const seen = new Set()
  const unique = []
  for (const item of pool) {
    if (!seen.has(item)) {
      seen.add(item)
      unique.push(item)
    }
  }
  return shuffle(unique, rand).slice(0, n)
}

// 组选择题：把正确项与 3 个去重干扰项打乱，返回带 A./B./C./D. 前缀的选项与答案字母
export function choice(correct, distractors, rand) {
  const others = []
  const seen = new Set([String(correct)])
  for (const d of distractors) {
    const s = String(d)
    if (!seen.has(s)) {
      seen.add(s)
      others.push(s)
    }
  }
  if (others.length < 3) return null
  const all = shuffle([String(correct), ...sample(others, 3, rand)], rand)
  const letters = ['A', 'B', 'C', 'D']
  const idx = all.indexOf(String(correct))
  return {
    options: all.map((v, i) => `${letters[i]}. ${v}`),
    answer: letters[idx],
  }
}

// 组题：按 (学科, 年级, 题型, 序号) 编号，题干去重后返回指定数量
// gen(rand, seq) 返回不含 id 的题目对象（含 type/difficulty/knowledge/stem/answer/analysis，选择题含 options）
// salt 区分同组配额的多轮生成（如配额组与常规组），避免种子相同产出重复序列
export function buildGroup({ subject, grade, type, count, startSeq = 7, excludeStems = [], gen, salt = 'bank-v1' }) {
  const rand = makeRand(hashSeed(subject, grade, type, salt))
  const out = []
  const seenStem = new Set([...excludeStems].map((s) => String(s).replace(/\s+/g, '')))
  let tries = 0
  const maxTries = count * 400
  while (out.length < count && tries < maxTries) {
    tries += 1
    const q = gen(rand, out.length + 1)
    if (!q || !q.stem) continue
    const key = q.stem.replace(/\s+/g, '')
    if (seenStem.has(key)) continue
    if (q.type === '选择题') {
      if (!Array.isArray(q.options) || q.options.length !== 4) continue
      if (!['A', 'B', 'C', 'D'].includes(q.answer)) continue
    } else if (q.type === '判断题') {
      if (q.answer !== '对' && q.answer !== '错') continue
    } else if (!q.answer) {
      continue
    }
    seenStem.add(key)
    const seq = String(startSeq + out.length).padStart(2, '0')
    out.push({
      id: `${subject}-${grade}-${seq}`,
      type,
      difficulty: q.difficulty || 2,
      knowledge: q.knowledge,
      stem: q.stem,
      ...(q.options ? { options: q.options } : {}),
      answer: q.answer,
      analysis: q.analysis,
    })
  }
  if (out.length < count) {
    throw new Error(`生成不足：${subject} 年级${grade} ${type} 仅 ${out.length}/${count}（尝试 ${tries} 次）`)
  }
  return out
}
