<template>
  <div class="relative flex w-full" role="img" :aria-label="$t('alt_logo')">
    <ThemedLogo v-if="colorMode.value === 'dark'" :emojiSets="darkTheme" />
    <ThemedLogo v-else :emojiSets="lightTheme" />
  </div>
</template>

<script setup lang="ts">
import blue from './emojisets/blue.png'
import earth from './emojisets/earth.png'
import faces from './emojisets/faces.png'
import gold from './emojisets/gold.png'
import green from './emojisets/green.png'
import hearts from './emojisets/hearts.png'
import red from './emojisets/red.png'
import dark from './emojisets/themed-dark.png'
import light from './emojisets/themed-light.png'
import ThemedLogo from './ThemedLogo.vue'

const colorMode = useColorMode()

const lightTheme = {
  red,
  blue,
  hearts,
  gold,
  faces,
  green,
  earth,
  themed: light,
}

const darkTheme = {
  ...lightTheme,
  themed: dark,
}
</script>
