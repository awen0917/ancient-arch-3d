import type { Architecture } from '@/types'
import type { TimeOfDay, Weather } from './SceneManager'

type Voice = 'guqin' | 'bell' | 'flute' | 'pluck' | 'bowl' | 'horn'

interface Mood {
  name: string
  root: number          // 主音基频 (Hz)
  lead: Voice
  accent: Voice
  tempo: number         // 平均音符间隔 (秒)
  density: number       // 发音概率
  drone: number         // 持续低音音量
  bellEvery: number     // 每 N 次节奏敲一次 accent
  bright: number        // 明亮度 0..1
  reverb: number        // 混响湿度 0..1
  octave: number        // 旋律音区偏移
}

/** 五声音阶：宫 商 角 徵 羽 */
const PENTA = [0, 2, 4, 7, 9]

/** 每种建筑意境一套乐像，按建筑逐一映射、按类别兜底 */
const MOODS: Record<string, Mood> = {
  ya:      { name: '黄钟雅乐', root: 130.81, lead: 'bell',  accent: 'bowl',  tempo: 1.5, density: 0.72, drone: 0.20, bellEvery: 5, bright: 0.72, reverb: 0.52, octave: 0 },
  ritual:  { name: '圜丘清乐', root: 146.83, lead: 'bell',  accent: 'flute', tempo: 1.7, density: 0.62, drone: 0.22, bellEvery: 4, bright: 0.80, reverb: 0.60, octave: 1 },
  zen:     { name: '禅林钟磬', root: 110.00, lead: 'bowl',  accent: 'bell',  tempo: 2.3, density: 0.50, drone: 0.16, bellEvery: 6, bright: 0.48, reverb: 0.74, octave: 0 },
  pagoda:  { name: '古塔风铎', root: 98.00,  lead: 'bowl',  accent: 'bell',  tempo: 2.0, density: 0.56, drone: 0.20, bellEvery: 5, bright: 0.44, reverb: 0.70, octave: 0 },
  suzhu:   { name: '宋韵丝竹', root: 164.81, lead: 'pluck', accent: 'flute', tempo: 1.1, density: 0.80, drone: 0.10, bellEvery: 7, bright: 0.76, reverb: 0.42, octave: 0 },
  garden:  { name: '琴箫清音', root: 146.83, lead: 'guqin', accent: 'flute', tempo: 1.6, density: 0.60, drone: 0.08, bellEvery: 9, bright: 0.66, reverb: 0.50, octave: 0 },
  tower:   { name: '登临怀古', root: 123.47, lead: 'flute', accent: 'bell',  tempo: 1.5, density: 0.62, drone: 0.14, bellEvery: 6, bright: 0.62, reverb: 0.64, octave: 1 },
  folk:    { name: '山野乡音', root: 174.61, lead: 'pluck', accent: 'guqin', tempo: 0.95, density: 0.84, drone: 0.10, bellEvery: 8, bright: 0.82, reverb: 0.32, octave: 0 },
  plateau: { name: '雪域诵钵', root: 87.31,  lead: 'horn',  accent: 'bowl',  tempo: 2.6, density: 0.46, drone: 0.26, bellEvery: 6, bright: 0.40, reverb: 0.80, octave: 0 },
  cliff:   { name: '空谷跫音', root: 116.54, lead: 'bowl',  accent: 'flute', tempo: 2.4, density: 0.44, drone: 0.12, bellEvery: 6, bright: 0.52, reverb: 0.86, octave: 1 },
  water:   { name: '流水清调', root: 164.81, lead: 'guqin', accent: 'pluck', tempo: 1.2, density: 0.76, drone: 0.09, bellEvery: 9, bright: 0.78, reverb: 0.46, octave: 0 },
  overseas:{ name: '侨乡旧梦', root: 138.59, lead: 'pluck', accent: 'flute', tempo: 1.25, density: 0.72, drone: 0.12, bellEvery: 7, bright: 0.74, reverb: 0.48, octave: 0 },
}

