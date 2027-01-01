<script setup>
import BrandMark from './BrandMark.vue'
import { repoUrl } from '../data/site.js'
</script>

<template>
  <!-- 打印纸页脚中间：品牌标在前，项目地址提示在后（纯文本，打印原样输出） -->
  <span class="foot-center">
    <BrandMark class="foot-center__brand" />
    <span class="foot-note">
      <span class="foot-note__text">生成更多内容请访问网址：</span><span class="foot-note__url">{{ repoUrl }}</span>
    </span>
  </span>
</template>
