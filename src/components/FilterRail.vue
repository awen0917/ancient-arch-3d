<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Architecture, Filters, Meta } from '@/types'
import { categoryName, regionName, roofName } from '@/data/atlas'

const props = defineProps<{
  meta: Meta
  items: Architecture[]
  total: number
  activeId: string
  filters: Filters
}>()

const emit = defineEmits<{
  'update:filters': [value: Filters]
  select: [id: string]
}>()

const openSystem = ref(false)

function set(key: keyof Filters, value: string) {
  emit('update:filters', { ...props.filters, [key]: props.filters[key] === value ? '' : value })
}
function clearAll() {
  emit('update:filters', { query: '', category: '', region: '', system: '', roof: '', era: '' })
}
const hasFilter = computed(() => Object.values(props.filters).some(Boolean))
const activeCount = computed(() => Object.values(props.filters).filter(Boolean).length)
</script>

<template>
  <aside class="rail">
    <div class="rail-head">
      <div class="section-label">检 索 · INDEX</div>
      <button v-if="hasFilter" class="clear" @click="clearAll">清除 {{ activeCount }}</button>
    </div>

    <div class="search">
      <span class="ico">⌕</span>
      <input
        :value="filters.query"
        placeholder="搜索建筑、地点或关键词"
        @input="set('query', ($event.target as HTMLInputElement).value)"
      />
      <span v-if="filters.query" class="x" @click="set('query', filters.query)">×</span>
    </div>

    <div class="groups">
      <section class="group">
        <div class="group-title"><span>专业类别</span><i /></div>
        <div class="chips">
          <button
            v-for="c in meta.categories" :key="c.id"
            class="chip" :class="{ on: filters.category === c.id }"
            :title="c.desc" @click="set('category', c.id)"
          >{{ c.name }}</button>
        </div>
      </section>

      <section class="group">
        <div class="group-title"><span>地域流派</span><i /></div>
        <div class="chips">
          <button
            v-for="r in meta.regions" :key="r.id"
            class="chip region" :class="{ on: filters.region === r.id }"
            :title="r.desc" @click="set('region', r.id)"
          >{{ r.name }}</button>
        </div>
      </section>

      <section class="group">
        <div class="group-title pointer" @click="openSystem = !openSystem">
          <span>营造体系</span><i /><em>{{ openSystem ? '−' : '+' }}</em>
        </div>
        <div v-if="openSystem" class="chips">
          <button
            v-for="s in meta.systems" :key="s.id"
            class="chip" :class="{ on: filters.system === s.id }"
            :title="s.desc" @click="set('system', s.id)"
          >{{ s.name }}</button>
        </div>
      </section>

      <section class="group">
        <div class="group-title"><span>屋顶形制</span><i /></div>
        <div class="chips">
          <button
            v-for="r in meta.roofTypes" :key="r.id"
            class="chip roof" :class="{ on: filters.roof === r.id }"
            :title="r.desc" @click="set('roof', r.id)"
          >{{ r.name }}</button>
        </div>
      </section>
    </div>

    <div class="list-head">
      <span>建筑名录</span>
      <b>{{ items.length }} <small>/ {{ total }}</small></b>
    </div>

    <div class="list">
      <button
        v-for="(a, i) in items" :key="a.id"
        class="item" :class="{ active: a.id === activeId }"
        @click="emit('select', a.id)"
      >
        <span class="num">{{ String(i + 1).padStart(2, '0') }}</span>
        <span class="info">
          <span class="name serif">{{ a.name }}</span>
          <span class="sub">{{ a.era }} · {{ a.location.split(' · ')[0] }}</span>
          <span class="meta">
            <em>{{ categoryName(a.category) }}</em>
            <em>{{ regionName(a.region) }}</em>
            <em>{{ roofName(a.roof) }}</em>
          </span>
        </span>
        <span class="arrow">›</span>
      </button>
      <div v-if="!items.length" class="empty">
        <div class="empty-mark">空</div>
        <p>没有符合条件的建筑</p>
        <button class="btn sm" @click="clearAll">重置筛选</button>
      </div>
    </div>
  </aside>
</template>

