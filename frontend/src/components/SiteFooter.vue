<script setup>
import { RouterLink } from 'vue-router'
import { site, footerLinks } from '../data/site.js'
</script>

<template>
  <footer class="site-footer">
    <div class="wrap">
      <div class="site-footer__grid">
        <div>
          <h4>{{ site.fullName }}</h4>
          <p>{{ site.description }}</p>
          <p class="small muted" style="margin-top: 12px">{{ site.notice }}</p>
        </div>

        <div>
          <h4>栏目</h4>
          <ul>
            <li v-for="item in footerLinks" :key="item.to">
              <RouterLink :to="item.to">{{ item.label }}</RouterLink>
            </li>
          </ul>
        </div>

        <div>
          <h4>说明</h4>
          <ul>
            <li>前台端口 5173（Vite）</li>
            <li>后台入口 /admin/</li>
            <li>接口 /api/</li>
            <li>错题本存于浏览器本地</li>
          </ul>
        </div>
      </div>

      <div class="site-footer__bottom">
        <span>{{ site.fullName }} · {{ site.tagline }}</span>
        <span>题库内容为示例数据，仅供练习参考</span>
      </div>
    </div>
  </footer>
</template>
