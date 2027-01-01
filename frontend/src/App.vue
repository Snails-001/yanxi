<script setup>
import { onMounted } from 'vue'
import { RouterView } from 'vue-router'
import SiteHeader from './components/SiteHeader.vue'
import SiteFooter from './components/SiteFooter.vue'
import PrintRecordsPanel from './components/PrintRecordsPanel.vue'
import { ensureAuthReady } from './composables/useAuth.js'
import { initCloudSync } from './composables/useCloudSync.js'

onMounted(() => {
  // 先注册云同步监听，再向后端确认登录态（恢复登录后会自动合并本机与云端数据）
  initCloudSync()
  ensureAuthReady()
})
</script>

<template>
  <div class="app-shell">
    <SiteHeader />
    <main class="app-main">
      <RouterView />
    </main>
    <SiteFooter />
    <PrintRecordsPanel />
  </div>
</template>
