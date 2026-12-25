<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import FilterRail from '@/components/FilterRail.vue'
import ViewerStage from '@/components/ViewerStage.vue'
import StructurePanel from '@/components/StructurePanel.vue'
import TimelineBar from '@/components/TimelineBar.vue'
import RoofAtlas from '@/components/RoofAtlas.vue'
import { loadAtlas } from '@/data/atlas'
import type { Architecture, AtlasData, Filters } from '@/types'
import type { CameraPreset, TimeOfDay, Weather } from '@/engine/SceneManager'

const atlas = ref<AtlasData>({ meta: { title: '', subtitle: '', version: '', description: '', categories: [], regions: [], systems: [], roofTypes: [] }, architectures: [] })
const ready = ref(false)
const activeId = ref('')
const filters = reactive<Filters>({ query: '', category: '', region: '', system: '', roof: '', era: '' })
const explode = ref(0)
const timeOfDay = ref<TimeOfDay>('dusk')
const weather = ref<Weather>('clear')
const cameraPreset = ref<CameraPreset>('hero')
const activeHotspot = ref('')
const narrationActive = ref(false)
const atlasOpen = ref(false)

const eraBounds: Record<string, [number, number]> = {
  suitang: [500, 907], songliao: [907, 1279], yuan: [1271, 1368],
  ming: [1368, 1644], qing: [1644, 1912], modern: [1912, 2100],
}

const filtered = computed(() => {
  const q = filters.query.trim().toLowerCase()
  return atlas.value.architectures.filter(a => {
    if (filters.category && a.category !== filters.category) return false
    if (filters.region && a.region !== filters.region) return false
    if (filters.system && a.system !== filters.system) return false
    if (filters.roof && a.roof !== filters.roof) return false
    if (filters.era) {
      const b = eraBounds[filters.era]
      if (b && (a.year < b[0] || a.year > b[1])) return false
    }
    if (q) {
      const hay = [a.name, a.alias, a.english, a.location, a.era, a.summary, ...a.tags].join(' ').toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})

const current = computed<Architecture | null>(() =>
  filtered.value.find(a => a.id === activeId.value) ?? filtered.value[0] ?? null,
)

watch(filtered, list => {
  if (list.length && !list.some(a => a.id === activeId.value)) activeId.value = list[0].id
})
// 可分享的视图参数：?explode=80&view=front&tod=day&weather=rain
const params = new URLSearchParams(location.search)
const initialExplode = Math.min(1, Math.max(0, (Number(params.get('explode')) || 0) / 100))
const initialView = params.get('view') as CameraPreset | null
const initialTod = params.get('tod') as TimeOfDay | null
const initialWeather = params.get('weather') as Weather | null
if (initialView) cameraPreset.value = initialView
if (initialTod) timeOfDay.value = initialTod
if (initialWeather && ['clear', 'rain', 'snow', 'fog'].includes(initialWeather)) weather.value = initialWeather
let firstPick = true
watch(() => current.value?.id, () => {
  activeHotspot.value = ''
  explode.value = firstPick ? initialExplode : 0
  cameraPreset.value = firstPick && initialView ? initialView : 'hero'
  firstPick = false
})

onMounted(async () => {
  const data = await loadAtlas()
  atlas.value = data
  const hashId = decodeURIComponent(location.hash.slice(1))
  activeId.value = data.architectures.find(a => a.id === hashId)?.id ?? data.architectures[0]?.id ?? ''
  ready.value = true
})

watch(activeId, id => {
  if (id && location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id)
})

function randomPick() {
  const list = filtered.value
  if (!list.length) return
  const pool = list.filter(a => a.id !== activeId.value)
  const arr = pool.length ? pool : list
  activeId.value = arr[Math.floor(Math.random() * arr.length)].id
}

function pickRoof(id: string) {
  filters.roof = id
  atlasOpen.value = false
  const first = atlas.value.architectures.find(a => a.roof === id)
  if (first) activeId.value = first.id
}
</script>

<template>
  <div class="app">
    <AppHeader
      :atlas="atlas" :current="current" :atlas-open="atlasOpen"
      @random="randomPick" @toggle-atlas="atlasOpen = !atlasOpen"
    />

    <main class="workspace">
      <FilterRail
        :meta="atlas.meta" :items="filtered" :total="atlas.architectures.length"
        :active-id="current?.id ?? ''" :filters="filters"
        @update:filters="Object.assign(filters, $event)" @select="activeId = $event"
      />

      <ViewerStage
        :architecture="current" :explode="explode" :time-of-day="timeOfDay" :weather="weather"
        :camera-preset="cameraPreset" :active-hotspot="activeHotspot" :narration-active="narrationActive"
        @update:explode="explode = $event" @update:time-of-day="timeOfDay = $event"
        @update:weather="weather = $event"
        @update:camera-preset="cameraPreset = $event" @hotspot="activeHotspot = $event"
      />

      <StructurePanel
        :architecture="current" :active-hotspot="activeHotspot" :explode="explode"
        @hotspot="activeHotspot = $event" @update:narration-active="narrationActive = $event"
      />

      <Transition name="fade">
        <RoofAtlas
          v-if="atlasOpen" :meta="atlas.meta" :architectures="atlas.architectures"
          @pick="pickRoof" @close="atlasOpen = false"
        />
      </Transition>
    </main>

    <TimelineBar :all="atlas.architectures" :filters="filters" @update:filters="Object.assign(filters, $event)" />

    <div v-if="!ready" class="boot">
      <div class="boot-seal serif">营</div>
      <div class="boot-text serif">正 在 营 造</div>
    </div>
  </div>
</template>

<style scoped>
.app { display: flex; flex-direction: column; width: 100%; height: 100%; background: var(--bg); }
.workspace { flex: 1; display: flex; min-height: 0; position: relative; }
.boot {
  position: absolute; inset: 0; z-index: 100;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  background: var(--bg); gap: 16px;
}
.boot-seal { width: 54px; height: 54px; display: grid; place-items: center; background: var(--vermilion); color: #f7e8cd; font-size: 32px; border-radius: 4px; animation: float-y 2s ease-in-out infinite; }
.boot-text { font-size: 13px; letter-spacing: .4em; color: var(--gold-dim); }
</style>
