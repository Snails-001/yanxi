<script setup>
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import PickerBar from '../components/PickerBar.vue'
import { templates, templateScenes, templateSubjects } from '../data/index.js'

const subjectFilter = ref('all')
const sceneFilter = ref('all')

const subjectOptions = [
  { value: 'all', label: '全部' },
  ...templateSubjects.map((s) => ({ value: s.value, label: s.label })),
]

const sceneOptions = [
  { value: 'all', label: '全部' },
  ...templateScenes.map((s) => ({ value: s, label: s })),
]

const filtered = computed(() =>
  templates.filter((t) => {
    if (subjectFilter.value !== 'all' && t.subject !== subjectFilter.value) return false
    if (sceneFilter.value !== 'all' && t.scene !== sceneFilter.value) return false
    return true
  })
)

const paperSpecs = [
  { label: '纸张规格', value: 'A4（210 × 297 mm），按真实尺寸排版，缩放 100% 打印' },
  { label: '页边距', value: '四边各 16 mm，页眉 14 mm，页脚 8 mm' },
  { label: '线条粗细', value: '实线 0.3 mm，虚线 0.2 mm，线色为浅灰，不干扰书写' },
  { label: '横向模板', value: '周计划表与课程表为横向，打印时需在打印设置中改为「横向」' },
  { label: '装订建议', value: '左侧留边 16 mm，可直接打孔装订或用活页夹' },
]

const usageSteps = [
  { title: '选纸', body: '按学科或用途筛选，找到需要的版式，例如田字格、竖式计算本、课程表。' },
  { title: '看规格', body: '详情页列出格距、行列数与容量，确认符合年级与用途。' },
  { title: '打印', body: '点「打印」由浏览器输出 A4，缩放保持 100%，关闭页眉页脚。' },
  { title: '装订', body: '按需打孔装订或夹入活页夹；需要多页时在打印设置里增加份数。' },
]

const tips = [
  '缩放务必设为 100%，否则格距会变形，写的字大小就不一致了。',
  '关闭浏览器自带的页眉页脚，它们会占用纸张上边缘。',
  '线条是浅灰色，激光打印机与喷墨打印机都能看清；如果太淡，把打印质量调到「高质量」。',
  '田字格、米字格这类定位线是虚线，打印后不影响书写，也可以在设置里改用铅笔描。',
  '需要长期使用的手写纸，建议用 80 g 以上的纸，钢笔与中性笔不洇。',
]
</script>

<template>
  <div>
    <section class="page-head">
      <div class="wrap">
        <span class="eyebrow">Printable Paper</span>
        <h1>模板库</h1>
        <p class="lead">
          各类可直接打印的书写用纸：田字格、拼音本、作文稿纸、竖式计算本、四线三格、课程表等。
          每份模板按 A4 真实尺寸排版，浏览器直接打印即可使用。
        </p>
        <div class="tag-row" style="margin-top: 20px">
          <span class="tag">共 {{ templates.length }} 份用纸</span>
          <span class="tag">A4 真实尺寸</span>
          <span class="tag">无需注册</span>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>怎么用</h2>
          <span class="more muted small">四步，一张纸就到手</span>
        </div>
        <ol class="steps">
          <li v-for="step in usageSteps" :key="step.title">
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
          <h2>全部用纸</h2>
          <span class="more muted small">当前显示 {{ filtered.length }} / {{ templates.length }} 份</span>
        </div>

        <div class="filter-bar">
          <div class="filter-bar__group">
            <span class="label">学科</span>
            <PickerBar v-model="subjectFilter" :options="subjectOptions" compact label="学科" />
          </div>
          <div class="filter-bar__group">
            <span class="label">用途</span>
            <PickerBar v-model="sceneFilter" :options="sceneOptions" compact label="用途" />
          </div>
        </div>

        <div class="grid grid-2" style="margin-top: 20px">
          <RouterLink
            v-for="t in filtered"
            :key="t.id"
            :to="`/templates/${t.id}`"
            class="card card--link"
          >
            <div class="card__meta">
              {{ t.subjectName }} · {{ t.grades }} 年级 · A4 {{ t.orientation }}
            </div>
            <h3 class="card__title">{{ t.name }}</h3>
            <p class="card__body">{{ t.summary }}</p>

            <div class="tag-row" style="margin-top: 14px">
              <span class="tag tag--accent">{{ t.scene }}</span>
              <span class="tag">{{ t.cellSpec }}</span>
            </div>

            <p class="small muted" style="margin-top: 14px">{{ t.capacity }}</p>
            <p class="small" style="margin-top: 10px; color: var(--accent-ink)">查看纸张并打印 →</p>
          </RouterLink>
        </div>

        <div v-if="!filtered.length" class="empty" style="margin-top: 20px">
          当前筛选条件下没有用纸。可以切换学科或用途后重试。
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>版式规格</h2>
          <span class="more muted small">所有用纸统一遵循</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>项目</th>
                <th>规格</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in paperSpecs" :key="item.label">
                <th>{{ item.label }}</th>
                <td>{{ item.value }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>打印注意事项</h2>
          <span class="more muted small">照做能避免大部分问题</span>
        </div>
        <div class="grid grid-2">
          <div v-for="(item, idx) in tips" :key="item" class="card card--flat">
            <div class="card__meta">注意 {{ idx + 1 }}</div>
            <p class="card__body">{{ item }}</p>
          </div>
        </div>
        <p class="small muted" style="margin-top: 18px">
          需要成套的练习卷而不是空白用纸？试卷与练习在
          <RouterLink to="/math/paper">数学</RouterLink>、<RouterLink to="/chinese/paper">语文</RouterLink>、<RouterLink to="/english/paper">英语</RouterLink>
          的试卷页，可按年级、卷型与套号生成并打印。
        </p>
      </div>
    </section>
  </div>
</template>
