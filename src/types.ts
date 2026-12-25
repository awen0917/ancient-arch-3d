export interface MetaItem {
  id: string
  name: string
  desc: string
}

export interface Meta {
  title: string
  subtitle: string
  version: string
  description: string
  categories: MetaItem[]
  regions: MetaItem[]
  systems: MetaItem[]
  roofTypes: MetaItem[]
}

export interface Fact { label: string; value: string }
export interface NarrationChapter { title: string; text: string }
export interface Hotspot {
  id: string
  title: string
  layer: string
  position: [number, number, number]
  text: string
}

export interface Architecture {
  id: string
  name: string
  alias: string
  english: string
  location: string
  era: string
  year: number
  category: string
  region: string
  system: string
  roof: string
  archetype: string
  palette: string
  grade: string
  bays: number
  depth: number
  stories: number
  doubleEave: boolean
  summary: string
  lead: string
  tags: string[]
  facts: Fact[]
  narration: NarrationChapter[]
  hotspots: Hotspot[]
}

export interface AtlasData {
  meta: Meta
  architectures: Architecture[]
}

export interface Filters {
  query: string
  category: string
  region: string
  system: string
  roof: string
  era: string
}
