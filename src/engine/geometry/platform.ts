import * as THREE from 'three'
import { createStoneBalustrade } from './joints'

export interface PlatformOptions {
  width: number
  depth: number
  levels?: number
  height?: number
  stone: THREE.Material
  rail?: THREE.Material
  railings?: boolean
  steps?: boolean
  /** 须弥座束腰 */
  summit?: boolean
}

/** 多层石台基（含须弥座、望柱栏杆、踏跺） */
export function createPlatform(o: PlatformOptions): THREE.Group {
  const g = new THREE.Group()
  const levels = o.levels ?? 2
  const total = o.height ?? 0.9
  let y = 0

  for (let i = 0; i < levels; i++) {
    const t = i / Math.max(1, levels - 1)
    const w = o.width * (1 + t * 0.09)
    const d = o.depth * (1 + t * 0.09)
    const h = total / levels
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), o.stone)
    slab.position.y = y + h / 2
    slab.receiveShadow = true
    slab.castShadow = true
    g.add(slab)

    // 每层外沿的叠涩线脚
    const edge = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.12, h * 0.18, d + 0.12),
      o.stone,
    )
    edge.position.y = y + h * 0.92
    g.add(edge)
    y += h
  }

  if (o.summit) {
    const waist = new THREE.Mesh(
      new THREE.BoxGeometry(o.width * 0.94, total * 0.16, o.depth * 0.94),
      o.stone,
    )
    waist.position.y = total * 0.48
    g.add(waist)
  }

  if (o.railings !== false) {
    const rw = o.width * 1.045
    const rd = o.depth * 1.045
    const mat = o.rail ?? o.stone
    const P = { wood: mat, paint: mat, gold: mat, stone: mat }
    // 地栿 + 望柱 + 透雕栏板 + 扶手，逐段咬合
    for (const z of [rd / 2, -rd / 2]) {
      const rail = createStoneBalustrade(rw, P, { posts: 8 })
      rail.position.set(0, total, z)
      g.add(rail)
    }
    for (const x of [rw / 2, -rw / 2]) {
      const rail = createStoneBalustrade(rd, P, { posts: 5, axis: 'z' })
      rail.position.set(x, total, 0)
      g.add(rail)
    }
  }

  if (o.steps !== false) {
    const count = 5
    const sw = o.width * 0.3
    for (let i = 0; i < count; i++) {
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(sw, total / count, 0.3),
        o.stone,
      )
      step.position.set(0, (i + 0.5) * total / count, o.depth / 2 + 0.15 + (count - i - 1) * 0.3)
      step.receiveShadow = true
      g.add(step)
    }
  }

  return g
}

/** 圆形台基（祈年殿、土楼内院） */
export function createCircularPlatform(radius: number, levels: number, height: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  let y = 0
  for (let i = 0; i < levels; i++) {
    const t = i / Math.max(1, levels - 1)
    const r = radius * (1 + t * 0.12)
    const h = height / levels
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.04, h, 64), mat)
    cyl.position.y = y + h / 2
    cyl.receiveShadow = true
    cyl.castShadow = true
    g.add(cyl)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 64), mat)
    rim.rotation.x = Math.PI / 2
    rim.position.y = y + h
    g.add(rim)
    y += h
  }
  return g
}
