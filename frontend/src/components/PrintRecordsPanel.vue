<script setup>
import { computed, ref, watch, nextTick } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  RECORD_SUBJECTS,
  formatRecordTime,
  sanitizeRoute,
  usePrintRecords,
} from '../composables/usePrintRecords.js'
import { useAuth } from '../composables/useAuth.js'
import { syncState } from '../composables/useCloudSync.js'

const route = useRoute()
const router = useRouter()
const { user } = useAuth()
const {
  records,
  count,
  open,
  closePrintRecords,
  visibleRecords,
  subjectFilter,
  printingId,
  pendingRestore,
  currentSaver,
  removeRecord,
  clearRecords,
} = usePrintRecords()

const collapsed = ref({})
const notice = ref('')

const syncHint = computed(() => {
  if (!user.value) return ''
  if (syncState.status === 'syncing') return '同步中…'
  if (syncState.status === 'error') return `同步失败：${syncState.error || '请稍后重试'}`
  if (syncState.status === 'synced') return '已同步到账号'
  return '等待同步'
})

function toggleGroups(id) {
  collapsed.value = { ...collapsed.value, [id]: !collapsed.value[id] }
}

function closePanel() {
  notice.value = ''
  closePrintRecords()
}

function saveCurrent() {
  if (!currentSaver.value) return
  currentSaver.value()
  notice.value = '已保存当前页的题目与答案；重新生成或改动内容后仍可在下方找到这条记录。'
}

function doPrint() {
  notice.value = ''
  window.print()
}

// 恢复该套预览；若来自「重新打印」，等目标页面渲染完成后调起打印
async function restoreRecord(rec, withPrint) {
  const target = sanitizeRoute(rec.route)
  if (!target) {
    notice.value = '这条记录的页面参数无效或已过期，仍可在下方直接查看答案。'
    return
  }
  notice.value = ''
  open.value = false
  printingId.value = withPrint ? rec.id : ''
  // 把自定义内容快照（如看拼音写词所填字、题目练习筛选条件）交给目标页面恢复
  pendingRestore.value = { id: rec.id, customData: rec.customData || null }
  const same =
    route.path === target.path &&
    JSON.stringify(route.query) === JSON.stringify(target.query || {})
  if (same) {
    await nextTick()
    if (printingId.value === rec.id) doPrint()
    printingId.value = ''
    return
  }
  try {
    await router.push({ path: target.path, query: target.query || {} })
  } catch (e) {
    printingId.value = ''
    notice.value = '页面跳转未完成，请稍后重试。'
    return
  }
}

watch(
  () => route.fullPath,
  async () => {
    const id = printingId.value
    if (!id) return
    const rec = records.value.find((r) => r.id === id)
    if (!rec || !rec.route || route.path !== rec.route.path) {
      printingId.value = ''
      return
    }
    await nextTick()
    setTimeout(() => {
      if (printingId.value === id) doPrint()
      printingId.value = ''
    }, 80)
  }
)

function onClearAll() {
  if (!records.value.length) return
  if (window.confirm('确定清空全部历史记录吗？清空后无法找回之前生成的答案。')) {
    clearRecords()
    collapsed.value = {}
  }
}

