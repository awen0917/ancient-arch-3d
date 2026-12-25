<script setup lang="ts">
import type { AtlasData, Architecture } from '@/types'

defineProps<{
  atlas: AtlasData
  current: Architecture | null
  atlasOpen: boolean
}>()

const emit = defineEmits<{
  random: []
  'toggle-atlas': []
}>()
</script>

<template>
  <header class="header">
    <div class="brand">
      <div class="seal">营</div>
      <div class="brand-text">
        <div class="title serif">{{ atlas.meta.title }}<span class="dot">·</span>{{ atlas.meta.subtitle }}</div>
        <div class="en">H U A X I A &nbsp; A R C H I T E C T U R E &nbsp; A T L A S</div>
      </div>
    </div>

    <nav class="nav">
      <button class="nav-item" :class="{ on: !atlasOpen }" @click="emit('toggle-atlas')">鉴 赏</button>
      <button class="nav-item" :class="{ on: atlasOpen }" @click="emit('toggle-atlas')">形 制 图 谱</button>
    </nav>

    <div class="right">
      <div class="stats">
        <span><b>{{ atlas.architectures.length }}</b> 座建筑</span>
        <i />
        <span><b>{{ atlas.meta.categories.length }}</b> 类专业</span>
        <i />
        <span><b>{{ atlas.meta.regions.length }}</b> 地域</span>
      </div>
      <button class="btn random" @click="emit('random')">
        <span class="dice">⟳</span> 随机鉴赏
      </button>
    </div>
  </header>
</template>

<style scoped>
.header {
  height: 66px;
  flex: 0 0 66px;
  display: flex;
  align-items: center;
  gap: 28px;
  padding: 0 22px;
  border-bottom: 1px solid var(--line);
  background: linear-gradient(180deg, rgba(20,18,15,0.96), rgba(12,11,9,0.9));
  position: relative;
  z-index: 20;
}
.header::after {
  content: '';
  position: absolute;
  left: 0; right: 0; bottom: -1px;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--gold-dim), transparent);
  opacity: 0.5;
}
.brand { display: flex; align-items: center; gap: 13px; min-width: 380px; }
.seal {
  width: 38px; height: 38px;
  display: grid; place-items: center;
  background: linear-gradient(145deg, #b44630, #8e2f20);
  color: #f7e8cd;
  font-family: var(--serif);
  font-size: 23px;
  font-weight: 700;
  border-radius: 3px;
  box-shadow: inset 0 0 0 2px rgba(255,225,180,0.22), 0 5px 16px rgba(160,50,30,0.28);
}
.brand-text .title { font-size: 19px; font-weight: 600; letter-spacing: 0.1em; color: #f2e9d8; }
.brand-text .dot { color: var(--vermilion); margin: 0 7px; }
.brand-text .en { font-size: 8px; letter-spacing: 0.24em; color: var(--gold-dim); margin-top: 2px; }

.nav { display: flex; gap: 4px; margin-left: 10px; }
.nav-item {
  padding: 8px 16px;
  color: var(--muted);
  font-family: var(--serif);
  font-size: 12px;
  letter-spacing: 0.14em;
  border-bottom: 2px solid transparent;
  transition: all .2s;
}
.nav-item:hover { color: var(--text-dim); }
.nav-item.on { color: var(--gold-bright); border-bottom-color: var(--gold); }

.right { margin-left: auto; display: flex; align-items: center; gap: 20px; }
.stats { display: flex; align-items: center; gap: 11px; color: var(--muted); font-size: 11px; }
.stats b { color: var(--gold); font-size: 14px; font-weight: 600; font-family: var(--serif); }
.stats i { width: 1px; height: 12px; background: var(--line); }
.random { border-color: var(--line-strong); color: var(--gold); }
.dice { font-size: 15px; line-height: 1; }

@media (max-width: 1200px) {
  .stats { display: none; }
  .brand { min-width: 300px; }
}
</style>
