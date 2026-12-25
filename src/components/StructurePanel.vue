<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import type { Architecture } from '@/types'
import { LAYER_LABELS, type LayerId } from '@/engine/ArchitectureFactory'
import { systemName, roofName } from '@/data/atlas'
import { useNarration } from '@/composables/useNarration'

const props = defineProps<{
  architecture: Architecture | null
  activeHotspot: string
  explode: number
}>()
const emit = defineEmits<{ hotspot: [id: string]; 'update:narrationActive': [v: boolean] }>()

const chapter = ref(0)
const tts = useNarration()
const { supported, speaking, paused, index, rate, voices, voiceIndex } = tts
watch(speaking, v => emit('update:narrationActive', v))
onBeforeUnmount(() => emit('update:narrationActive', false))

watch(() => props.architecture?.id, () => {
  chapter.value = 0
  tts.cancel()
})
watch(index, i => { chapter.value = i })

function openChapter(i: number) {
  chapter.value = i
  const a = props.architecture
  if (!a) return
  if (speaking.value || paused.value) tts.play(a.narration, a.id, i)
  const h = a.hotspots[i]
  if (h) emit('hotspot', h.id)
}
function openHotspot(id: string) {
  emit('hotspot', id)
  const i = props.architecture?.hotspots.findIndex(h => h.id === id) ?? -1
  if (i >= 0) chapter.value = Math.min(i, (props.architecture?.narration.length ?? 1) - 1)
}
function toggleVoice() {
  const a = props.architecture
  if (a) tts.toggle(a.narration, a.id)
}
function cycleRate() {
  const steps = [0.8, 0.92, 1.05, 1.2]
  const i = steps.findIndex(r => Math.abs(r - rate.value) < 0.01)
  tts.setRate(steps[(i + 1) % steps.length])
}
function voiceLabel(name: string): string {
  return name
    .replace(/^Microsoft\s+/i, '')
    .replace(/\s*Online\s*\(Natural\)/i, '')
    .replace(/\s*-\s*Chinese.*$/i, '')
    .replace(/\s*-\s*中文.*$/i, '')
    .trim() || name
}
function onVoiceChange(e: Event) {
  tts.setVoice(Number((e.target as HTMLSelectElement).value))
}
</script>

<template>
  <aside class="panel">
    <div v-if="architecture" class="scroll">
      <div class="head">
        <div class="row">
          <span class="grade">{{ architecture.grade }}</span>
          <span class="era">{{ architecture.era }}</span>
        </div>
        <h2 class="serif">{{ architecture.name }}</h2>
        <div class="alias">{{ architecture.alias }} · {{ architecture.location }}</div>
        <div class="systems">
          <span>{{ systemName(architecture.system) }}</span>
          <span>{{ roofName(architecture.roof) }}</span>
        </div>
      </div>

      <div class="facts">
        <div v-for="f in architecture.facts" :key="f.label" class="fact">
          <span class="k">{{ f.label }}</span>
          <span class="v">{{ f.value }}</span>
        </div>
      </div>

      <div class="lead">
        <span class="quote">“</span>
        <p class="serif">{{ architecture.lead }}</p>
      </div>

      <section class="block">
        <div class="block-title"><span>解 说</span><i /><em>NARRATION</em></div>

        <div v-if="supported && architecture" class="player">
          <div class="player-row">
            <button class="play" :class="{ on: speaking }" :title="speaking && !paused ? '暂停' : '播放'" @click="toggleVoice">
              <span v-if="speaking && !paused">❚❚</span>
              <span v-else>▶</span>
            </button>
            <div class="player-info">
              <div class="player-title">
                语音导读
                <span :class="{ live: speaking && !paused }">{{ speaking ? (paused ? '已暂停' : '朗读中') : '点击播放' }}</span>
              </div>
              <div class="progress">
                <i
                  v-for="(_, i) in architecture.narration" :key="i"
                  :class="{ done: i < index, on: i === index && speaking }"
                />
              </div>
            </div>
            <span class="count">{{ String(index + 1).padStart(2, '0') }}/{{ String(architecture.narration.length).padStart(2, '0') }}</span>
          </div>
          <div class="player-ctrl">
            <button title="上一章" @click="tts.prev(architecture.id)">⏮</button>
            <button title="下一章" @click="tts.next(architecture.id)">⏭</button>
            <button title="停止" @click="tts.cancel()">■</button>
            <button class="rate" title="语速" @click="cycleRate">{{ rate.toFixed(2) }}×</button>
            <select
              v-if="voices.length > 1" class="voice" :value="voiceIndex" title="选择朗读音色"
              @change="onVoiceChange"
            >
              <option v-for="(v, i) in voices" :key="i" :value="i" :title="v.name">{{ voiceLabel(v.name) }}</option>
            </select>
          </div>
        </div>
        <div v-else class="player fallback">当前浏览器不支持语音合成</div>

        <div class="chapters">
          <button
            v-for="(n, i) in architecture.narration" :key="i"
            class="chapter" :class="{ on: chapter === i }"
            @click="openChapter(i)"
          >
            <span class="num">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="body">
              <span class="ct serif">{{ n.title }}</span>
              <span class="cn" :class="{ show: chapter === i }">{{ n.text }}</span>
            </span>
          </button>
        </div>
      </section>

      <section class="block">
        <div class="block-title"><span>构 件 索 引</span><i /><em>ANATOMY</em></div>
        <div class="hot-list">
          <button
            v-for="h in architecture.hotspots" :key="h.id"
            class="hot" :class="{ on: activeHotspot === h.id }"
            @click="openHotspot(h.id)"
          >
            <span class="layer">{{ LAYER_LABELS[h.layer as LayerId] ?? h.layer }}</span>
            <span class="hot-title serif">{{ h.title }}</span>
            <span class="hot-text">{{ h.text }}</span>
          </button>
        </div>
      </section>

      <div v-if="explode > 0.05" class="explode-note">
        <span class="bar"><i :style="{ width: (explode * 100) + '%' }" /></span>
        <p>结构已拆解 {{ Math.round(explode * 100) }}% · 拖动左侧滑杆可复原</p>
      </div>

      <div class="foot">华夏营造 · 程序化生成模型 · 仅供鉴赏学习</div>
    </div>
    <div v-else class="placeholder">
      <div class="serif">择 一 建 筑 而 观</div>
      <p>从左侧名录中选择一座古建筑</p>
    </div>
  </aside>