// 按 Esc 关闭面板
function onKeydown(e) {
  if (e.key === 'Escape' && open.value) closePanel()
}
watch(open, (v) => {
  if (v) window.addEventListener('keydown', onKeydown)
  else window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div v-if="open" class="pr-mask no-print" role="dialog" aria-modal="true" aria-label="历史记录">
    <div class="pr-dialog">
      <div class="pr-dialog__head">
        <div>
          <h2 class="pr-dialog__title">历史记录</h2>
          <p class="small muted">
            打印后会自动记入历史记录；也可点「保存当前页为记录」手动存档当前这套的题目与答案。重新生成（换一套）后仍可在此找回旧套答案、恢复预览或重新打印。
            <template v-if="user">记录绑定当前账号并自动同步（{{ syncHint }}）。</template>
            <template v-else>记录保存在本机浏览器，<RouterLink to="/login" @click="closePanel">登录</RouterLink> 后可跨设备同步。</template>
          </p>
        </div>
        <div class="btn-row">
          <button
            v-if="currentSaver"
            type="button"
            class="btn btn--solid"
            @click="saveCurrent"
          >
            保存当前页为记录
          </button>
          <button type="button" class="btn btn--quiet" @click="closePanel">关闭</button>
        </div>
      </div>

      <div class="pr-dialog__filter">
        <div class="pr-tabs" role="tablist" aria-label="按科目筛选历史记录">
          <button
            v-for="s in RECORD_SUBJECTS"
            :key="s.value"
            type="button"
            role="tab"
            class="pr-tabs__item"
            :class="{ 'is-active': subjectFilter === s.value }"
            :aria-selected="subjectFilter === s.value"
            @click="subjectFilter = s.value"
          >
            {{ s.label }}
          </button>
        </div>
        <span class="small muted">
          共 {{ count }} 条<template v-if="subjectFilter !== 'all'"> · 当前显示 {{ visibleRecords.length }} 条</template>
        </span>
      </div>

      <p v-if="notice" class="pr-notice">{{ notice }}</p>

      <div class="pr-dialog__body">
        <div v-if="!visibleRecords.length" class="empty">
          {{ count ? '当前科目还没有历史记录，可切换「全部」查看其他科目。' : '还没有历史记录。打印后会自动记入，也可点上方「保存当前页为记录」存档当前这套题目与答案。' }}
        </div>

        <article v-for="rec in visibleRecords" :key="rec.id" class="pr-item">
          <div class="pr-item__head">
            <div>
              <div class="pr-item__meta">
                <span class="pr-item__subject">{{ rec.subjectLabel }}</span>
                <span>{{ formatRecordTime(rec.createdAt) }}</span>
                <span v-if="rec.printScope" class="pr-item__scope">{{ rec.printScope }}</span>
                <span v-if="rec.customData" class="pr-item__scope">含自定义内容</span>
              </div>
              <h3 class="pr-item__title">{{ rec.title }}</h3>
              <p v-if="rec.summary" class="small muted">{{ rec.summary }}</p>
            </div>
            <div class="btn-row pr-item__ops">
              <button
                v-if="rec.route && rec.route.path"
                type="button"
                class="btn btn--quiet"
                @click="restoreRecord(rec, false)"
              >
                恢复此套
              </button>
              <button
                v-if="rec.route && rec.route.path"
                type="button"
                class="btn btn--solid"
                @click="restoreRecord(rec, true)"
              >
                重新打印
              </button>
              <button type="button" class="btn btn--quiet" @click="toggleGroups(rec.id)">
                {{ collapsed[rec.id] ? '展开答案' : '收起答案' }}
              </button>
              <button type="button" class="btn btn--quiet" @click="removeRecord(rec.id)">删除</button>
            </div>
          </div>

          <div v-if="!collapsed[rec.id]" class="pr-answers">
            <div v-if="!rec.answerGroups.length" class="small muted">本记录无答案内容。</div>
            <div v-for="(group, gi) in rec.answerGroups" :key="gi" class="pr-answers__group">
              <h4 v-if="group.label" class="pr-answers__label">{{ group.label }}</h4>
              <ul v-if="group.items && group.items.length" class="pr-answers__list">
                <li v-for="(item, ii) in group.items" :key="ii">{{ item }}</li>
              </ul>
            </div>
          </div>
        </article>
      </div>

      <div class="pr-dialog__foot">
        <button type="button" class="btn btn--quiet" :disabled="!count" @click="onClearAll">
          清空全部记录
        </button>
        <span class="small muted">答案随记录一同保存{{ user ? '在账号与云端，换设备登录同一账号即可查看' : '在本机，换一套或刷新页面都不会丢失' }}</span>
      </div>
    </div>
  </div>
</template>
