<script setup lang="ts">
import type { Architecture, Filters } from '@/types'

const props = defineProps<{ all: Architecture[]; filters: Filters }>()
const emit = defineEmits<{ 'update:filters': [value: Filters] }>()

const eras = [
  { id: 'suitang', name: '隋唐', range: '581 — 907', min: 500, max: 907 },
  { id: 'songliao', name: '宋辽', range: '907 — 1279', min: 907, max: 1279 },
  { id: 'yuan', name: '元', range: '1271 — 1368', min: 1271, max: 1368 },
  { id: 'ming', name: '明', range: '1368 — 1644', min: 1368, max: 1644 },
  { id: 'qing', name: '清', range: '1644 — 1912', min: 1644, max: 1912 },
  { id: 'modern', name: '近现代', range: '1912 —', min: 1912, max: 2100 },
]

function count(e: typeof eras[number]) {
  return props.all.filter(a => a.year >= e.min && a.year <= e.max).length
}
function pick(id: string) {
  emit('update:filters', { ...props.filters, era: props.filters.era === id ? '' : id })
}
</script>

<template>
  <div class="timeline">
    <div class="label serif">时 代</div>
    <div class="track">
      <div class="line" />
      <button
        v-for="e in eras" :key="e.id"
        class="node" :class="{ on: filters.era === e.id, empty: !count(e) }"
        @click="pick(e.id)"
      >
        <span class="dot" />
        <span class="name serif">{{ e.name }}</span>
        <span class="range">{{ e.range }}</span>
        <span class="cnt">{{ count(e) }}</span>
      </button>
    </div>
    <div class="hint">点击朝代筛选 · 数据按始建或现存主体年代归桶</div>
  </div>
</template>

<style scoped>
.timeline {
  height: 62px;
  flex: 0 0 62px;
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 0 22px;
  border-top: 1px solid var(--line);
  background: linear-gradient(0deg, rgba(18,16,13,0.97), rgba(12,11,9,0.9));
  position: relative;
  z-index: 10;
}
.label { color: var(--gold-dim); font-size: 11px; letter-spacing: .22em; writing-mode: vertical-rl; }
.track { display: flex; position: relative; flex: 1; max-width: 780px; }
.line { position: absolute; top: 9px; left: 4%; right: 4%; height: 1px; background: linear-gradient(90deg, transparent, var(--line-strong) 12%, var(--line-strong) 88%, transparent); }
.node {
  flex: 1;
  display: flex; flex-direction: column; align-items: center; gap: 1px;
  position: relative; padding: 0 2px;
}
.dot {
  width: 8px; height: 8px; border-radius: 50%;
  background: #2a2620; border: 1px solid var(--gold-dim);
  margin-bottom: 5px; transition: all .2s;
  box-shadow: 0 0 0 3px rgba(12,11,9,1);
  z-index: 1;
}
.node:hover .dot { background: var(--gold); transform: scale(1.2); }
.node.on .dot { background: var(--vermilion); border-color: #e88b6c; box-shadow: 0 0 0 3px rgba(12,11,9,1), 0 0 12px rgba(188,75,52,.8); }
.name { font-size: 12px; color: var(--text-dim); letter-spacing: .1em; }
.node.on .name { color: var(--gold-bright); }
.range { font-size: 9px; color: var(--muted); }
.cnt { font-size: 9px; color: var(--gold-dim); }
.node.empty { opacity: .42; }
.hint { margin-left: auto; font-size: 10px; color: var(--muted); white-space: nowrap; }
@media (max-width: 1100px) { .hint { display: none; } }
</style>