</template>

<style scoped>
.panel {
  width: 356px;
  flex: 0 0 356px;
  border-left: 1px solid var(--line);
  background: linear-gradient(180deg, rgba(18,16,13,0.94), rgba(11,10,8,0.92));
  position: relative;
  z-index: 10;
  min-height: 0;
}
.scroll { height: 100%; overflow-y: auto; padding: 24px 22px 30px; }
.head .row { display: flex; justify-content: space-between; align-items: center; }
.grade { font-size: 10px; letter-spacing: .12em; color: var(--vermilion); border: 1px solid rgba(188,75,52,.4); padding: 2px 8px; }
.era { font-size: 10px; color: var(--muted); }
.head h2 { font-size: 25px; font-weight: 600; letter-spacing: .08em; color: #f6eddc; margin: 10px 0 3px; }
.alias { font-size: 11px; color: var(--text-dim); }
.systems { display: flex; gap: 7px; margin-top: 10px; }
.systems span { font-size: 10px; color: var(--gold-dim); border-bottom: 1px solid var(--line); padding-bottom: 2px; }

.facts { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; margin: 20px 0; background: var(--line); border: 1px solid var(--line); }
.fact { background: #14110e; padding: 9px 11px; display: flex; flex-direction: column; gap: 2px; }
.fact .k { font-size: 9px; color: var(--muted); letter-spacing: .12em; }
.fact .v { font-family: var(--serif); font-size: 12px; color: #e8dcc6; }

.lead { position: relative; padding: 14px 14px 14px 24px; background: rgba(188,75,52,.07); border-left: 2px solid var(--vermilion); }
.lead .quote { position: absolute; left: 7px; top: 2px; font-family: var(--serif); font-size: 26px; color: rgba(188,75,52,.5); }
.lead p { font-size: 12.5px; line-height: 1.9; color: #e2d5c0; }

.block { margin-top: 26px; }
.block-title { display: flex; align-items: center; gap: 9px; margin-bottom: 12px; font-size: 11px; letter-spacing: .2em; color: var(--gold); }
.block-title i { flex: 1; height: 1px; background: linear-gradient(90deg, var(--line), transparent); }
.block-title em { font-style: normal; font-size: 8px; letter-spacing: .14em; color: var(--muted); }

.player { border: 1px solid var(--line); background: rgba(216,180,108,.035); padding: 9px 10px 8px; margin-bottom: 9px; }
.player-row { display: flex; align-items: center; gap: 10px; }
.player .play {
  width: 30px; height: 30px; flex: 0 0 30px; border-radius: 50%;
  display: grid; place-items: center;
  border: 1px solid var(--gold-dim); color: var(--gold);
  font-size: 10px; transition: all .2s;
}
.player .play:hover, .player .play.on { background: var(--gold); color: #17130d; border-color: var(--gold); box-shadow: 0 0 14px rgba(216,180,108,.35); }
.player-info { flex: 1; min-width: 0; }
.player-title { display: flex; justify-content: space-between; font-size: 10px; color: var(--text-dim); letter-spacing: .08em; }
.player-title span { color: var(--muted); font-size: 9px; }
.player-title span.live { color: var(--jade); }
.progress { display: flex; gap: 3px; margin-top: 6px; }
.progress i { flex: 1; height: 2px; background: rgba(206,172,108,.16); transition: background .3s; }
.progress i.done { background: var(--gold-dim); }
.progress i.on { background: var(--vermilion); box-shadow: 0 0 6px rgba(188,75,52,.6); }
.count { font-family: var(--serif); font-size: 10px; color: var(--gold-dim); }
.player-ctrl { display: flex; gap: 5px; margin-top: 8px; padding-top: 7px; border-top: 1px solid rgba(206,172,108,.1); }
.player-ctrl button { flex: 1; padding: 3px 0; font-size: 10px; color: var(--muted); border: 1px solid rgba(206,172,108,.1); transition: all .18s; }
.player-ctrl button:hover { color: var(--gold); border-color: var(--line-strong); }
.player-ctrl .rate, .player-ctrl .voice { font-size: 9px; }
.player-ctrl select.voice {
  flex: 1.5; min-width: 0; padding: 3px 2px;
  font-size: 9px; color: var(--muted);
  background: rgba(206,172,108,.04);
  border: 1px solid rgba(206,172,108,.1); border-radius: 0;
  outline: none; cursor: pointer; text-overflow: ellipsis;
}
.player-ctrl select.voice:hover { color: var(--gold); border-color: var(--line-strong); }
.player-ctrl select.voice option { background: var(--panel-solid); color: var(--text); }
.player.fallback { font-size: 10px; color: var(--muted); text-align: center; }
.chapters { display: flex; flex-direction: column; gap: 5px; }
.chapter { display: flex; gap: 11px; text-align: left; padding: 10px 10px; border: 1px solid transparent; border-left: 2px solid rgba(206,172,108,.14); transition: all .22s; }
.chapter:hover { background: rgba(216,180,108,.04); }
.chapter.on { background: rgba(216,180,108,.06); border-left-color: var(--gold); }
.chapter .num { font-family: var(--serif); font-size: 11px; color: var(--gold-dim); padding-top: 2px; }
.chapter.on .num { color: var(--gold); }
.chapter .body { display: flex; flex-direction: column; gap: 0; min-width: 0; }
.ct { font-size: 13px; color: #e8dfcd; letter-spacing: .04em; }
.cn { display: block; max-height: 0; font-size: 11.5px; line-height: 1.85; color: var(--text-dim); opacity: 0; overflow: hidden; transition: max-height .4s ease, opacity .3s ease, margin .3s ease; }
.cn.show { max-height: 280px; opacity: 1; margin-top: 7px; }

.hot-list { display: flex; flex-direction: column; gap: 6px; }
.hot { display: flex; flex-direction: column; gap: 2px; text-align: left; padding: 9px 11px; border: 1px solid var(--line); background: rgba(255,255,255,.014); transition: all .2s; }
.hot:hover, .hot.on { border-color: var(--line-strong); background: rgba(216,180,108,.055); }
.hot .layer { font-size: 9px; color: var(--vermilion); letter-spacing: .14em; }
.hot-title { font-size: 12px; color: #e8dfcd; }
.hot-text { font-size: 10px; color: var(--muted); line-height: 1.6; }

.explode-note { margin-top: 22px; padding: 10px 12px; border: 1px dashed var(--line); }
.explode-note .bar { display: block; height: 2px; background: rgba(206,172,108,.14); }
.explode-note .bar i { display: block; height: 100%; background: var(--gold); }
.explode-note p { font-size: 10px; color: var(--muted); margin-top: 7px; }
.foot { margin-top: 28px; padding-top: 14px; border-top: 1px solid var(--line); font-size: 9px; color: #4c473e; letter-spacing: .05em; }
.placeholder { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; color: var(--gold-dim); gap: 8px; }
.placeholder .serif { font-size: 17px; letter-spacing: .24em; }
.placeholder p { font-size: 11px; color: var(--muted); }
</style>
