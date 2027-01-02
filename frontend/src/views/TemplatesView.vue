<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import PickerBar from '../components/PickerBar.vue'
import PaperSheet from '../components/PaperSheet.vue'
import { templates, templateScenes, templateSubjects } from '../data/index.js'

const route = useRoute()

// 支持链接直达：/templates?subject=chinese&scene=练字书写&q=拼音&pick=zici-book
const q = route.query
const subjectFilter = ref(
  templateSubjects.some((s) => s.value === q.subject) ? q.subject : 'all'
)
const sceneFilter = ref(templateScenes.includes(q.scene) ? q.scene : 'all')
const keyword = ref(typeof q.q === 'string' ? q.q : '')
const selectedId = ref(
  templates.some((t) => t.id === q.pick) ? q.pick : templates[0]?.id || ''
)

const subjectOptions = [
  { value: 'all', label: '全部' },
  ...templateSubjects.map((s) => ({ value: s.value, label: s.label })),
]

const sceneOptions = [
  { value: 'all', label: '全部' },
  ...templateScenes.map((s) => ({ value: s, label: s })),
]

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return templates.filter((t) => {
    if (subjectFilter.value !== 'all' && t.subject !== subjectFilter.value) return false
    if (sceneFilter.value !== 'all' && t.scene !== sceneFilter.value) return false
    if (!kw) return true
    const hay = [t.name, t.summary, t.cellSpec, t.capacity, t.scene, t.subjectName, ...t.includes]
      .join(' ')
      .toLowerCase()
    return hay.includes(kw)
  })
})

const selected = computed(() => templates.find((t) => t.id === selectedId.value) || null)

// 筛选后当前选中的用纸不在列表里，自动落到第一份，右侧预览不留空
watch(filtered, (list) => {
  if (!list.some((t) => t.id === selectedId.value)) {
    selectedId.value = list[0]?.id || ''
  }
})

// ---- 右侧预览：按 A4 真实毫米渲染，再按预览栏宽度等比缩放 ----
// 浏览器 CSS 毫米定义：1 mm = 96 / 25.4 px；纵向 210 × 297，横向 297 × 210
const MM_PX = 96 / 25.4
const stageRef = ref(null)
const stageW = ref(760)
let ro = null

onMounted(() => {
  const el = stageRef.value
  if (!el) return
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width || 0
      if (w > 0) stageW.value = w
    })
    ro.observe(el)
  } else {
    stageW.value = el.clientWidth
  }
})
onBeforeUnmount(() => {
  if (ro) {
    ro.disconnect()
    ro = null
  }
})

const paperWmm = computed(() => (selected.value?.orientation === '横向' ? 297 : 210))
const paperHmm = computed(() => (selected.value?.orientation === '横向' ? 210 : 297))
const previewScale = computed(() => {
  const avail = Math.max(180, stageW.value)
  return Math.min(1, avail / (paperWmm.value * MM_PX))
})
const stageBoxStyle = computed(() => ({
  width: `${(paperWmm.value * MM_PX * previewScale.value).toFixed(2)}px`,
  height: `${(paperHmm.value * MM_PX * previewScale.value).toFixed(2)}px`,
}))
const stageInnerStyle = computed(() => ({
  transform: `scale(${previewScale.value.toFixed(4)})`,
  transformOrigin: 'top left',
}))

const paperSpecs = [
  { label: '纸张规格', value: 'A4（210 × 297 mm），按真实尺寸排版，缩放 100% 打印' },
  { label: '页边距', value: '四边各 16 mm，页眉 14 mm，页脚 8 mm' },
  {
    label: '线条与配色',
    value: '实线 0.3 mm，虚线 0.2 mm；主题色、线条颜色与纸张背景色可在详情页从色卡自选',
  },
  { label: '横向模板', value: '周计划表、课程表与奖状为横向，打印时需在打印设置中改为「横向」' },
  { label: '装订建议', value: '左侧留边 16 mm，可直接打孔装订或用活页夹' },
]

const usageSteps = [
  { title: '选纸', body: '左侧按学科、用途或关键字筛选，点选用纸即在右侧预览版式。' },
  {
    title: '调版式',
    body: '点「配置并打印」进详情页，可选主题色、线条颜色、背景色，或改成 32 开小册子。',
  },
  { title: '打印', body: '浏览器输出 A4，缩放 100%，关闭页眉页脚。' },
  { title: '装订', body: '左侧留边 16 mm，可打孔装订或夹入活页夹；多页在打印设置里加份数。' },
]

const tips = [
  '缩放务必设为 100%，否则格距会变形，写的字大小就不一致了。',
  '关闭浏览器自带的页眉页脚，它们会占用纸张上边缘。',
  '默认线条是浅灰色，激光与喷墨打印机都能看清；也可以在详情页换成护眼绿、铅笔黑等其他色卡。',
  '田字格、米字格这类定位线是虚线，打印后不影响书写，也可以在设置里改用铅笔描。',
  '需要长期使用的手写纸，建议用 80 g 以上的纸，钢笔与中性笔不洇。',
]
</script>

