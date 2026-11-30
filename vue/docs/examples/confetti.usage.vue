<script setup lang="ts">
import { Button, confetti } from 'beui-vue'
</script>

<template>
  <Button @click="confetti({ origin: $event.currentTarget as Element })">
    Celebrate
  </Button>
</template>