const BY_ARCHITECTURE: Record<string, keyof typeof MOODS> = {
  taihedian: 'ya', dachengdian: 'ya', jiaolou: 'ya',
  qiniandian: 'ritual',
  foguangsi: 'zen', baoguosi: 'zen', guanyinge: 'zen', monidian: 'zen',
  songyuesi: 'pagoda', yingxian: 'pagoda',
  jinci: 'suzhu', chenjiaci: 'suzhu', sanqingdian: 'suzhu',
  yuanxiangtang: 'garden', hongcun: 'garden',
  tengwangge: 'tower', yueyanglou: 'tower',
  tulou: 'folk', qiaojiayuan: 'folk',
  budala: 'plateau',
  xuankongsi: 'cliff',
  chengyangqiao: 'water', zhaozhouqiao: 'water',
  kaiping: 'overseas',
}

const BY_CATEGORY: Record<string, keyof typeof MOODS> = {
  palace: 'ya', temple: 'ritual', religion: 'zen', garden: 'garden',
  tower: 'tower', folk: 'folk', pagoda: 'pagoda', bridge: 'water',
  ancestral: 'suzhu', confucian: 'ya',
}

const WEATHER_LABEL: Record<Weather, string> = {
  clear: '晴', rain: '烟雨', snow: '落雪', fog: '云岚',
}

function impulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(2, len, ctx.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay)
  }
  return buf
}

function noiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * seconds)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  return buf
}

/**
 * 程序化古风意境配乐：五声音阶 + 建筑专属乐像 + 天气/昼夜实时调制。
 * 仅在用户点击开启后创建 AudioContext，遵守浏览器自动播放策略。
 */
export class AmbientMusic {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private dry: GainNode | null = null
  private wet: GainNode | null = null
  private convolver: ConvolverNode | null = null
  private toneFilter: BiquadFilterNode | null = null
  private droneOsc: OscillatorNode[] = []
  private droneGain: GainNode | null = null
  private ambSrc: AudioBufferSourceNode | null = null
  private ambFilter: BiquadFilterNode | null = null
  private ambGain: GainNode | null = null
  private timer: number | null = null

  private enabled = false
  private ducked = false
  private beat = 0
  private degree = 0
  private moodKey: keyof typeof MOODS = 'ya'
  private weather: Weather = 'clear'
  private timeOfDay: TimeOfDay = 'dusk'

  private get effective(): Mood {
    const base = MOODS[this.moodKey]
    const w = this.weather, t = this.timeOfDay
    const wBright = w === 'clear' ? 0.12 : w === 'rain' ? -0.24 : w === 'snow' ? 0.06 : -0.20
    const wReverb = w === 'clear' ? -0.08 : w === 'rain' ? 0.14 : w === 'snow' ? 0.22 : 0.32
    const wDensity = w === 'clear' ? 0.06 : w === 'rain' ? -0.12 : w === 'snow' ? -0.22 : -0.16
    const wTempo = w === 'clear' ? 0.94 : w === 'rain' ? 1.12 : w === 'snow' ? 1.32 : 1.22
    const tBright = t === 'day' ? 0.10 : t === 'night' ? -0.14 : 0
    const tTempo = t === 'night' ? 1.14 : t === 'day' ? 0.94 : 1
    const tDensity = t === 'night' ? -0.08 : t === 'day' ? 0.04 : 0
    return {
      ...base,
      bright: clamp(base.bright + wBright + tBright),
      reverb: clamp(base.reverb + wReverb + (t === 'night' ? 0.08 : 0)),
      density: clamp(base.density + wDensity + tDensity, 0.2, 0.95),
      tempo: base.tempo * wTempo * tTempo,
      octave: base.octave + (w === 'snow' ? 1 : 0),
    }
  }

  get moodLabel(): string {
    return `${MOODS[this.moodKey].name} · ${WEATHER_LABEL[this.weather]}`
  }
  get isEnabled(): boolean { return this.enabled }

  setScene(arch: Architecture | null, weather: Weather, timeOfDay: TimeOfDay): void {
    this.weather = weather
    this.timeOfDay = timeOfDay
    const key = arch ? (BY_ARCHITECTURE[arch.id] ?? BY_CATEGORY[arch.category] ?? 'garden') : 'garden'
    this.moodKey = key
    if (this.ctx) this.applyParams()
  }