<template>
  <div class="tpl-page">
    <section class="page-head">
      <div class="wrap">
        <span class="eyebrow">Printable Paper</span>
        <h1>模板库</h1>
        <p class="lead">
          田字格、拼音本、作文稿纸、竖式计算本、四线三格、课程表等
          {{ templates.length }}
          份用纸：左侧筛选，右侧按 A4 真实尺寸实时预览，选好即可进入详情页调配色并打印。
        </p>
        <div class="tag-row" style="margin-top: 14px">
          <span class="tag">共 {{ templates.length }} 份用纸</span>
          <span class="tag">A4 真实尺寸</span>
          <span class="tag">色卡配色</span>
          <span class="tag">无需注册</span>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="wrap">
        <div class="section-head">
          <h2>选用纸</h2>
          <span class="more muted small">左侧筛选，右侧实时预览</span>
        </div>

        <div class="tpl-layout">
          <!-- 侧边栏：筛选 + 用纸列表 -->
          <aside class="tpl-side no-print" aria-label="用纸筛选与列表">
            <div class="tpl-side__scroll">
              <div class="filter-bar">
                <div class="filter-bar__group">
                  <span class="label">学科</span>
                  <PickerBar v-model="subjectFilter" :options="subjectOptions" compact label="学科" />
                </div>
                <div class="filter-bar__group">
                  <span class="label">用途</span>
                  <PickerBar v-model="sceneFilter" :options="sceneOptions" compact label="用途" />
                </div>
                <div class="filter-bar__group">
                  <label class="label" for="tpl-search">搜索</label>
                  <input
                    id="tpl-search"
                    v-model="keyword"
                    class="tpl-search"
                    type="search"
                    placeholder="名称、版式或规格"
                    autocomplete="off"
                  />
                </div>
              </div>

              <div class="tpl-list-head">
                <span class="label">用纸列表</span>
                <span class="small muted">{{ filtered.length }} / {{ templates.length }} 份</span>
              </div>

              <div class="tpl-list" role="listbox" aria-label="用纸列表">
                <button
                  v-for="t in filtered"
                  :key="t.id"
                  type="button"
                  role="option"
                  :aria-selected="selectedId === t.id"
                  class="tpl-item"
                  :class="{ 'is-active': selectedId === t.id }"
                  @click="selectedId = t.id"
                >
                  <span class="tpl-item__name">{{ t.name }}</span>
                  <span class="tpl-item__meta">
                    {{ t.subjectName }} · A4 {{ t.orientation }} · {{ t.capacity }}
                  </span>
                </button>
              </div>

              <p v-if="!filtered.length" class="small muted">
                当前筛选条件下没有用纸。可以切换学科或用途，或清空搜索关键字后重试。
              </p>
            </div>

            <div class="tpl-side__foot">
              <RouterLink
                v-if="selected"
                :to="`/templates/${selected.id}`"
                class="btn btn--solid"
              >
                配置并打印：{{ selected.name }} →
              </RouterLink>
              <span v-else class="small muted">没有可打开的用纸</span>
            </div>
          </aside>

          <!-- 预览栏：信息卡 + A4 实时预览 -->
          <div class="tpl-main">
            <div v-if="selected" class="tpl-info">
              <div class="tpl-info__head">
                <div>
                  <div class="tpl-info__meta">
                    {{ selected.subjectName }} · {{ selected.grades }} 年级 · A4
                    {{ selected.orientation }} · {{ selected.scene }}
                  </div>
                  <h3 class="tpl-info__title">{{ selected.name }}</h3>
                </div>
                <RouterLink :to="`/templates/${selected.id}`" class="btn btn--quiet tpl-info__open">
                  配置并打印 →
                </RouterLink>
              </div>
              <p class="tpl-info__summary">{{ selected.summary }}</p>
              <div class="tpl-info__specs">
                <div class="tpl-spec">
                  <span>格距规格</span>
                  <strong>{{ selected.cellSpec }}</strong>
                </div>
                <div class="tpl-spec">
                  <span>容量</span>
                  <strong>{{ selected.capacity }}</strong>
                </div>
                <div class="tpl-spec">
                  <span>包含</span>
                  <strong>{{ selected.includes.join('、') }}</strong>
                </div>
              </div>
            </div>

            <div ref="stageRef" class="tpl-stage">
              <div v-if="selected" class="tpl-stage__box" :style="stageBoxStyle">
                <div class="tpl-stage__inner" :style="stageInnerStyle">
                  <PaperSheet :template="selected" :page="1" />
                </div>
              </div>
              <div v-else class="empty" style="width: 100%">
                当前筛选条件下没有用纸。可以切换学科或用途后重试。
              </div>
            </div>

            <p v-if="selected" class="small muted tpl-stage__hint">
              预览按比例缩放，实际打印为 A4 真实尺寸（1:1）；主题色、线条颜色、背景色与小册子版式在详情页设置。
            </p>
          </div>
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
