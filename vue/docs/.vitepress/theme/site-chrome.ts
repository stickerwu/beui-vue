import { inject, type InjectionKey, type ShallowRef } from 'vue'
import { withBase } from 'vitepress'

export const repository = 'https://github.com/stickerwu/beui-vue'

export const siteResources = [
  { label: 'Installation', description: 'Install and use beui-vue in Vue 3, Vite and Nuxt.', path: '/install' },
  { label: 'Component catalog', description: 'Browse every Vue component and variant.', path: '/catalog' },
  { label: 'Motion Guides', description: 'When to animate, which token to use, timing ranges and reduced motion.', path: '/docs/motion-patterns' },
  { label: 'AI Agents', description: 'Connect AI agents to beui-vue through the skill, MCP server and registry endpoints.', path: '/docs/ai-agents' },
  { label: 'Theme Studio', description: 'Choose colors and copy tokens for your Vue project.', path: '/themes' },
  { label: 'About beui-vue', description: 'Project background, maintainers, source and license.', path: '/about' },
] as const

export const llmsHref = (isZh: boolean) => withBase(isZh ? '/llms.txt' : '/en/llms.txt')

export const siteSoundKey: InjectionKey<{
  enabled: Readonly<ShallowRef<boolean>>
  setEnabled: (enabled: boolean) => void
}> = Symbol('site sound')

export function useSiteSound() {
  const sound = inject(siteSoundKey)
  if (!sound) throw new Error('SiteHeader requires SiteSoundProvider')
  return sound
}
