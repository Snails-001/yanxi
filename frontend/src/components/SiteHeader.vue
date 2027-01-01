<script setup>
import { RouterLink, useRoute } from 'vue-router'
import { navItems, site } from '../data/site.js'
import { usePrintRecords } from '../composables/usePrintRecords.js'
import { useAuth } from '../composables/useAuth.js'

const route = useRoute()
const { count: recordCount, openPrintRecords } = usePrintRecords()
const { user } = useAuth()

function isActive(to) {
  if (to === '/') return route.path === '/'
  return route.path === to || route.path.startsWith(`${to}/`)
}
</script>

<template>
  <header class="site-header">
    <div class="wrap site-header__inner">
      <RouterLink to="/" class="brand" aria-label="砚习 · 返回首页">
        <svg class="brand__logo" viewBox="0 0 512 512" aria-hidden="true" focusable="false">
          <defs>
            <clipPath id="yanxi-well-header">
              <rect x="102" y="102" width="308" height="308" rx="80" />
            </clipPath>
          </defs>
          <rect x="92" y="92" width="328" height="328" rx="90" fill="none" stroke="currentColor" stroke-width="20" />
          <g clip-path="url(#yanxi-well-header)">
            <path d="M102 267 Q256 308 410 267 L410 410 L102 410 Z" fill="currentColor" />
          </g>
          <circle cx="180" cy="180" r="26" fill="var(--accent)" />
        </svg>
        <span class="brand__mark">{{ site.name }}</span>
        <span class="brand__sub">小学 1–6 年级</span>
      </RouterLink>

      <nav class="nav" aria-label="主导航">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="nav__link"
          :class="{ 'is-active': isActive(item.to) }"
        >
          {{ item.label }}
        </RouterLink>
        <button
          type="button"
          class="nav__link nav__record"
          @click="openPrintRecords"
        >
          历史记录（{{ recordCount }}）
        </button>
        <RouterLink
          v-if="user"
          to="/account"
          class="nav__link nav__user"
          :class="{ 'is-active': isActive('/account') }"
          :title="`已登录：${user.username}`"
        >
          {{ user.nickname || user.username }}
        </RouterLink>
        <RouterLink
          v-else
          to="/login"
          class="nav__link nav__user"
          :class="{ 'is-active': isActive('/login') }"
        >
          登录
        </RouterLink>
      </nav>
    </div>
  </header>
</template>
