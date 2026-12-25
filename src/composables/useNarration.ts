import { onBeforeUnmount, ref } from 'vue'
import type { NarrationChapter } from '@/types'

/** 基于 Web Speech API 的中文章节导读 */
export function useNarration() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window
  const speaking = ref(false)
  const paused = ref(false)
  const index = ref(0)
  const rate = ref(0.92)
  const voices = ref<SpeechSynthesisVoice[]>([])
  const voiceIndex = ref(0)

  let chapters: NarrationChapter[] = []
  let currentId = ''
  let lastUtterance: SpeechSynthesisUtterance | null = null

  function loadVoices() {
    if (!supported) return
    const all = window.speechSynthesis.getVoices()
    const zh = all.filter(v => /zh|cmn|Chinese/i.test(v.lang + v.name))
    voices.value = zh.length ? zh : all.slice(0, 2)
  }

  if (supported) {
    loadVoices()
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices)
  }

  function cancel() {
    if (!supported) return
    window.speechSynthesis.cancel()
    lastUtterance = null
    speaking.value = false
    paused.value = false
  }

  function speakAt(i: number, id: string) {
    if (!supported || !chapters.length) return
    currentId = id
    index.value = Math.max(0, Math.min(i, chapters.length - 1))
    window.speechSynthesis.cancel()

    const c = chapters[index.value]
    const u = new SpeechSynthesisUtterance(`${c.title}。${c.text}`)
    u.lang = 'zh-CN'
    u.rate = rate.value
    u.pitch = 0.98
    u.volume = 1
    const v = voices.value[voiceIndex.value]
    if (v) u.voice = v

    u.onend = () => {
      if (currentId !== id) return
      if (index.value < chapters.length - 1) {
        index.value += 1
        speakAt(index.value, id)
      } else {
        speaking.value = false
        paused.value = false
      }
    }
    u.onerror = () => { speaking.value = false; paused.value = false }

    lastUtterance = u
    window.speechSynthesis.speak(u)
    speaking.value = true
    paused.value = false
  }

  function play(list: NarrationChapter[], id: string, start = 0) {
    chapters = list
    currentId = id
    speakAt(start, id)
  }

  function toggle(list: NarrationChapter[], id: string) {
    if (!supported) return
    if (speaking.value && !paused.value) {
      window.speechSynthesis.pause()
      paused.value = true
    } else if (paused.value) {
      window.speechSynthesis.resume()
      paused.value = false
    } else {
      chapters = list
      play(list, id, index.value)
    }
  }

  function next(id: string) {
    if (index.value < chapters.length - 1) speakAt(index.value + 1, id)
  }
  function prev(id: string) {
    if (index.value > 0) speakAt(index.value - 1, id)
  }
  function setRate(v: number) {
    rate.value = v
    if (speaking.value && chapters.length) {
      const wasPaused = paused.value
      speakAt(index.value, currentId)
      if (wasPaused) { window.speechSynthesis.pause(); paused.value = true }
    }
  }
  function cycleVoice() {
    if (!voices.value.length) return
    voiceIndex.value = (voiceIndex.value + 1) % voices.value.length
    if (speaking.value) speakAt(index.value, currentId)
  }

  onBeforeUnmount(() => {
    if (supported) window.speechSynthesis.removeEventListener('voiceschanged', loadVoices)
    cancel()
  })

  return {
    supported, speaking, paused, index, rate, voices, voiceIndex,
    play, toggle, next, prev, cancel, setRate, cycleVoice,
  }
}
