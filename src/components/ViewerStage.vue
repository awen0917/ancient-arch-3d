<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { Architecture } from '@/types'
import { SceneManager, type CameraPreset, type TimeOfDay, type Weather } from '@/engine/SceneManager'
import { buildArchitecture, type BuiltArchitecture, type LayerId } from '@/engine/ArchitectureFactory'
import { AmbientMusic } from '@/engine/ambientMusic'
import { categoryName, roofName, regionName } from '@/data/atlas'

const props = defineProps<{
  architecture: Architecture | null
  explode: number
  timeOfDay: TimeOfDay
  weather: Weather
  cameraPreset: CameraPreset
  activeHotspot: string
  narrationActive: boolean
}>()

const emit = defineEmits<{
  'update:explode': [v: number]
  'update:timeOfDay': [v: TimeOfDay]
  'update:weather': [v: Weather]
  'update:cameraPreset': [v: CameraPreset]
  hotspot: [id: string]
}>()

const host = ref<HTMLDivElement | null>(null)
let scene: SceneManager | null = null
let current: BuiltArchitecture | null = null
const music = new AmbientMusic()
const musicOn = ref(false)
const moodLabel = ref('')
function syncMood() { moodLabel.value = music.moodLabel }

const presets: { id: CameraPreset; label: string }[] = [
  { id: 'hero', label: '全景' },
  { id: 'front', label: '正立面' },
  { id: 'side', label: '侧立面' },
  { id: 'top', label: '俯瞰' },
  { id: 'detail', label: '檐下' },
]
const times: { id: TimeOfDay; label: string; icon: string }[] = [
  { id: 'day', label: '日间', icon: '☀' },
  { id: 'dusk', label: '暮色', icon: '◑' },
  { id: 'night', label: '夜色', icon: '☾' },
]
const weathers: { id: Weather; label: string; icon: string }[] = [
  { id: 'clear', label: '晴朗', icon: '☼' },
  { id: 'rain', label: '烟雨', icon: '☂' },
  { id: 'snow', label: '落雪', icon: '❄' },
  { id: 'fog', label: '云岚', icon: '≋' },
]

const hotspotEls = new Map<string, HTMLElement>()
const labelEls = new Map<string, HTMLElement>()
const labelMeta = ref<{ id: string; label: string; order: number }[]>([])
const spinning = ref(true)

function setHotspotEl(id: string, el: unknown) {
  if (el instanceof HTMLElement) hotspotEls.set(id, el)
  else hotspotEls.delete(id)
}
function setLabelEl(id: string, el: unknown) {
  if (el instanceof HTMLElement) labelEls.set(id, el)
  else labelEls.delete(id)
}

// 每帧由 SceneManager 的渲染循环驱动，直接改 DOM 样式，不触发 Vue 响应式
function syncOverlay() {
  if (!scene || !props.architecture) return
  for (const h of props.architecture.hotspots) {
    const el = hotspotEls.get(h.id)
    if (!el) continue
    const p = scene.project(h.position, h.layer as LayerId)
    el.style.left = p.x + 'px'
    el.style.top = p.y + 'px'
    el.style.opacity = p.visible ? '1' : '0'
  }
  if (props.explode <= 0.05) return
  for (const l of scene.getExplodeLabels()) {
    const el = labelEls.get(l.id)
    if (!el) continue
    el.style.left = l.x + 'px'
    el.style.top = l.y + 'px'
    el.style.opacity = l.visible ? '1' : '0'
  }
}

onMounted(() => {
  if (!host.value) return
  scene = new SceneManager(host.value)
  scene.setFrameCallback(syncOverlay)
  scene.setCameraPreset(props.cameraPreset)
  scene.applyTimeOfDay(props.timeOfDay)
  scene.applyWeather(props.weather)
  music.setScene(props.architecture, props.weather, props.timeOfDay)
  syncMood()
  if (props.architecture) load(props.architecture)
})

onBeforeUnmount(() => {
  music.dispose()
  scene?.dispose()
  scene = null
  hotspotEls.clear()
  labelEls.clear()
})

function load(a: Architecture) {
  if (!scene) return
  current = buildArchitecture(a)
  scene.setArchitecture(current)
  labelMeta.value = scene.getLabelMeta()
}

watch(() => props.architecture, a => {
  if (a) load(a)
  music.setScene(a, props.weather, props.timeOfDay)
  syncMood()
})
watch(() => props.explode, v => { if (scene) scene.explode = v })
watch(() => props.timeOfDay, v => {
  scene?.applyTimeOfDay(v)
  music.setScene(props.architecture, props.weather, v)
  syncMood()
})
watch(() => props.weather, v => {
  scene?.applyWeather(v)
  music.setScene(props.architecture, v, props.timeOfDay)
  syncMood()
})
watch(() => props.cameraPreset, v => scene?.setCameraPreset(v))
watch(() => props.narrationActive, v => music.setDucked(v))
watch(() => props.activeHotspot, id => {
  const h = props.architecture?.hotspots.find(x => x.id === id)
  if (h && scene) scene.focusPoint(h.position)
})

