<script setup lang="ts">
import type { Meta } from '@/types'

defineProps<{ meta: Meta; architectures: { roof: string; name: string }[] }>()
const emit = defineEmits<{ pick: [id: string]; close: [] }>()

const shapes: Record<string, string> = {
  wudian: 'M55 26 L105 26 L142 70 Q80 62 18 70 Z',
  xieshan: 'M62 26 L98 26 L122 49 L142 70 Q80 62 18 70 L38 49 Z',
  xuanshan: 'M25 28 L135 28 L148 68 Q80 62 12 68 Z',
  yingshan: 'M30 28 L130 28 L142 66 L18 66 Z',
  zanjian: 'M80 12 L142 70 Q80 62 18 70 Z',
  juanpeng: 'M18 68 Q80 16 142 68 Q80 60 18 68 Z',
  dianding: 'M36 26 L124 26 L138 68 L22 68 Z',
  kuiding: 'M80 10 Q142 68 130 70 Q80 62 30 70 Q18 68 80 10 Z',
}
const ridges: Record<string, string[]> = {
  wudian: ['M55 26 L105 26', 'M55 26 L18 70', 'M105 26 L142 70', 'M18 70 Q80 62 142 70'],
  xieshan: ['M62 26 L98 26', 'M62 26 L38 49', 'M98 26 L122 49', 'M38 49 L80 42 L122 49', 'M38 49 L18 70', 'M122 49 L142 70', 'M18 70 Q80 62 142 70'],
  xuanshan: ['M25 28 L135 28', 'M25 28 L12 68', 'M135 28 L148 68', 'M12 68 Q80 62 148 68', 'M12 68 L6 64', 'M148 68 L154 64'],
  yingshan: ['M30 28 L130 28', 'M30 28 L18 66', 'M130 28 L142 66', 'M18 52 L18 68', 'M142 52 L142 68', 'M18 66 Q80 61 142 66'],
  zanjian: ['M80 12 L18 70', 'M80 12 L142 70', 'M80 12 L80 66', 'M18 70 Q80 62 142 70'],
  juanpeng: ['M18 68 Q80 16 142 68', 'M18 68 Q80 60 142 68'],
  dianding: ['M36 26 L124 26', 'M36 26 L22 68', 'M124 26 L138 68', 'M22 68 L138 68', 'M52 38 L72 38', 'M88 38 L108 38'],
  kuiding: ['M80 10 L18 68', 'M80 10 L142 68', 'M80 10 L46 40', 'M80 10 L114 40', 'M18 68 Q80 62 142 68'],
}
const ranks = ['wudian', 'xieshan', 'xuanshan', 'yingshan', 'zanjian', 'juanpeng', 'kuiding', 'dianding']
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <div class="atlas">
      <div class="atlas-head">
        <div>
          <div class="section-label">R O O F &nbsp; A T L A S</div>
          <h2 class="serif">屋 顶 形 制 图 谱</h2>
          <p>同一片木构屋面，被不同的脊线切分出不同的等级与性格。</p>
        </div>
        <button class="close" @click="emit('close')">×</button>
      </div>

      <div class="grid">
        <button
          v-for="(id, i) in ranks" :key="id"
          class="card"
          @click="emit('pick', id)"
        >
          <div class="card-top">
            <span class="rank">{{ String(i + 1).padStart(2, '0') }}</span>
            <span class="count">{{ architectures.filter(a => a.roof === id).length }} 例</span>
          </div>
          <svg viewBox="0 0 160 86" class="drawing">
            <path :d="shapes[id]" fill="rgba(216,180,108,0.09)" stroke="rgba(216,180,108,0.35)" stroke-width="1" />
            <path
              v-for="(d, j) in ridges[id]" :key="j"
              :d="d" fill="none" stroke="#d8b46c" stroke-width="1.6" stroke-linecap="round"
            />
            <line x1="8" y1="76" x2="152" y2="76" stroke="rgba(216,180,108,0.22)" stroke-width="1" stroke-dasharray="3 4" />
          </svg>
          <div class="cname serif">{{ meta.roofTypes.find(r => r.id === id)?.name }}</div>
          <div class="cdesc">{{ meta.roofTypes.find(r => r.id === id)?.desc }}</div>
          <div class="examples">
            {{ architectures.filter(a => a.roof === id).slice(0, 2).map(a => a.name).join(' · ') || '—' }}
          </div>
        </button>
      </div>

      <div class="note">
        <span class="section-label">等 级 秩 序</span>
        <p>重檐庑殿 &gt; 重檐歇山 &gt; 单檐庑殿 &gt; 单檐歇山 &gt; 悬山 &gt; 硬山。攒尖与卷棚多用于亭榭园林，不拘殿式等级；碉楼平顶则属于另一套营造体系。等级不是审美的天花板——它只是古人给秩序画的一条线。</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay {
  position: absolute; inset: 0; z-index: 40;
  display: grid; place-items: center;
  background: rgba(6,5,4,.82);
  backdrop-filter: blur(10px);
  animation: fade .3s ease;
}
@keyframes fade { from { opacity: 0 } to { opacity: 1 } }
.atlas {
  width: min(1000px, 92%); max-height: 88%; overflow-y: auto;
  background: linear-gradient(160deg, #1a1712, #100e0b);
  border: 1px solid var(--line-strong);
  box-shadow: var(--shadow), inset 0 1px 0 rgba(255,235,190,.06);
  padding: 30px 34px 26px;
}
.atlas-head { display: flex; justify-content: space-between; align-items: flex-start; }
.atlas-head h2 { font-size: 26px; letter-spacing: .18em; color: #f4ead8; margin: 6px 0; }
.atlas-head p { font-size: 11px; color: var(--muted); }
.close { font-size: 26px; color: var(--muted); line-height: 1; padding: 0 4px; }
.close:hover { color: var(--gold); }
.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 26px 0 22px; }
.card {
  text-align: left; padding: 12px 13px 14px;
  border: 1px solid var(--line);
  background: rgba(255,255,255,.016);
  transition: all .22s;
}
.card:hover { border-color: var(--gold); background: rgba(216,180,108,.06); transform: translateY(-3px); }
.card-top { display: flex; justify-content: space-between; align-items: center; }
.rank { font-family: var(--serif); font-size: 11px; color: var(--gold-dim); }
.count { font-size: 9px; color: var(--vermilion); }
.drawing { width: 100%; height: 92px; display: block; margin: 4px 0 8px; }
.cname { font-size: 15px; color: #ece1cb; letter-spacing: .1em; }
.cdesc { font-size: 10px; color: var(--text-dim); margin-top: 3px; }
.examples { font-size: 9px; color: var(--muted); margin-top: 9px; padding-top: 8px; border-top: 1px solid var(--line); }
.note { padding: 16px 18px; border-left: 2px solid var(--vermilion); background: rgba(188,75,52,.055); }
.note p { font-size: 11px; color: var(--text-dim); line-height: 1.9; margin-top: 7px; }
@media (max-width: 900px) { .grid { grid-template-columns: repeat(2, 1fr); } }
</style>