  async setEnabled(on: boolean): Promise<void> {
    this.enabled = on
    if (on) {
      this.ensureContext()
      if (this.ctx?.state === 'suspended') await this.ctx.resume()
      this.applyParams()
      this.fadeMaster(0.24 * (this.ducked ? 0.35 : 1), 0.8)
      this.schedule()
    } else {
      this.fadeMaster(0, 0.5)
      if (this.timer !== null) { window.clearTimeout(this.timer); this.timer = null }
      const ctx = this.ctx
      if (ctx) window.setTimeout(() => { if (!this.enabled && ctx.state === 'running') ctx.suspend() }, 550)
    }
  }

  /** 朗读时压低背景音量，读毕恢复 */
  setDucked(v: boolean): void {
    this.ducked = v
    if (this.enabled && this.ctx) this.fadeMaster(0.24 * (v ? 0.35 : 1), 0.4)
  }

  private ensureContext(): void {
    if (this.ctx) return
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    const ctx = new Ctor()
    this.ctx = ctx

    this.master = ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(ctx.destination)

    this.toneFilter = ctx.createBiquadFilter()
    this.toneFilter.type = 'lowpass'
    this.toneFilter.frequency.value = 2600
    this.toneFilter.connect(this.master)

    this.dry = ctx.createGain()
    this.dry.gain.value = 0.7
    this.dry.connect(this.toneFilter)

    this.convolver = ctx.createConvolver()
    this.convolver.buffer = impulse(ctx, 2.8, 2.6)
    this.wet = ctx.createGain()
    this.wet.gain.value = 0.4
    this.convolver.connect(this.wet)
    this.wet.connect(this.toneFilter)

    // 持续低音 drone：根音 + 纯五度
    this.droneGain = ctx.createGain()
    this.droneGain.gain.value = 0
    const dgFilter = ctx.createBiquadFilter()
    dgFilter.type = 'lowpass'
    dgFilter.frequency.value = 420
    this.droneGain.connect(dgFilter)
    dgFilter.connect(this.master)
    for (const ratio of [1, 1.5]) {
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = 100 * ratio
      o.connect(this.droneGain)
      o.start()
      this.droneOsc.push(o)
    }

    // 环境噪声层：雨声 / 风声 / 雾气
    this.ambSrc = ctx.createBufferSource()
    this.ambSrc.buffer = noiseBuffer(ctx)
    this.ambSrc.loop = true
    this.ambFilter = ctx.createBiquadFilter()
    this.ambFilter.type = 'bandpass'
    this.ambFilter.frequency.value = 1200
    this.ambFilter.Q.value = 0.6
    this.ambGain = ctx.createGain()
    this.ambGain.gain.value = 0
    this.ambSrc.connect(this.ambFilter)
    this.ambFilter.connect(this.ambGain)
    this.ambGain.connect(this.master)
    this.ambSrc.start()
  }

  private applyParams(): void {
    const ctx = this.ctx
    if (!ctx) return
    const m = this.effective
    const now = ctx.currentTime
    this.droneOsc.forEach((o, i) => o.frequency.setTargetAtTime(m.root * (i === 0 ? 0.5 : 0.75), now, 0.6))
    this.droneGain?.gain.setTargetAtTime(m.drone, now, 0.6)
    this.toneFilter?.frequency.setTargetAtTime(1100 + m.bright * 3800, now, 0.5)
    this.dry?.gain.setTargetAtTime(1 - m.reverb * 0.55, now, 0.5)
    this.wet?.gain.setTargetAtTime(m.reverb * 0.85, now, 0.5)
    const rain = this.weather === 'rain'
    const wind = this.weather === 'snow' || this.weather === 'fog'
    this.ambFilter?.frequency.setTargetAtTime(rain ? 1600 : wind ? 260 : 800, now, 0.5)
    if (this.ambFilter) this.ambFilter.Q.value = rain ? 0.45 : 0.9
    this.ambGain?.gain.setTargetAtTime(rain ? 0.075 : wind ? 0.045 : 0, now, 0.6)
  }

