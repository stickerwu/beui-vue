<script setup lang="ts">
import { AnimatedToastStack, useAnimatedToastStack } from 'beui-vue'

const { toasts, showToast, dismissToast, pause, resume } = useAnimatedToastStack()
</script>

<template>
  <button type="button" @click="showToast({ title: 'Saved', status: 'success' })">Save</button>
  <AnimatedToastStack :toasts="toasts" placement="fixed" @dismiss="dismissToast" @pause="pause" @resume="resume" />
</template>
