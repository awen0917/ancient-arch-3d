import raw from '../../server/data/architectures.json'
import type { AtlasData } from '@/types'

const local = raw as AtlasData
let current: AtlasData = local

/** 优先使用 Python 后端数据；未启动后端时自动降级到本地数据源 */
export async function loadAtlas(): Promise<AtlasData> {
  try {
    const res = await fetch('/api/atlas', { signal: AbortSignal.timeout(2200) })
    if (res.ok) {
      const data = (await res.json()) as AtlasData
      if (data?.architectures?.length) {
        current = data
        return data
      }
    }
  } catch {
    /* 后端未启动，使用内置数据 */
  }
  current = local
  return local
}

export function getAtlas(): AtlasData { return current }

export function categoryName(id: string): string {
  return current.meta.categories.find(c => c.id === id)?.name ?? id
}
export function regionName(id: string): string {
  return current.meta.regions.find(r => r.id === id)?.name ?? id
}
export function systemName(id: string): string {
  return current.meta.systems.find(s => s.id === id)?.name ?? id
}
export function roofName(id: string): string {
  return current.meta.roofTypes.find(r => r.id === id)?.name ?? id
}