<style scoped>
.rail {
  width: 278px;
  flex: 0 0 278px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: linear-gradient(180deg, rgba(18,16,13,0.94), rgba(12,11,9,0.88));
  border-right: 1px solid var(--line);
  position: relative;
  z-index: 10;
}
.rail-head { display: flex; align-items: center; justify-content: space-between; padding: 18px 18px 10px; }
.clear { color: var(--vermilion); font-size: 10px; letter-spacing: 0.05em; }
.clear:hover { color: #e06a4c; }

.search {
  margin: 0 16px 14px;
  display: flex; align-items: center; gap: 8px;
  border: 1px solid var(--line);
  background: rgba(0,0,0,0.22);
  padding: 8px 10px;
  border-radius: 3px;
  transition: border-color .2s;
}
.search:focus-within { border-color: var(--line-strong); }
.search .ico { color: var(--gold-dim); font-size: 17px; line-height: 1; }
.search input { flex: 1; min-width: 0; background: none; border: none; outline: none; font-size: 12px; }
.search input::placeholder { color: var(--muted); }
.search .x { color: var(--muted); cursor: pointer; font-size: 16px; }

.groups { padding: 0 16px; display: flex; flex-direction: column; gap: 15px; }
.group-title {
  display: flex; align-items: center; gap: 9px;
  font-size: 11px; letter-spacing: 0.16em; color: var(--text-dim);
  margin-bottom: 8px;
}
.group-title i { flex: 1; height: 1px; background: linear-gradient(90deg, var(--line), transparent); }
.group-title em { font-style: normal; color: var(--gold-dim); font-size: 13px; }
.group-title.pointer { cursor: pointer; }
.chips { display: flex; flex-wrap: wrap; gap: 5px; }
.chip {
  padding: 3px 9px;
  border: 1px solid rgba(206,172,108,0.13);
  border-radius: 2px;
  color: var(--text-dim);
  font-size: 11px;
  background: rgba(255,255,255,0.018);
  transition: all .18s;
}
.chip:hover { border-color: var(--line-strong); color: var(--gold-bright); }
.chip.on { background: rgba(188,75,52,0.2); border-color: rgba(188,75,52,0.6); color: #f0b9a5; }
.chip.region.on { background: rgba(119,163,147,0.16); border-color: rgba(119,163,147,0.55); color: #b9dbc9; }
.chip.roof.on { background: rgba(216,180,108,0.16); border-color: rgba(216,180,108,0.55); color: var(--gold-bright); }

.list-head {
  display: flex; justify-content: space-between; align-items: baseline;
  padding: 20px 18px 9px;
  margin-top: 6px;
  border-top: 1px solid rgba(206,172,108,0.1);
  font-size: 11px; letter-spacing: 0.16em; color: var(--gold-dim);
}
.list-head b { font-family: var(--serif); font-size: 15px; color: var(--gold); font-weight: 500; }
.list-head small { font-size: 10px; color: var(--muted); }

.list { flex: 1; overflow-y: auto; padding: 0 10px 18px; min-height: 0; }
.item {
  width: 100%;
  display: flex; align-items: center; gap: 10px;
  padding: 10px 8px 10px 10px;
  border-left: 2px solid transparent;
  border-bottom: 1px solid rgba(206,172,108,0.07);
  text-align: left;
  transition: all .2s;
  position: relative;
}
.item:hover { background: rgba(216,180,108,0.045); }
.item.active {
  background: linear-gradient(90deg, rgba(188,75,52,0.14), transparent 75%);
  border-left-color: var(--vermilion);
}
.item .num { font-family: var(--serif); font-size: 11px; color: var(--gold-dim); min-width: 17px; }
.item.active .num { color: var(--vermilion); }
.item .info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.item .name { font-size: 14px; color: #e6dfd0; letter-spacing: 0.04em; }
.item.active .name { color: #fff3dc; }
.item .sub { font-size: 10px; color: var(--muted); }
.item .meta { display: flex; gap: 6px; margin-top: 3px; }
.item .meta em { font-style: normal; font-size: 9px; color: var(--gold-dim); border: 1px solid rgba(206,172,108,0.12); padding: 0 4px; border-radius: 2px; }
.item .arrow { color: var(--muted); font-size: 17px; opacity: 0; transition: .2s; }
.item:hover .arrow, .item.active .arrow { opacity: 1; color: var(--gold); }
.empty { text-align: center; padding: 40px 0; color: var(--muted); }
.empty-mark { font-family: var(--serif); font-size: 30px; color: var(--gold-dim); opacity: .4; }
.empty p { margin: 8px 0 14px; font-size: 11px; }
</style>
