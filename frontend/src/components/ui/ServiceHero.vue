<script setup lang="ts">
const headerPalace = `${import.meta.env.BASE_URL}images/potala-header.webp`

defineProps<{ title: string }>()
</script>

<template>
  <header class="service-hero service-hero--compact" data-testid="service-page-header">
    <div class="service-width service-hero-inner">
      <img class="service-palace" :src="headerPalace" alt="" width="810" height="128" />
      <h1 class="service-hero-title">{{ title }}</h1>
      <slot />
    </div>
  </header>
</template>
