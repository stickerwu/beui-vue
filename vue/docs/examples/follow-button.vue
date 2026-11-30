<script setup lang="ts">
import { shallowRef } from 'vue'
import { FollowButton } from 'beui-vue'
import { useAutoplay } from './use-autoplay'

const following = shallowRef(false)
// Long enough for the spinner, the check and the open to play out.
const { stage, on } = useAutoplay(() => { following.value = !following.value }, 2800)
</script>

<template>
  <div ref="stage" v-on="on">
    <FollowButton sound v-model:following="following" />
  </div>
</template>