function toggleMusic() {
  musicOn.value = !musicOn.value
  void music.setEnabled(musicOn.value)
}
function cycleTime() {
  const i = times.findIndex(t => t.id === props.timeOfDay)
  emit('update:timeOfDay', times[(i + 1) % times.length].id)
}
function toggleSpin() {
  spinning.value = !spinning.value
  scene?.setAutoRotate(spinning.value)
}
function pickHotspot(id: string) {
  emit('hotspot', id)
}
</script>

<template>
  <section class="stage">
    <div ref="host" class="canvas-host" />

    <div class="vignette" />

    <!-- 顶部工具条 -->
    <div class="toolbar">
      <div class="tool-group">
        <span class="tool-label">机位</span>
        <button
          v-for="p in presets" :key="p.id"
          class="btn sm" :class="{ active: cameraPreset === p.id }"
          @click="emit('update:cameraPreset', p.id)"
        >{{ p.label }}</button>
      </div>
      <div class="tool-group right">
        <span class="tool-label">天气</span>
        <button
          v-for="w in weathers" :key="w.id"
          class="btn sm icon weather-btn" :class="{ active: weather === w.id }"
          :title="w.label" @click="emit('update:weather', w.id)"
        >{{ w.icon }}</button>
        <button class="btn sm icon" :class="{ active: spinning }" title="自动旋转" @click="toggleSpin">⟲</button>
        <button class="btn sm" @click="cycleTime">
          <span class="time-icon">{{ times.find(t => t.id === timeOfDay)?.icon }}</span>
          {{ times.find(t => t.id === timeOfDay)?.label }}
        </button>
        <button class="btn sm music-btn" :class="{ active: musicOn }" :title="musicOn ? '关闭配乐' : '开启意境配乐'" @click="toggleMusic">
          <span class="music-icon">{{ musicOn ? '♫' : '♪' }}</span>
          <span class="mood-text">{{ moodLabel }}</span>
        </button>
      </div>
    </div>

    <!-- 拆解层标注 -->
    <template v-if="explode > 0.05">
      <div
        v-for="l in labelMeta" :key="'layer-' + l.id"
        :ref="el => setLabelEl(l.id, el)" class="layer-tag"
      >
        <span class="layer-num">{{ String(l.order + 1).padStart(2, '0') }}</span>
        <span class="layer-text">{{ l.label }}</span>
      </div>
    </template>

    <!-- 结构热点 -->
    <div
      v-for="h in architecture?.hotspots ?? []" :key="h.id"
      :ref="el => setHotspotEl(h.id, el)"
      class="hotspot" :class="{ on: activeHotspot === h.id }"
      @click="pickHotspot(h.id)"
    >
      <span class="pulse" />
      <span class="core" />
      <span class="hot-label">{{ h.title }}</span>
    </div>

    <!-- 拆解控制 -->
    <div class="explode-box">
      <div class="explode-head">
        <span class="section-label">结 构 拆 解</span>
        <b>{{ Math.round(explode * 100) }}%</b>
      </div>
      <input
        type="range" min="0" max="100" :value="Math.round(explode * 100)"
        @input="emit('update:explode', Number(($event.target as HTMLInputElement).value) / 100)"
      />
      <div class="explode-ticks"><span>整体</span><span>分层</span><span>解构</span></div>
    </div>

    <!-- 底部铭牌 -->
    <div v-if="architecture" class="plaque">
      <div class="plaque-main">
        <div class="plaque-index">{{ categoryName(architecture.category) }} · {{ regionName(architecture.region) }}</div>
        <h1 class="serif">{{ architecture.name }}</h1>
        <div class="plaque-en">{{ architecture.english }}</div>
      </div>
      <div class="plaque-side">
        <p class="serif">{{ architecture.summary }}</p>
        <div class="tags">
          <span v-for="t in architecture.tags" :key="t" class="tag">{{ t }}</span>
        </div>
      </div>
    </div>

    <div class="hint">拖拽旋转 · 滚轮缩放 · 点击光点查看构件</div>
  </section>
</template>

