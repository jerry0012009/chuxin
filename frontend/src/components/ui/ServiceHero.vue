<script setup lang="ts">
import { palaceImage } from '@/lib/service-preview'

defineProps<{ title: string }>()
</script>

<template>
  <header class="service-hero service-hero--compact" data-testid="service-page-header">
    <div class="service-width service-hero-inner">
      <img class="service-palace" :src="palaceImage" alt="" width="1200" height="524" />
      <h1 class="service-hero-title">{{ title }}</h1>
      <slot />
    </div>
  </header>
</template>
