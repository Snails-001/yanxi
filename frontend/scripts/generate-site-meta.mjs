// 从题库生成首页轻量元数据（仅统计与展示字段，不含题目正文），
// 让首页首屏不必同步加载 1.9 MB 题库；题目与「今日一题」在首页挂载后按需异步加载。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { subjectList, stats, getGrade } = await import('../src/data/index.js')

const meta = {
  stats: stats(),
  subjects: subjectList.map((subject) => ({
    key: subject.key,
    name: subject.name,
    enName: subject.enName,
    tagline: subject.tagline,
    description: subject.description,
    count: subject.grades.reduce((sum, g) => sum + g.questions.length, 0),
    modules: subject.grades[0].modules.length,
  })),
  grades: [1, 2, 3, 4, 5, 6].map((grade) => {
    const row = { grade, name: '' }
    for (const key of ['chinese', 'math', 'english']) {
      const g = getGrade(key, grade)
      row.name = g.name
      row[key] = g.modules.slice(0, 3).map((m) => m.name).join('、')
    }
    return row
  }),
}

const header = '// 由 scripts/generate-site-meta.mjs 自动生成，请勿手工编辑；执行 npm run gen:meta 更新\n'
fs.writeFileSync(
  path.join(root, 'src/data/site-meta.js'),
  `${header}export const siteMeta = ${JSON.stringify(meta, null, 2)}\n`,
  'utf8'
)
console.log(`site-meta 已生成：${meta.stats.questions} 题，${meta.stats.types} 题型`)
