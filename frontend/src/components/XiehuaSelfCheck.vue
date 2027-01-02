<script setup>
import { computed } from 'vue'
import { XIEHUA_ELEMENTS, xiehuaStarDims } from '../data/xiehua.js'

// 写话自查：只做线索提示（四要素是否写到、顺序词、对话、句末标点、温和提示）+ 专题自查清单 + 三维星级自评。
// 不给分、不判对错；星级由学生 / 家长 / 老师点选（1–3 星）。
const props = defineProps({
  analysis: { type: Object, required: true },
  topic: { type: Object, required: true },
  checks: { type: Array, default: () => [] },
  stars: { type: Object, default: () => ({}) },
})
const emit = defineEmits(['update:checks', 'update:stars'])

const clues = computed(() => {
  const a = props.analysis
  const list = XIEHUA_ELEMENTS.map((el) => ({
    key: el.key,
    label: el.label,
    ok: !a.missing.includes(el.key),
    found: a.hits[el.key] || [],
  }))
  list.push({ key: 'punct', label: '句末标点', ok: a.endPunct, found: [] })
  if (['duo-tu', 'shun-xu'].includes(props.topic.id)) {
    list.push({ key: 'order', label: '顺序词', ok: a.hasOrder, found: a.orderWords })
  }
  if (props.topic.id === 'xiang-xiang') {
    list.push({ key: 'dialogue', label: '人物对话', ok: a.hasDialogue, found: [] })
  }
  if (props.topic.id === 'dong-zuo') {
    list.push({ key: 'verbs', label: '动作词', ok: a.verbCount >= 3, found: a.verbs.slice(0, 6) })
  }
  return list
})

function toggleCheck(i) {
  const next = props.checks.slice(0, 6)
  while (next.length < 6) next.push(false)
  next[i] = !next[i]
  emit('update:checks', next)
}

function setStar(key, n) {
  emit('update:stars', { ...props.stars, [key]: n })
}
</script>

<template>
  <section class="xh-check" aria-label="写话自查">
    <div class="xh-check__head">
      <h3>写完了，自查一下</h3>
      <span class="small muted">只做线索提示，不打分；星级自己评</span>
    </div>

    <div class="xh-clues" role="list" aria-label="图上线索">
      <span
        v-for="c in clues"
        :key="c.key"
        class="xh-clue"
        :class="{ 'is-ok': c.ok }"
        role="listitem"
        :title="c.found && c.found.length ? `线索词：${c.found.join('、')}` : ''"
      >
        <span class="xh-clue__mark" aria-hidden="true">{{ c.ok ? '✓' : '·' }}</span>
        {{ c.label }}<span class="xh-clue__state">{{ c.ok ? '已找到' : '再看看' }}</span>
      </span>
    </div>

    <p class="xh-check__note">{{ analysis.gradeNote }}</p>

    <ul v-if="analysis.tips.length" class="xh-tips">
      <li v-for="(tip, i) in analysis.tips" :key="i">{{ tip }}</li>
    </ul>

    <div class="xh-check__grid">
      <div class="xh-check__list">
        <h4 class="xh-check__sub">专题自查（{{ topic.label }}）</h4>
        <label
          v-for="(item, i) in topic.checkItems"
          :key="item"
          class="xh-check__item"
          :class="{ 'is-done': Boolean(checks[i]) }"
        >
          <input type="checkbox" :checked="Boolean(checks[i])" @change="toggleCheck(i)" />
          <span>{{ item }}</span>
        </label>
      </div>

      <div class="xh-stars">
        <h4 class="xh-check__sub">我的星级（1–3 星）</h4>
        <div v-for="dim in xiehuaStarDims" :key="dim.key" class="xh-stars__row">
          <span class="xh-stars__label">{{ dim.label }}</span>
          <span class="xh-stars__btns" role="group" :aria-label="`${dim.label}星级`">
            <button
              v-for="n in 3"
              :key="n"
              type="button"
              class="xh-stars__btn"
              :class="{ 'is-on': (stars[dim.key] || 0) >= n }"
              :aria-label="`${dim.label} ${n} 星`"
              :aria-pressed="(stars[dim.key] || 0) === n"
              @click="setStar(dim.key, n)"
            >
              {{ (stars[dim.key] || 0) >= n ? '★' : '☆' }}
            </button>
          </span>
          <span class="small muted xh-stars__hint">{{ dim.hint }}</span>
        </div>
      </div>
    </div>
  </section>
</template>