  private fadeMaster(target: number, seconds: number): void {
    if (!this.ctx || !this.master) return
    const now = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(now)
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now)
    this.master.gain.linearRampToValueAtTime(target, now + seconds)
  }

  private schedule(): void {
    if (!this.enabled || !this.ctx) return
    const m = this.effective
    const interval = m.tempo * (0.72 + Math.random() * 0.56)
    this.timer = window.setTimeout(() => {
      if (!this.enabled || !this.ctx) return
      this.beat++
      // 旋律在五声音阶上小步游走，偏好落在宫/徵/羽等稳定音
      const step = Math.random() < 0.72 ? (Math.random() < 0.5 ? -1 : 1) : (Math.random() < 0.5 ? -2 : 2)
      this.degree = clamp(this.degree + step, 0, 4)
      if (Math.random() < m.density) {
        const semi = PENTA[this.degree] + (m.octave * 12)
        const freq = m.root * Math.pow(2, semi / 12)
        this.voice(m.lead, freq, 0.24 + Math.random() * 0.1)
      }
      if (this.beat % m.bellEvery === 0) {
        const semi = (Math.random() < 0.5 ? 0 : 7) + m.octave * 12
        this.voice(m.accent, m.root * Math.pow(2, semi / 12) * 2, 0.16)
      }
      this.schedule()
    }, interval * 1000)
  }

  private voice(type: Voice, freq: number, level: number): void {
    const ctx = this.ctx
    if (!ctx || !this.dry || !this.wet) return
    const now = ctx.currentTime
    const env = ctx.createGain()
    env.gain.value = 0.0001
    env.connect(this.dry)
    env.connect(this.wet)

    const add = (ratio: number, wave: OscillatorType, weight: number, detune = 0) => {
      const o = ctx.createOscillator()
      o.type = wave
      o.frequency.value = freq * ratio
      if (detune) o.detune.value = detune
      const g = ctx.createGain()
      g.gain.value = weight
      o.connect(g)
      g.connect(env)
      o.start(now)
      return o
    }

    const fade = (attack: number, decay: number, peak = level) => {
      env.gain.setValueAtTime(0.0001, now)
      env.gain.linearRampToValueAtTime(peak, now + attack)
      env.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay)
    }
    const stopAll = (oscs: OscillatorNode[], at: number) =>
      oscs.forEach(o => { try { o.stop(at) } catch { /* already stopped */ } })

    switch (type) {
      case 'guqin': {
        const o = [add(1, 'triangle', 1), add(2, 'sine', 0.22)]
        fade(0.008, 2.0)
        stopAll(o, now + 2.1)
        break
      }
      case 'pluck': {
        const o = [add(1, 'triangle', 1), add(2, 'sine', 0.35), add(3, 'sine', 0.12)]
        fade(0.004, 1.1)
        stopAll(o, now + 1.2)
        break
      }
      case 'flute': {
        const o = [add(1, 'sine', 1), add(2, 'sine', 0.16), add(3, 'sine', 0.08, 4)]
        fade(0.22, 1.7, level * 0.85)
        stopAll(o, now + 2.0)
        break
      }
      case 'bell': {
        const o = [add(1, 'sine', 1), add(2.76, 'sine', 0.32), add(5.4, 'sine', 0.1)]
        fade(0.005, 3.4, level * 0.9)
        stopAll(o, now + 3.5)
        break
      }
      case 'bowl': {
        const o = [add(1, 'sine', 1), add(2.01, 'sine', 0.42), add(3.9, 'sine', 0.14)]
        fade(0.14, 4.2, level * 0.85)
        stopAll(o, now + 4.4)
        break
      }
      case 'horn': {
        const o = [add(1, 'sine', 1), add(2, 'triangle', 0.25), add(3, 'sine', 0.1)]
        fade(0.5, 2.6, level * 0.9)
        stopAll(o, now + 3.2)
        break
      }
    }
  }

  dispose(): void {
    this.setEnabled(false)
    this.droneOsc.forEach(o => { try { o.stop() } catch { /* noop */ } })
    this.droneOsc = []
    try { this.ambSrc?.stop() } catch { /* noop */ }
    this.ambSrc = null
    this.ctx?.close()
    this.ctx = null
  }
}

function clamp(v: number, lo = 0, hi = 1): number { return Math.min(hi, Math.max(lo, v)) }
