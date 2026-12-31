<script setup lang="ts">
// The frame of the manager's sign-in screen: the card centred on the page, the
// language and the theme floating top right.
</script>

<template>
  <UMain>
    <UContainer class="min-h-dvh flex items-center justify-center py-16">
      <slot />
    </UContainer>

    <div class="fixed top-3 right-3 flex items-center gap-1">
      <LocaleSwitcher />
      <ThemeSwitcher />
    </div>
  </UMain>
</template>
