<script setup>
import { RouterLink } from 'vue-router'
</script>

<template>
  <section class="page-head">
    <div class="wrap">
      <span class="eyebrow">404</span>
      <h1>页面不存在</h1>
      <p class="lead">你访问的地址没有对应的页面，可能是链接输入有误或页面已调整。</p>
      <div class="btn-row" style="margin-top: 28px">
        <RouterLink to="/" class="btn btn--solid">返回首页</RouterLink>
        <RouterLink to="/templates" class="btn">浏览模板库</RouterLink>
      </div>
    </div>
  </section>
</template>
