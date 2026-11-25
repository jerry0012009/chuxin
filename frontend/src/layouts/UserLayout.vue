<script setup lang="ts">
import { Activity, ArrowLeft, Brain, BrainCircuit, ClipboardList, Heart, HeartPulse, Home, ListChecks, User } from 'lucide-vue-next'
import { computed, onMounted } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import { useAppState } from '@/composables/useAppState'
import ServiceShell from '@/components/ui/ServiceShell.vue'

const route = useRoute()
const { refreshCurrentAccountProfile } = useAppState()

const navigation = [
  { path: '/', label: '我的工作台', icon: Home },
  { path: '/assessment-tasks', label: '测评任务', icon: ListChecks },
  { path: '/scale-assessment', label: '量表测评', icon: ClipboardList },
  { path: '/assessment', label: 'AI 多模态评估', icon: Activity },
  { path: '/neuropsych-assessment', label: '神经心理', icon: Brain },
  { path: '/brain-intervention', label: '脑机调控', icon: BrainCircuit },
  { path: '/healing', label: '疗愈', icon: Heart },
  { path: '/profile/healing-plan', label: '干预计划', icon: HeartPulse },
  { path: '/profile', label: '个人中心', icon: User },
]

const detailTitles: Record<string, string> = {
  '/assessment/htp': '房树人心理测评',
  '/test/voice': '语音识别测试',
  '/profile/personal': '基本信息管理',
  '/profile/smart-band': '手环数据',
  '/profile/privacy': '隐私与安全',
  '/profile/subscription': '会员中心',
  '/profile/connect-doctor': '对接管理员',
  '/profile/about': '关于我们',
}

const profileSubpages = new Set(['/profile/personal', '/profile/smart-band', '/profile/privacy', '/profile/subscription', '/profile/connect-doctor', '/profile/about'])
const taskDetail = computed(() => Boolean(route.params.assigneeId && route.path.startsWith('/assessment-tasks/')))
const backLink = computed(() => {
  if (taskDetail.value) return { to: '/assessment-tasks', label: '返回测评任务' }
  if (profileSubpages.has(route.path)) return { to: '/profile', label: '返回个人中心' }
  if (route.path === '/assessment/htp') return { to: '/assessment', label: '返回 AI 多模态评估' }
  if (route.path === '/brain-intervention/reports' || route.path.startsWith('/brain-intervention/reports/')) {
    return { to: '/brain-intervention', label: '返回脑机调控' }
  }
})

const pageTitle = computed(() => {
  if (taskDetail.value) return '测评任务详情'
  if (route.path.startsWith('/record')) return '情绪记录'
  if (route.path.startsWith('/brain-intervention/reports')) return '脑机训练报告'
  if (route.path.startsWith('/neuropsych-assessment/report')) return '神经心理报告'
  if (detailTitles[route.path]) return detailTitles[route.path]!
  return navigation.filter(({ path }) => route.path === path || route.path.startsWith(`${path}/`)).sort((a, b) => b.path.length - a.path.length)[0]?.label || '用户服务'
})

onMounted(() => {
  void refreshCurrentAccountProfile().catch(() => {
    // The account pages handle their own profile errors.
  })
})
</script>

<template>
  <ServiceShell :navigation="navigation" area="用户服务" :title="pageTitle" home="/">
    <RouterLink v-if="backLink" :to="backLink.to" class="service-link service-content-back" data-testid="page-back-link">
      <ArrowLeft aria-hidden="true" />{{ backLink.label }}
    </RouterLink>
    <RouterView />
  </ServiceShell>
</template>
