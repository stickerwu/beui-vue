<script setup lang="ts">
import { ShareButton } from 'beui-vue'

// The button shares nothing itself; each action calls this with its id ("copy", "email" or
// "message"). Return a promise to show the check once your share settles.
async function share(_id: string) {
  // Copy a link, open a composer or call your API here.
}
</script>

<template>
  <!-- The actions fan out above the button; leave room for them. -->
  <div class="share-room">
    <ShareButton :on-action="share" />
  </div>
</template>

<style scoped>
.share-room { padding-top: 5rem; }
</style>
