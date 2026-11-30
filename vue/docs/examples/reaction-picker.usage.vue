<script setup lang="ts">
import { ReactionPicker } from 'beui-vue'
</script>

<template>
  <!-- Room above for the tray to open into. -->
  <div style="padding-top: 3rem">
    <ReactionPicker :count="24" />
  </div>
</template>
