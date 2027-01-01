<script setup>
import { computed, ref, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import QuestionCard from '../components/QuestionCard.vue'
import { siteMeta } from '../data/site-meta.js'
import { site, homeSteps, homeHighlights, audience, faqs } from '../data/site.js'

// 题库体积较大，首页先用 3 KB 元数据即时渲染，挂载后再异步加载完整题库与「今日一题」
const bank = ref(null)
onMounted(async () => {
  bank.value = await import('../data/index.js')
})

const statList = computed(() => {
  const s = bank.value ? bank.value.stats() : siteMeta.stats
  return [
    { value: s.questions, label: '道题目，含完整解析' },
    { value: `${s.grades} 个`, label: '年级，按课标顺序编排' },
    { value: `${s.subjects} 科`, label: '数学、语文、英语' },
    { value: `${s.templates} 份`, label: '可打印书写用纸' },
  ]
})

const subjectCards = computed(() => {
  if (!bank.value) return siteMeta.subjects
  return bank.value.subjectList.map((subject) => ({
    key: subject.key,
    name: subject.name,
    enName: subject.enName,
    tagline: subject.tagline,
    description: subject.description,
    count: subject.grades.reduce((sum, g) => sum + g.questions.length, 0),
    modules: subject.grades[0].modules.length,
  }))
})

const gradeRows = computed(() => {
  if (!bank.value) return siteMeta.grades
  const getGrade = bank.value.getGrade
  return [1, 2, 3, 4, 5, 6].map((grade) => {
    const row = { grade, name: '' }
    ;['chinese', 'math', 'english'].forEach((key) => {
      const g = getGrade(key, grade)
      row.name = g.name
      row[key] = g.modules.slice(0, 3).map((m) => m.name).join('、')
    })
    return row
  })
})

const today = computed(() => (bank.value ? bank.value.dailyQuestion() : null))
</script>

<template>
  <div>
    <section class="page-head">
      <div class="wrap">
        <span class="eyebrow">小学 1–6 年级</span>
        <h1>{{ site.fullName }}</h1>
        <p class="lead">{{ site.description }}</p>
        <div class="btn-row" style="margin-top: 28px">
          <RouterLink to="/chinese" class="btn btn--solid">开始练习</RouterLink>
          <RouterLink to="/templates" class="btn">浏览模板库</RouterLink>
        </div>
      </div>
    </section>

    <section class="section section--tight">
      <div class="wrap">
        <div class="stat-row">
          <div v-for="item in statList" :key="item.label" class="stat">
            <div class="stat__value">{{ item.value }}</div>
            <div class="stat__label">{{ item.label }}</div>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>三科题库</h2>
          <span class="more muted small">每科按年级分 6 组，含能力目标与知识模块</span>
        </div>
        <div class="grid grid-3">
          <RouterLink
            v-for="item in subjectCards"
            :key="item.key"
            :to="`/${item.key}`"
            class="card card--link"
          >
            <div class="card__meta">{{ item.enName }}</div>
            <h3 class="card__title">{{ item.name }}</h3>
            <p class="card__body">{{ item.tagline }}</p>
            <p class="card__body" style="margin-top: 12px">{{ item.description }}</p>
            <div class="tag-row" style="margin-top: 16px">
              <span class="tag">{{ item.count }} 道题</span>
              <span class="tag">1–6 年级</span>
              <span class="tag">每组 {{ item.modules }} 个知识模块</span>
            </div>
          </RouterLink>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>各年级训练重点</h2>
          <span class="more muted small">按课标顺序递进，前后年级内容衔接</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>年级</th>
                <th>语文</th>
                <th>数学</th>
                <th>英语</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in gradeRows" :key="row.grade">
                <th>{{ row.name }}</th>
                <td>{{ row.chinese }}</td>
                <td>{{ row.math }}</td>
                <td>{{ row.english }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="small muted" style="margin-top: 14px">
          表格列出各年级前三个知识模块，完整模块与课时安排见各学科页面。
        </p>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>今日一题</h2>
          <span class="more muted small">每天更换，先做后看解析</span>
        </div>
        <QuestionCard v-if="today" :question="today" :index="0" />
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>怎么用</h2>
        </div>
        <ol class="steps">
          <li v-for="step in homeSteps" :key="step.title">
            <div>
              <h4>{{ step.title }}</h4>
              <p>{{ step.body }}</p>
            </div>
          </li>
        </ol>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>题库特点</h2>
        </div>
        <div class="grid grid-2">
          <div v-for="item in homeHighlights" :key="item.title" class="card">
            <h3 class="card__title">{{ item.title }}</h3>
            <p class="card__body">{{ item.body }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>适合谁用</h2>
        </div>
        <div class="grid grid-3">
          <div v-for="item in audience" :key="item.role" class="card card--flat">
            <h3 class="card__title">{{ item.role }}</h3>
            <p class="card__body">{{ item.body }}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>常见问题</h2>
          <RouterLink to="/contact" class="more">更多问题请留言</RouterLink>
        </div>
        <div>
          <details v-for="item in faqs.slice(0, 5)" :key="item.q" class="fold">
            <summary>{{ item.q }}</summary>
            <div class="fold__body">
              <p>{{ item.a }}</p>
            </div>
          </details>
        </div>
      </div>
    </section>
  </div>
</template>