<style scoped>
.stage { position: relative; flex: 1; min-width: 0; overflow: hidden; background: #100e0b; }
.canvas-host { position: absolute; inset: 0; }
.canvas-host :deep(canvas) { display: block; width: 100%; height: 100%; }
.vignette {
  position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(ellipse at 50% 45%, transparent 42%, rgba(6,5,4,0.55) 100%);
}

.toolbar {
  position: absolute; top: 14px; left: 16px; right: 16px;
  display: flex; justify-content: space-between; pointer-events: none;
}
.tool-group { display: flex; gap: 5px; align-items: center; pointer-events: auto; }
.tool-label { font-size: 10px; letter-spacing: .2em; color: var(--gold-dim); margin-right: 6px; }
.tool-group.right { margin-left: auto; }
.time-icon { font-size: 14px; line-height: 1; }
.weather-btn { font-size: 13px; line-height: 1; }
.music-btn { gap: 5px; }
.music-icon { font-size: 13px; line-height: 1; }
.mood-text { font-family: var(--serif); letter-spacing: .06em; }
@media (max-width: 920px) { .tool-group.right .tool-label, .mood-text { display: none; } }

.layer-tag {
  position: absolute;
  transform: translate(0, -50%);
  pointer-events: none;
  display: flex; align-items: center; gap: 7px;
  padding: 3px 9px 3px 5px;
  background: rgba(14,12,9,.86);
  border: 1px solid rgba(206,172,108,.28);
  border-left: 2px solid var(--gold);
  opacity: 0;
  white-space: nowrap;
  z-index: 4;
}
.layer-num { font-family: var(--serif); font-size: 9px; color: var(--gold); }
.layer-text { font-size: 10px; letter-spacing: .06em; color: #e6d9c0; }

.hotspot {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: auto;
  cursor: pointer;
  z-index: 5;
}
.hotspot .pulse {
  position: absolute; width: 16px; height: 16px; left: -8px; top: -8px;
  border: 1px solid var(--gold); border-radius: 50%;
  animation: pulse-ring 2.4s ease-out infinite;
}
.hotspot .core {
  display: block; width: 9px; height: 9px; border-radius: 50%;
  background: var(--gold-bright); border: 2px solid #1a1610;
  box-shadow: 0 0 12px rgba(240,214,154,.8);
}
.hotspot .hot-label {
  position: absolute; left: 15px; top: -9px;
  white-space: nowrap;
  font-family: var(--serif); font-size: 11px;
  color: #f0e6cf;
  background: rgba(14,12,9,.82);
  border: 1px solid var(--line);
  border-left: 2px solid var(--gold);
  padding: 3px 9px;
  opacity: .9;
  transition: all .2s;
}
.hotspot:hover .hot-label, .hotspot.on .hot-label {
  opacity: 1; color: #fff6e2; border-color: var(--gold);
  background: rgba(48,32,18,.94);
}
.hotspot.on .core { background: var(--vermilion); box-shadow: 0 0 16px rgba(188,75,52,.9); }

.explode-box {
  position: absolute; left: 18px; bottom: 104px;
  width: 188px; padding: 11px 13px 9px;
  background: rgba(14,12,9,.7);
  border: 1px solid var(--line);
  backdrop-filter: blur(8px);
}
.explode-head { display: flex; justify-content: space-between; align-items: center; }
.explode-head b { font-family: var(--serif); color: var(--gold); font-size: 12px; font-weight: 500; }
.explode-box input {
  width: 100%; margin: 9px 0 4px; height: 3px; appearance: none;
  background: linear-gradient(90deg, var(--gold), rgba(206,172,108,.15));
  border-radius: 2px; outline: none; cursor: pointer;
}
.explode-box input::-webkit-slider-thumb {
  appearance: none; width: 11px; height: 11px; border-radius: 50%;
  background: var(--gold-bright); border: 2px solid #1a1610;
  box-shadow: 0 0 8px rgba(216,180,108,.6);
}
.explode-ticks { display: flex; justify-content: space-between; font-size: 9px; color: var(--muted); }

.plaque {
  position: absolute; left: 0; right: 0; bottom: 0;
  display: flex; align-items: flex-end; gap: 26px;
  padding: 30px 26px 22px;
  background: linear-gradient(0deg, rgba(9,8,6,.94) 0%, rgba(9,8,6,.72) 48%, transparent 100%);
  pointer-events: none;
}
.plaque-index { font-size: 10px; letter-spacing: .22em; color: var(--vermilion); margin-bottom: 2px; }
.plaque-main h1 { font-size: 30px; font-weight: 600; letter-spacing: .1em; line-height: 1.25; color: #f6eddc; text-shadow: 0 2px 18px rgba(0,0,0,.8); }
.plaque-en { font-size: 9px; letter-spacing: .16em; color: var(--gold-dim); margin-top: 3px; }
.plaque-side { border-left: 1px solid var(--line); padding-left: 22px; max-width: 430px; }
.plaque-side p { font-size: 12px; color: var(--text-dim); line-height: 1.8; }
.tags { display: flex; gap: 5px; margin-top: 8px; flex-wrap: wrap; }
.hint { position: absolute; right: 18px; bottom: 22px; font-size: 9px; color: var(--muted); letter-spacing: .08em; }
@media (max-width: 1100px) { .plaque-side { display: none; } }
</style>
