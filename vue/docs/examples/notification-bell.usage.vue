<script setup lang="ts">
import { shallowRef } from 'vue'
import { NotificationBell } from 'beui-vue'

const count = shallowRef(3)
</script>

<template>
  <NotificationBell v-model:count="count" />
</template>
