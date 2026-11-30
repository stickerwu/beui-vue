<script setup lang="ts">
import { ButtonBase, useSound, type Sound } from 'beui-vue'
import { shallowRef } from 'vue'
import SoundWave from '../../examples/SoundWave.vue'
import Icon from './Icon.vue'
import { useLocale } from './i18n'
import { useSiteSound } from './site-chrome'

const { name, sounds } = defineProps<{ name: string; sounds: readonly Sound[] }>()
const { t } = useLocale()
const { enabled } = useSiteSound()
const pulse = shallowRef(0)
const current = shallowRef(sounds[0]!)
const play = useSound(() => current.value)

function playSample() {
  current.value = sounds[pulse.value % sounds.length]!
  pulse.value++
  play()
}
</script>

<template>
  <div class="home-sound-sample">
    <ButtonBase variant="outline" size="icon" :disabled="!enabled" :aria-label="t('Play {name}').replace('{name}', name)" @click="playSample">
      <Icon name="play" />
    </ButtonBase>
    <div class="home-sound-wave" aria-hidden="true"><SoundWave :sound="current" :pulse="pulse" /></div>
  </div>
</template>
