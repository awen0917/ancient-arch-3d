import * as THREE from 'three'
import type { Architecture } from '@/types'
import { buildRoofGeometry, type RoofOptions, type RoofType } from './geometry/roof'
import { createDougong } from './geometry/dougong'
import { createPlatform, createCircularPlatform } from './geometry/platform'
import { createRidgeOrnaments, createFinial, createColumnBase, createEaveTiles } from './geometry/ornaments'
import { createColumn, createLattice, createArchBracket, createPineTree, createStoneLion } from './geometry/details'
import {
  createColumnHeadJoint, createDougongRowAt, createEaveSupport,
  createBeamWithHead, createCamelHump, createShortColumn,
  createVoussoirArch, createBalconyDeck, createStoneBalustrade,
} from './geometry/joints'
import { tileTexture, tileNormalTexture, woodTexture, stoneTexture, earthTexture, paintTexture } from './textures'
import { buildExplodePlan, type ExplodePlan } from './explode'

export type LayerId = 'platform' | 'column' | 'beam' | 'bracket' | 'roof' | 'ornament' | 'wall' | 'arch'

export interface BuiltArchitecture {
  root: THREE.Group
  layers: Record<LayerId, THREE.Group>
  scenery: THREE.Group
  plan: ExplodePlan
}

interface Palette {
  tile: THREE.MeshStandardMaterial
  wood: THREE.MeshStandardMaterial
  paint: THREE.MeshStandardMaterial
  gold: THREE.MeshStandardMaterial
  stone: THREE.MeshStandardMaterial
  wall: THREE.MeshStandardMaterial
  accent: THREE.MeshStandardMaterial
  earth: THREE.MeshStandardMaterial
}

const COLORS: Record<string, Record<string, string>> = {
  imperial: { tile: '#a97b26', light: '#e3bd60', dark: '#5f4212', wood: '#9b3427', paint: '#206878', gold: '#d9b45c', stone: '#d2cbbc', wall: '#8f2f23', accent: '#e0c169', earth: '#8a7355' },
  blue: { tile: '#2e5f86', light: '#79a8ca', dark: '#15304a', wood: '#9b3427', paint: '#206878', gold: '#d9b45c', stone: '#d2cbbc', wall: '#8f2f23', accent: '#e0c169', earth: '#8a7355' },
  tang: { tile: '#5f5d55', light: '#8b887c', dark: '#33322e', wood: '#87402d', paint: '#6b4a34', gold: '#c2a46a', stone: '#b9b2a4', wall: '#9b5a3c', accent: '#c9a86a', earth: '#8a7355' },
  song: { tile: '#666d68', light: '#929a92', dark: '#383e3a', wood: '#825139', paint: '#2e6a69', gold: '#c5a76a', stone: '#b8b5aa', wall: '#b08b68', accent: '#c9a86a', earth: '#8a7355' },
  jiangnan: { tile: '#4b504d', light: '#777d78', dark: '#282c2a', wood: '#5c4636', paint: '#9a9480', gold: '#c9a86a', stone: '#a9a49a', wall: '#e6e1d5', accent: '#6d8f83', earth: '#8a7355' },
  lingnan: { tile: '#5a5650', light: '#858076', dark: '#2f2c28', wood: '#704731', paint: '#2b7079', gold: '#cf9a4c', stone: '#b0a696', wall: '#b8aa93', accent: '#cf7046', earth: '#8a7355' },
  earth: { tile: '#8a6640', light: '#b58b58', dark: '#543b22', wood: '#5a3a22', paint: '#7a5a3a', gold: '#c9a86a', stone: '#8d7a60', wall: '#a97c4d', accent: '#d0a25e', earth: '#a2764a' },
  tibet: { tile: '#c19a2e', light: '#e6c867', dark: '#7a5b18', wood: '#7f3f2e', paint: '#b7893c', gold: '#e8ca6a', stone: '#bcae96', wall: '#eee4cf', accent: '#a03329', earth: '#9a8468' },
  stone: { tile: '#8d8a82', light: '#b3afa5', dark: '#5a5852', wood: '#6b4a36', paint: '#8d8a82', gold: '#c4a878', stone: '#a8a398', wall: '#a8a398', accent: '#c4a878', earth: '#8a7355' },
}

function buildPalette(name: string): Palette {
  const c = COLORS[name] ?? COLORS.imperial
  const key = name
  const woodMap = woodTexture(c.wood, key + '-wood')
  const stoneMap = stoneTexture(c.stone, key + '-stone')
  return {
    tile: new THREE.MeshStandardMaterial({
      map: tileTexture(c.tile, c.light, c.dark, key),
      normalMap: tileNormalTexture(),
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.76, metalness: 0.06, side: THREE.DoubleSide,
    }),
    wood: new THREE.MeshStandardMaterial({ map: woodMap, bumpMap: woodMap, bumpScale: 0.012, roughness: 0.74 }),
    paint: new THREE.MeshStandardMaterial({ map: paintTexture(name === 'imperial' ? 'hexuan' : name === 'song' ? 'xuanzi' : 'plain', c.paint, key + '-paint'), roughness: 0.68 }),
    gold: new THREE.MeshStandardMaterial({ color: c.gold, metalness: 0.72, roughness: 0.3 }),
    stone: new THREE.MeshStandardMaterial({ map: stoneMap, bumpMap: stoneMap, bumpScale: 0.01, roughness: 0.92 }),
    wall: new THREE.MeshStandardMaterial({ color: c.wall, roughness: 0.92 }),
    accent: new THREE.MeshStandardMaterial({ color: c.accent, roughness: 0.6, metalness: 0.15 }),
    earth: new THREE.MeshStandardMaterial({ map: earthTexture(c.earth, key + '-earth'), roughness: 0.98, side: THREE.DoubleSide }),
  }
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = shadow
  m.receiveShadow = true
  return m
}

function makeLayers(): Record<LayerId, THREE.Group> {
  const ids: LayerId[] = ['platform', 'column', 'beam', 'bracket', 'roof', 'ornament', 'wall', 'arch']
  const l = {} as Record<LayerId, THREE.Group>
  ids.forEach(id => { l[id] = new THREE.Group(); l[id].name = id })
  return l
}

/** 统一添加一层屋顶与脊饰 */
function addRoof(
  L: Record<LayerId, THREE.Group>, P: Palette,
  o: RoofOptions, ridgeRatio?: number, beasts = 5, eaveSupport = true,
  offset: [number, number] = [0, 0],
): void {
  const keys: LayerId[] = ['roof', 'beam', 'wall', 'ornament']
  const before = {} as Record<LayerId, number>
  keys.forEach(k => { before[k] = L[k].children.length })
  const { shell, gables } = buildRoofGeometry(o)
  const roofMesh = mesh(shell, P.tile)
  // 屋面纹理按尺寸缩放
  L.roof.add(roofMesh)
  // 檐下承托：檐檩、檐椽、飞椽、连檐、望板，消除屋面悬空感
  if (eaveSupport) L.beam.add(createEaveSupport(o, P))
  gables.forEach(g => L.wall.add(mesh(g, new THREE.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.9, side: THREE.DoubleSide }))))
  const ridge = createRidgeOrnaments({
    type: o.type, width: o.width, depth: o.depth, eaveY: o.eaveY, ridgeY: o.ridgeY,
    ridgeRatio: ridgeRatio ?? o.ridgeRatio, main: P.tile, accent: P.gold, beasts,
  })
  ridge.name = 'ridge-ornaments'
  L.ornament.add(ridge)
  L.ornament.add(createEaveTiles({
    type: o.type, width: o.width, depth: o.depth, eaveY: o.eaveY, ridgeY: o.ridgeY,
    main: P.tile, accent: P.gold,
  }, P.tile))
  // 支持将整组屋面 / 檐椽 / 脊饰平移到指定柱位（如风雨桥三座塔亭）
  if (offset[0] || offset[1]) {
    keys.forEach(k => {
      L[k].children.slice(before[k]).forEach(obj => obj.position.set(offset[0], 0, offset[1]))
    })
  }
}

/** 矩形柱网，返回柱头坐标供斗拱精确定位 */
function addColumnGrid(
  L: Record<LayerId, THREE.Group>, P: Palette,
  W: number, D: number, nx: number, nz: number, baseY: number, h: number, r = 0.17,
  headScale = 1,
): [number, number][] {
  const pts: [number, number][] = []
  for (let i = 0; i <= nx; i++) {
    for (let j = 0; j <= nz; j++) {
      const x = -W / 2 + (i / nx) * W
      const z = -D / 2 + (j / nz) * D
      const col = createColumn(r, h, P.wood)
      col.position.set(x, baseY, z)
      L.column.add(col)
      const base = createColumnBase(P.stone, r)
      base.position.set(x, baseY, z)
      L.column.add(base)
      // 柱头节点：柱盘、栌斗、柱头枋、雀替、额枋出头
      L.column.add(createColumnHeadJoint(x, z, P, {
        y: baseY + h, radius: r, axis: 'both', beamH: 0.26, scale: headScale,
      }))
      pts.push([x, z])
    }
  }
  return pts
}

// ---------------------------------------------------------------- 殿堂
function buildHall(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const W = Math.min(9.6, a.bays * 0.88)
  const D = Math.min(7.2, a.depth * 1.02)
  const baseY = a.region === 'jiangnan' ? 0.42 : 0.9
  const colH = a.region === 'jiangnan' ? 2.9 : 3.45
  const levels = a.grade === '最高等级' || a.doubleEave ? 3 : 2

  L.platform.add(createPlatform({ width: W + 0.5, depth: D + 0.5, levels, height: baseY, stone: P.stone, summit: baseY > 0.6 }))

  const pts = addColumnGrid(L, P, W, D, a.bays, a.depth, baseY, colH, 0.17)

  // 瓜棱柱（保国寺）：柱身拼合出的棱面感
  if (a.id === 'baoguosi') {
    L.column.children.forEach(c => {
      const m = c as THREE.Mesh
      if (m.geometry instanceof THREE.LatheGeometry && (m.geometry.parameters?.points?.length ?? 0) > 0) {
        m.geometry.dispose()
        m.geometry = new THREE.CylinderGeometry(0.155, 0.17, colH, 8, 1, true)
        m.position.y = baseY + colH / 2
      }
    })
  }
  // 三藻井（保国寺）/ 上昂斜撑（三清殿）：内檐构架示意
  if (a.id === 'baoguosi' || a.id === 'sanqingdian') {
    const wellY = baseY + colH + 0.3
    // 中央八角穹隆藻井 + 两侧斗四藻井
    const mkOct = (x: number, z: number, R: number) => {
      const well = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.42, 0.5, 8, 1, true), P.paint)
      well.position.set(x, wellY + 0.25, z)
      well.rotation.y = Math.PI / 8
      L.beam.add(well)
      const cap = new THREE.Mesh(new THREE.ConeGeometry(R * 0.42, 0.3, 8), P.paint)
      cap.position.set(x, wellY + 0.62, z)
      cap.rotation.y = Math.PI / 8
      L.beam.add(cap)
    }
    mkOct(0, D * 0.1, 1.05)
    mkOct(-W * 0.22, D * 0.1, 0.78)
    mkOct(W * 0.22, D * 0.1, 0.78)
    // 上昂：斜向上撑的杠杆
    if (a.id === 'sanqingdian') {
      for (const sx of [-1, 1]) {
        const ang = mesh(new THREE.BoxGeometry(0.1, 0.1, 1.9), P.wood)
        ang.rotation.x = -0.5
        ang.position.set(sx * W * 0.2, baseY + colH + 0.1, D * 0.28)
        L.bracket.add(ang)
      }
    }
  }

  // 额枋：穿过柱心，两端出头（梁头卷杀），与柱头雀替咬合
  for (const z of [-D / 2, D / 2]) {
    const f = createBeamWithHead(W, 0.26, 0.24, P, 0.3)
    f.position.set(0, baseY + colH - 0.12, z)
    L.beam.add(f)
  }
  for (const x of [-W / 2, W / 2]) {
    const f = createBeamWithHead(D, 0.26, 0.24, P, 0.3)
    f.rotation.y = Math.PI / 2
    f.position.set(x, baseY + colH - 0.12, 0)
    L.beam.add(f)
  }
  // 梁架：横梁 + 驼峰 + 蜀柱，层层抬起承檩
  for (let i = 0; i < 3; i++) {
    const z = -D / 3 + (i * D) / 3
    const b = createBeamWithHead(W, 0.2, 0.2, P, 0.26)
    b.position.set(0, baseY + colH + 0.12, z)
    L.beam.add(b)
    if (i < 2) {
      const hump = createCamelHump(0.2, 0.4, P)
      hump.position.set(0, baseY + colH + 0.22, z)
      L.beam.add(hump)
      const sc = createShortColumn(0.18, 0.075, P)
      sc.position.set(0, baseY + colH + 0.42, z)
      L.beam.add(sc)
    }
  }

  // 斗拱：四边分别按柱位排布，每朵正对柱头并朝对应檐面出跳
  // 斗拱宽度不得超过柱距，否则相邻斗拱互相穿插
  const dOpts = {
    scale: a.palette === 'tang' ? 0.58 : 0.5,
    layers: a.system === 'official' ? 3 : 2,
    arms: a.era.includes('唐') ? 2 : 1,
  }
  const dgY = baseY + colH + 0.36
  const atX = (v: number) => pts.filter(([x]) => Math.abs(x - v) < 0.01)
  const atZ = (v: number) => pts.filter(([, z]) => Math.abs(z - v) < 0.01)
  L.bracket.add(createDougongRowAt(atZ(D / 2), dgY, 0, P, dOpts))
  L.bracket.add(createDougongRowAt(atZ(-D / 2), dgY, Math.PI, P, dOpts))
  L.bracket.add(createDougongRowAt(atX(-W / 2), dgY, -Math.PI / 2, P, dOpts))
  L.bracket.add(createDougongRowAt(atX(W / 2), dgY, Math.PI / 2, P, dOpts))

  const eaveY = baseY + colH + 0.82
  const type: RoofType = a.roof === 'xieshan' ? 'gableHip' : a.roof === 'juanpeng' ? 'barrel' : 'hip'
  const ridgeRatio = a.roof === 'xieshan' ? 0.55 : 0.42
  const ridgeY = eaveY + (a.doubleEave ? 1.75 : 2.1)

  if (a.doubleEave) {
    // 下檐：环绕柱网的腰檐
    addRoof(L, P, {
      type: 'gableHip', width: W + 2.7, depth: D + 2.7,
      eaveY: baseY + colH - 0.55, ridgeY: baseY + colH + 0.35,
      curve: 0.62, upturn: 0.34, ridgeRatio: 0.58,
    }, 0.58, 3)
  }

  addRoof(L, P, {
    type, width: W + 1.9, depth: D + 1.9, eaveY, ridgeY,
    curve: a.palette === 'tang' ? 0.35 : 0.58,
    upturn: a.palette === 'tang' ? 0.18 : 0.34,
    ridgeRatio,
  }, ridgeRatio, a.id === 'taihedian' ? 10 : 5)

  // 四出抱厦（摩尼殿十字平面）：四个方向各出一间歇山小殿
  if (a.id === 'monidian') {
    for (const [dx, dz, rot] of [[0, 1, 0], [0, -1, Math.PI], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]] as [number, number, number][]) {
      const bw = 2.4
      const proj = (dz !== 0 ? D : W) / 2
      const cx = dx * (proj + 0.8), cz = dz * (proj + 0.8)
      // 抱厦柱
      for (const sx of [-1, 1]) {
        for (const so of [-0.7, 0.7]) {
          const px = dz !== 0 ? cx + sx * 0.95 : cx + so * 0.95
          const pz = dz !== 0 ? cz + so * 0.95 : cz + sx * 0.95
          const col = createColumn(0.1, colH - 0.5, P.wood)
          col.position.set(px, baseY, pz)
          L.column.add(col)
        }
      }
      // 抱厦屋面：歇山小顶
      addRoof(L, P, {
        type: 'gableHip', width: 2.6, depth: 2.6,
        eaveY: baseY + colH - 0.3, ridgeY: baseY + colH + 0.45,
        curve: 0.55, upturn: 0.3, ridgeRatio: 0.6,
      }, 0.6, 0, true, [cx, cz])
      // 抱厦槅扇
      const panel = mesh(new THREE.BoxGeometry(1.9, colH * 0.62, 0.06), P.wood)
      panel.position.set(cx, baseY + colH * 0.31, cz)
      L.wall.add(panel)
      const lat = createLattice(1.7, colH * 0.4, P.gold)
      lat.position.set(cx, baseY + colH * 0.35, cz + 0.04 * (dz >= 0 ? 1 : -1))
      L.wall.add(lat)
    }
  }

  // 墙与槅扇
  const wallH = colH * 0.82
  const back = mesh(new THREE.BoxGeometry(W - 0.4, wallH, 0.14), P.wall)
  back.position.set(0, baseY + wallH / 2, -D / 2 + 0.1)
  L.wall.add(back)
  for (const sx of [-1, 1]) {
    const side = mesh(new THREE.BoxGeometry(0.14, wallH, D - 0.4), P.wall)
    side.position.set(sx * (W / 2 - 0.1), baseY + wallH / 2, 0)
    L.wall.add(side)
  }
  const doorCount = Math.min(7, a.bays)
  for (let i = 0; i < doorCount; i++) {
    const x = -W / 2 + (i + 0.5) * W / doorCount
    const dw = W / doorCount - 0.09
    const door = mesh(new THREE.BoxGeometry(dw, wallH * 0.86, 0.08), i % 2 === 0 ? P.wood : P.paint)
    door.position.set(x, baseY + wallH * 0.43, D / 2 - 0.08)
    L.wall.add(door)
    const lattice = createLattice(dw * 0.86, wallH * 0.48, P.gold)
    lattice.position.set(x, baseY + wallH * 0.58, D / 2 - 0.032)
    L.wall.add(lattice)
    // 裙板：槅扇下部的实心板与边框
    const skirt = mesh(new THREE.BoxGeometry(dw * 0.86, wallH * 0.2, 0.02), P.paint)
    skirt.position.set(x, baseY + wallH * 0.12, D / 2 - 0.028)
    L.wall.add(skirt)
    const skirtFrame = mesh(new THREE.BoxGeometry(dw * 0.9, 0.025, 0.03), P.gold, false)
    skirtFrame.position.set(x, baseY + wallH * 0.22, D / 2 - 0.028)
    L.wall.add(skirtFrame)
    // 门钉：宫门金钉阵列
    const studGeo = new THREE.SphereGeometry(0.022, 6, 5)
    const studs = new THREE.InstancedMesh(studGeo, P.gold, 9)
    const dummy = new THREE.Object3D()
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      dummy.position.set(
        x + (c - 1) * dw * 0.24,
        baseY + wallH * (0.31 + r * 0.075),
        D / 2 - 0.022,
      )
      dummy.updateMatrix()
      studs.setMatrixAt(r * 3 + c, dummy.matrix)
    }
    studs.instanceMatrix.needsUpdate = true
    L.wall.add(studs)
  }
}

// ---------------------------------------------------------------- 圆形攒尖（祈年殿）
function buildCircular(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const R = 3.25
  L.platform.add(createCircularPlatform(R + 0.75, 3, 0.95, P.stone))
  // 每圈柱顶对准对应檐口，斗拱填充柱头与檐口之间的高差
  const rings = [{ r: 0.85, n: 4, h: 5.95 }, { r: 1.85, n: 12, h: 4.35 }, { r: 2.9, n: 12, h: 2.78 }]
  rings.forEach(({ r, n, h }) => {
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2
      const x = Math.cos(ang) * r, z = Math.sin(ang) * r
      const y0 = 0.95 + (r > 2 ? 0 : 0.35)
      const col = createColumn(0.14, h, P.wood)
      col.position.set(x, y0, z)
      L.column.add(col)
      L.column.add(createColumnHeadJoint(x, z, P, {
        y: y0 + h, radius: 0.14, axis: 'both', scale: 0.82, beamH: 0.22,
      }))
      L.bracket.add(singleDougong(P, x, y0 + h + 0.28, z, 0.62, 2))
      // 外圈柱间补槅扇，还原祈年殿的围合感
      if (r > 2) {
        const panel = mesh(new THREE.BoxGeometry(0.53, h * 0.82, 0.035), P.wood)
        panel.position.set(x, y0 + h * 0.41, z)
        panel.rotation.y = Math.PI / 2 - ang
        L.wall.add(panel)
        const lattice = createLattice(0.46, h * 0.66, P.gold)
        lattice.position.set(x, y0 + h * 0.46, z)
        lattice.rotation.y = Math.PI / 2 - ang
        L.wall.add(lattice)
      }
    }
  })
  const levels = [
    { r: R + 0.35, eave: 4.12, ridge: 6.05 },
    { r: 2.65, eave: 6.05, ridge: 7.65 },
    { r: 2.0, eave: 7.65, ridge: 9.15 },
  ]
  levels.forEach((lv, i) => {
    addRoof(L, P, {
      type: 'conical', width: lv.r * 2, depth: lv.r * 2,
      eaveY: lv.eave, ridgeY: lv.ridge, curve: 0.38, upturn: 0.16,
    })
    if (i < levels.length - 1) {
      const ring = mesh(new THREE.TorusGeometry(lv.r * 0.94, 0.06, 6, 64), P.gold)
      ring.rotation.x = Math.PI / 2
      ring.position.y = lv.eave + 0.04
      L.ornament.add(ring)
    }
  })
  const fin = createFinial(P.gold, P.gold, 1.05)
  fin.name = 'finial'
  fin.position.y = 9.15
  L.ornament.add(fin)
}

function singleDougong(P: Palette, x: number, y: number, z: number, scale: number, layers: number): THREE.Object3D {
  const d = createDougong({ wood: P.wood, paint: P.paint, gold: P.gold, scale, layers, arms: 1 })
  d.position.set(x, y, z)
  d.rotation.y = Math.atan2(x, z)
  return d
}

// ---------------------------------------------------------------- 楼阁式塔
function buildPagoda(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const sides = 8
  L.platform.add(createCircularPlatform(3.1, 2, 0.65, P.stone))
  const floors = 5
  for (let f = 0; f < floors; f++) {
    const r = 2.75 - f * 0.2
    const y0 = 0.65 + f * 2.05
    const h = 1.5
    // 暗层斜撑
    if (f > 0) {
      for (let i = 0; i < sides; i++) {
        const a1 = (i / sides) * Math.PI * 2
        const a2 = ((i + 1) / sides) * Math.PI * 2
        const p1 = new THREE.Vector3(Math.cos(a1) * r, y0 - 0.42, Math.sin(a1) * r)
        const p2 = new THREE.Vector3(Math.cos(a2) * r, y0 + 0.05, Math.sin(a2) * r)
        const dir = p2.clone().sub(p1)
        const bar = mesh(new THREE.CylinderGeometry(0.035, 0.035, dir.length(), 5), P.wood)
        bar.position.copy(p1).add(p2).multiplyScalar(0.5)
        bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
        L.beam.add(bar)
      }
    }
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2
      const x = Math.cos(ang) * r, z = Math.sin(ang) * r
      const col = mesh(new THREE.CylinderGeometry(0.115, 0.13, h, 8), P.wood)
      col.position.set(x, y0 + h / 2, z)
      L.column.add(col)
      L.column.add(createColumnHeadJoint(x, z, P, {
        y: y0 + h, radius: 0.12, axis: 'both', scale: 0.72, beamH: 0.2,
      }))
      L.bracket.add(singleDougong(P, x, y0 + h + 0.26, z, 0.6, 2))
      // 真假门窗交替：偶数层设直棂窗、奇数层设斜棂假窗（应县木塔做法）
      if (i % 2 === 0) {
        const winW = 0.62
        const win = mesh(new THREE.BoxGeometry(winW, h * 0.62, 0.06), new THREE.MeshStandardMaterial({ color: 0x33261e, roughness: 0.9 }))
        win.position.set(Math.cos(ang) * (r - 0.03), y0 + h * 0.52, Math.sin(ang) * (r - 0.03))
        win.rotation.y = -ang + Math.PI / 2
        L.wall.add(win)
        // 直棂条
        const mullion = new THREE.BoxGeometry(0.04, h * 0.5, 0.04)
        const bars = new THREE.InstancedMesh(mullion, P.wood, 5)
        const dummy = new THREE.Object3D()
        for (let m = -2; m <= 2; m++) {
          dummy.position.set(
            Math.cos(ang) * (r - 0.01) + Math.cos(ang + Math.PI / 2) * m * 0.11,
            y0 + h * 0.52,
            Math.sin(ang) * (r - 0.01) + Math.sin(ang + Math.PI / 2) * m * 0.11,
          )
          dummy.rotation.y = -ang + Math.PI / 2
          dummy.updateMatrix()
          bars.setMatrixAt(m + 2, dummy.matrix)
        }
        bars.instanceMatrix.needsUpdate = true
        L.wall.add(bars)
      } else if (f % 2 === 1) {
        // 斜棂假窗（封闭的装饰格）
        const fake = mesh(new THREE.BoxGeometry(0.5, h * 0.5, 0.05), P.wood)
        fake.position.set(Math.cos(ang) * (r - 0.02), y0 + h * 0.5, Math.sin(ang) * (r - 0.02))
        fake.rotation.y = -ang + Math.PI / 2
        L.wall.add(fake)
      }
    }
    const slab = mesh(new THREE.CylinderGeometry(r + 0.3, r + 0.3, 0.1, 8), P.wood)
    slab.position.y = y0 + h + 0.02
    L.beam.add(slab)
    // 平坐栏杆：每层外圈栏板
    if (f > 0) {
      const railRing = new THREE.TorusGeometry(r + 0.42, 0.05, 6, 48)
      const railTop = mesh(railRing, P.wood)
      railTop.rotation.x = Math.PI / 2
      railTop.position.y = y0 - 0.32
      L.beam.add(railTop)
      for (let i = 0; i < sides * 2; i++) {
        const ang = (i / (sides * 2)) * Math.PI * 2
        const post = mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), P.wood)
        post.position.set(Math.cos(ang) * (r + 0.42), y0 - 0.47, Math.sin(ang) * (r + 0.42))
        L.column.add(post)
      }
    }
    addRoof(L, P, {
      type: 'pyramidal', width: (r + 0.85) * 2, depth: (r + 0.85) * 2,
      eaveY: y0 + h + 0.12, ridgeY: y0 + h + 0.85,
      curve: 0.45, upturn: 0.26,
    }, 0.5, f === floors - 1 ? 3 : 0)
  }
  const spire = mesh(new THREE.CylinderGeometry(0.04, 0.15, 1.7, 8), P.gold)
  spire.name = 'spire'
  spire.position.y = 0.65 + 5 * 2.05 + 0.6
  L.ornament.add(spire)
  for (let i = 0; i < 5; i++) {
    const ring = mesh(new THREE.TorusGeometry(0.24 - i * 0.035, 0.035, 6, 16), P.gold)
    ring.rotation.x = Math.PI / 2
    ring.position.y = spire.position.y - 0.55 + i * 0.26
    L.ornament.add(ring)
  }
}

// ---------------------------------------------------------------- 楼阁（滕王阁）
function buildPavilion(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const floors = Math.min(3, a.stories ?? 3)
  for (let f = 0; f < floors; f++) {
    const w = 8.6 - f * 1.15
    const d = 6.4 - f * 0.8
    const y0 = f === 0 ? 0.95 : 0.95 + f * 2.75
    if (f === 0) L.platform.add(createPlatform({ width: w + 0.8, depth: d + 0.8, levels: 2, height: 0.95, stone: P.stone, summit: true }))
    const pts = addColumnGrid(L, P, w, d, 6, 4, y0, 2.35, 0.16)
    for (const z of [-d / 2, d / 2]) {
      const f2 = createBeamWithHead(w, 0.24, 0.22, P, 0.28)
      f2.position.set(0, y0 + 2.29, z)
      L.beam.add(f2)
    }
    const pOpts = { scale: 0.78, layers: 3, arms: 1 }
    const pY = y0 + 2.71
    const pAtX = (v: number) => pts.filter(([x]) => Math.abs(x - v) < 0.01)
    const pAtZ = (v: number) => pts.filter(([, z]) => Math.abs(z - v) < 0.01)
    L.bracket.add(createDougongRowAt(pAtZ(d / 2), pY, 0, P, pOpts))
    L.bracket.add(createDougongRowAt(pAtZ(-d / 2), pY, Math.PI, P, pOpts))
    L.bracket.add(createDougongRowAt(pAtX(-w / 2), pY, -Math.PI / 2, P, pOpts))
    L.bracket.add(createDougongRowAt(pAtX(w / 2), pY, Math.PI / 2, P, pOpts))
    // 盔顶（岳阳楼）：仅顶层用 helmet；其余形制照旧
    if (a.roof === 'kuiding' && f === floors - 1) {
      addRoof(L, P, {
        type: 'helmet', width: w + 1.6, depth: d + 1.6,
        eaveY: y0 + 3.0, ridgeY: y0 + 4.9, curve: 0.5, upturn: 0.4,
      }, 0.5, 0)
      // 盔顶宝顶
      const fin = createFinial(P.gold, P.gold, 0.85)
      fin.position.y = y0 + 5.35
      fin.name = 'finial'
      L.ornament.add(fin)
    } else {
      addRoof(L, P, {
        type: 'gableHip', width: w + 2.0 - f * 0.2, depth: d + 2.0 - f * 0.2,
        eaveY: y0 + 3.05, ridgeY: y0 + 4.55, curve: 0.5, upturn: 0.38, ridgeRatio: 0.52,
      }, 0.52, 5)
    }
    if (f < floors - 1) {
      L.beam.add(createBalconyDeck(w, d, y0 + 3.08, P))
    }
  }
}

// ---------------------------------------------------------------- 江南园林厅堂
function buildGarden(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const W = 6.4, D = 4.8, baseY = 0.35, colH = 2.75
  L.platform.add(createPlatform({ width: W + 0.5, depth: D + 0.6, levels: 1, height: baseY, stone: P.stone, railings: false, steps: true }))
  addColumnGrid(L, P, W, D, 4, 3, baseY, colH, 0.12, 0.72)
  for (const z of [-D / 2, D / 2]) {
    const f = createBeamWithHead(W, 0.18, 0.16, P, 0.22)
    f.position.set(0, baseY + colH - 0.08, z)
    L.beam.add(f)
  }
  addRoof(L, P, {
    type: 'gableHip', width: W + 1.5, depth: D + 1.5,
    eaveY: baseY + colH + 0.5, ridgeY: baseY + colH + 1.85,
    curve: 0.62, upturn: 0.42, ridgeRatio: 0.6,
  }, 0.6, 3)
  // 四面槅扇
  for (const z of [-D / 2, D / 2]) {
    for (let i = 0; i < 8; i++) {
      const x = -W / 2 + (i + 0.5) * W / 8
      const p = mesh(new THREE.BoxGeometry(W / 8 - 0.05, colH * 0.78, 0.05), P.wood)
      p.position.set(x, baseY + colH * 0.39, z)
      L.wall.add(p)
    }
  }
  const white = mesh(new THREE.BoxGeometry(0.12, colH * 0.8, D - 0.4), P.wall)
  white.position.set(-W / 2 + 0.06, baseY + colH * 0.4, 0)
  L.wall.add(white)
}

// ---------------------------------------------------------------- 客家土楼
function buildTulou(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const R = 3.5, H = 3.6
  const wall = mesh(new THREE.CylinderGeometry(R, R + 0.12, H, 48, 1, true), P.earth)
  wall.position.y = H / 2
  L.wall.add(wall)
  const base = mesh(new THREE.CylinderGeometry(R + 0.2, R + 0.3, 0.4, 48), P.stone)
  base.position.y = 0.2
  L.platform.add(base)

  // 木构环廊与挑檐
  for (let lev = 1; lev <= 3; lev++) {
    const y = lev * 0.9
    const ring = mesh(new THREE.TorusGeometry(R - 0.18, 0.055, 6, 48), P.wood)
    ring.rotation.x = Math.PI / 2
    ring.position.y = y
    L.beam.add(ring)
    const eave = mesh(new THREE.TorusGeometry(R + 0.28, 0.09, 6, 48), P.wood)
    eave.rotation.x = Math.PI / 2
    eave.position.y = y + 0.32
    L.beam.add(eave)
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2
      const post = mesh(new THREE.BoxGeometry(0.09, 0.72, 0.09), P.wood)
      post.position.set(Math.cos(ang) * (R - 0.22), y + 0.36, Math.sin(ang) * (R - 0.22))
      L.column.add(post)
    }
  }
  // 夯土夯筑分层线脚（环带）
  for (const y of [0.95, 1.85, 2.75, 3.45]) {
    const band = mesh(new THREE.TorusGeometry(R + 0.02, 0.018, 4, 48), P.stone, false)
    band.rotation.x = Math.PI / 2
    band.position.y = y
    L.wall.add(band)
  }
  // 小窗 + 木窗框
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2
    const win = mesh(new THREE.BoxGeometry(0.26, 0.3, 0.06), new THREE.MeshStandardMaterial({ color: 0x2c1d12 }))
    win.position.set(Math.cos(ang) * (R + 0.01), 2.55, Math.sin(ang) * (R + 0.01))
    win.rotation.y = -ang + Math.PI / 2
    L.wall.add(win)
    const frame = mesh(new THREE.BoxGeometry(0.32, 0.035, 0.07), P.wood, false)
    frame.position.set(Math.cos(ang) * (R + 0.03), 2.72, Math.sin(ang) * (R + 0.03))
    frame.rotation.y = -ang + Math.PI / 2
    L.wall.add(frame)
  }
  // 正门门楼：石门框 + 匾额 + 挑檐瓦顶
  const gate = new THREE.Group()
  const jamb = mesh(new THREE.BoxGeometry(1.05, 1.55, 0.22), P.stone)
  jamb.position.y = 0.775
  gate.add(jamb)
  const door = mesh(new THREE.BoxGeometry(0.78, 1.38, 0.24), new THREE.MeshStandardMaterial({ color: 0x3a2216, roughness: 0.9 }))
  door.position.set(0, 0.7, 0.02)
  gate.add(door)
  const plaque = mesh(new THREE.BoxGeometry(0.92, 0.26, 0.08), new THREE.MeshStandardMaterial({ color: 0x3b2718 }))
  plaque.position.set(0, 1.76, 0.08)
  gate.add(plaque)
  const hood = mesh(new THREE.BoxGeometry(1.5, 0.1, 0.55), P.tile)
  hood.position.set(0, 2.02, 0.2)
  hood.rotation.x = 0.24
  gate.add(hood)
  const lintel = mesh(new THREE.BoxGeometry(1.3, 0.12, 0.3), P.wood)
  lintel.position.set(0, 1.9, 0.1)
  gate.add(lintel)
  gate.position.set(0, 0, R + 0.05)
  L.wall.add(gate)
  // 环形坡屋面（外檐 -> 内院开口）
  const segA = 48, segR = 8
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  for (let j = 0; j <= segR; j++) {
    const t = j / segR
    const r = (R + 0.45) - t * (R - 1.35)
    const y = H + 0.15 + Math.pow(t, 1.25) * 0.85
    for (let i = 0; i <= segA; i++) {
      const ang = (i / segA) * Math.PI * 2
      pos.push(Math.cos(ang) * r, y, Math.sin(ang) * r)
      uv.push(i / segA * 8, t * 2)
    }
  }
  for (let j = 0; j < segR; j++) for (let i = 0; i < segA; i++) {
    const p = j * (segA + 1) + i, q = p + segA + 1
    idx.push(p, p + 1, q, p + 1, q + 1, q)
  }
  const rg = new THREE.BufferGeometry()
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  rg.setIndex(idx)
  rg.computeVertexNormals()
  L.roof.add(mesh(rg, P.tile))

  const inner = mesh(new THREE.CylinderGeometry(1.35, 1.35, 0.18, 32), P.stone)
  inner.position.y = 0.09
  L.platform.add(inner)
  // 内环祖堂：单层木构围合的小堂，居中面向大门
  const ancestral = new THREE.Group()
  const aR = 1.35, aH = 1.5
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 - Math.PI / 2 + (i === 0 ? 0 : 0)
    const x = Math.cos(ang) * aR, z = Math.sin(ang) * aR
    // 中门开敞，其余设柱
    if (Math.abs(x) < 0.28 && z < 0) continue
    const col = mesh(new THREE.CylinderGeometry(0.075, 0.085, aH, 8), P.wood)
    col.position.set(x, aH / 2 + 0.16, z)
    ancestral.add(col)
  }
  // 祖堂屋面：小攒尖
  const aRoof = mesh(new THREE.ConeGeometry(aR + 0.28, 0.85, 24), P.tile)
  aRoof.position.y = aH + 0.5
  ancestral.add(aRoof)
  const aFin = mesh(new THREE.SphereGeometry(0.09, 8, 6), P.gold)
  aFin.position.y = aH + 0.98
  ancestral.add(aFin)
  // 堂身围板
  const aWall = mesh(new THREE.CylinderGeometry(aR - 0.05, aR - 0.05, aH * 0.62, 24, 1, true, Math.PI * 0.18, Math.PI * 1.64), P.wood)
  aWall.position.y = aH * 0.31 + 0.16
  ancestral.add(aWall)
  L.platform.add(ancestral)
  const well = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12), P.stone)
  well.position.set(0, 0.18, 0)
  L.platform.add(well)
}

// ---------------------------------------------------------------- 徽派民居
function buildHuizhou(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const W = 8, D = 6, H = 5.2
  L.platform.add(createPlatform({ width: W + 0.4, depth: D + 0.4, levels: 1, height: 0.35, stone: P.stone, railings: false }))

  // 四面围合，中央天井
  const back = mesh(new THREE.BoxGeometry(W, H, 0.24), P.wall)
  back.position.set(0, H / 2 + 0.35, -D / 2)
  L.wall.add(back)
  for (const sx of [-1, 1]) {
    const side = mesh(new THREE.BoxGeometry(0.24, H, D), P.wall)
    side.position.set(sx * W / 2, H / 2 + 0.35, 0)
    L.wall.add(side)
    // 马头墙：阶梯收进 + 青瓦压顶 + 鹊尾翘角
    for (let k = 0; k < 4; k++) {
      const len = D * (1 - k * 0.16)
      const step = mesh(new THREE.BoxGeometry(0.3, 0.55 + k * 0.05, len), P.wall)
      step.position.set(sx * W / 2, H + 0.35 + k * 0.42, 0)
      L.wall.add(step)
      const cap = mesh(new THREE.BoxGeometry(0.46, 0.08, len + 0.12), P.tile)
      cap.name = 'matou-cap'
      cap.position.set(sx * W / 2, H + 0.64 + k * 0.42, 0)
      L.ornament.add(cap)
      // 鹊尾式翘角
      for (const sz of [-1, 1]) {
        const tail = mesh(new THREE.BoxGeometry(0.44, 0.1, 0.24), P.tile)
        tail.position.set(sx * W / 2, H + 0.72 + k * 0.42, sz * (len / 2 + 0.06))
        tail.rotation.x = -sz * 0.42
        L.ornament.add(tail)
      }
    }
  }
  // 前后两坡硬山顶
  addRoof(L, P, {
    type: 'gable', width: W + 0.9, depth: D + 0.9,
    eaveY: H + 0.32, ridgeY: H + 1.55, curve: 0.35, upturn: 0.1,
  }, 0.6, 0)

  // 木构门廊：柱、额枋、雀替、挂落
  for (let i = 0; i <= 5; i++) {
    const x = -W / 2 + (i / 5) * W
    const col = mesh(new THREE.BoxGeometry(0.16, 3.1, 0.16), P.wood)
    col.position.set(x, 1.9, D / 2 - 0.12)
    L.column.add(col)
    if (i < 5) {
      const h = createArchBracket(0.46, 0.14, 0.09, P.wood)
      h.position.set(x + 0.34, 3.3, D / 2 - 0.12)
      L.bracket.add(h)
    }
  }
  const lintel = createBeamWithHead(W, 0.22, 0.22, P, 0.22)
  lintel.position.set(0, 3.5, D / 2 - 0.12)
  L.beam.add(lintel)
  // 挂落：额枋下镂空垂花格
  const frieze = createLattice(W - 0.4, 0.26, P.wood)
  frieze.position.set(0, 3.28, D / 2 - 0.12)
  L.beam.add(frieze)

  // 砖雕门楼：石门框 + 门罩挑檐 + 匾额 + 砖雕线脚
  const gate = new THREE.Group()
  const gw = 1.65, gh = 2.35
  for (const sx of [-1, 1]) {
    const jamb = mesh(new THREE.BoxGeometry(0.16, gh, 0.18), P.stone)
    jamb.position.set(sx * gw / 2, 0.35 + gh / 2, 0)
    gate.add(jamb)
  }
  const header = mesh(new THREE.BoxGeometry(gw + 0.34, 0.18, 0.2), P.stone)
  header.position.set(0, 0.35 + gh + 0.09, 0)
  gate.add(header)
  const plaque = mesh(new THREE.BoxGeometry(gw * 0.82, 0.34, 0.08), new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: 0.85 }))
  plaque.position.set(0, 0.35 + gh + 0.42, 0.04)
  gate.add(plaque)
  const plaqueFrame = mesh(new THREE.BoxGeometry(gw * 0.9, 0.42, 0.05), P.gold, false)
  plaqueFrame.position.set(0, 0.35 + gh + 0.42, 0.01)
  gate.add(plaqueFrame)
  // 门罩：青瓦小檐 + 翘角
  const hood = mesh(new THREE.BoxGeometry(gw + 0.9, 0.1, 0.62), P.tile)
  hood.position.set(0, 0.35 + gh + 0.72, 0.24)
  hood.rotation.x = 0.22
  gate.add(hood)
  for (const sx of [-1, 1]) {
    const horn = mesh(new THREE.BoxGeometry(0.22, 0.09, 0.3), P.tile)
    horn.position.set(sx * (gw / 2 + 0.48), 0.35 + gh + 0.8, 0.45)
    horn.rotation.z = sx * 0.28
    gate.add(horn)
  }
  // 砖雕格栅
  const carving = createLattice(gw + 0.5, 0.22, P.stone)
  carving.position.set(0, 0.35 + gh + 0.58, 0.1)
  gate.add(carving)
  gate.position.set(0, 0, D / 2 + 0.02)
  L.wall.add(gate)

  // 白墙漏窗：圆窗 + 十字棂
  for (const sx of [-1, 1]) {
    const wx = sx * (W / 2 + 0.12)
    const group = new THREE.Group()
    const ring = mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 24), P.stone)
    group.add(ring)
    const hole = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.03, 24), new THREE.MeshStandardMaterial({ color: 0x2f2b25 }))
    hole.rotation.x = Math.PI / 2
    group.add(hole)
    for (let k = 0; k < 2; k++) {
      const bar = mesh(new THREE.BoxGeometry(0.04, 0.78, 0.04), P.stone)
      bar.rotation.z = k * Math.PI / 2
      group.add(bar)
    }
    group.position.set(wx, 2.85, -0.8)
    group.rotation.y = Math.PI / 2
    L.wall.add(group)
  }

  // 天井：石板铺地 + 浅水池 + 石沿
  const courtyard = mesh(new THREE.BoxGeometry(W - 0.5, 0.06, D - 0.5), P.stone)
  courtyard.position.y = 0.38
  L.platform.add(courtyard)
  const water = mesh(new THREE.PlaneGeometry(W - 2.2, D - 2.2), new THREE.MeshStandardMaterial({
    color: 0x35555b, roughness: 0.14, metalness: 0.25, transparent: true, opacity: 0.82,
  }), false)
  water.rotation.x = -Math.PI / 2
  water.position.y = 0.42
  L.platform.add(water)
  for (const sz of [-1, 1]) {
    const rim = mesh(new THREE.BoxGeometry(W - 1.9, 0.08, 0.12), P.stone)
    rim.position.set(0, 0.42, sz * (D - 2.2) / 2)
    L.platform.add(rim)
  }
}

// ---------------------------------------------------------------- 藏式宫堡
function buildFortress(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b1c16, roughness: 0.95 })
  const frameDark = new THREE.MeshStandardMaterial({ color: 0x3c221a, roughness: 0.9 })

  // 收分梯形宫墙（藏式"收分"：下宽上窄，墙面向内倾斜）
  const makeBlock = (w: number, d: number, h: number, bottom: number, y: number, mat: THREE.Material) => {
    const top = bottom * 0.87
    const geo = new THREE.CylinderGeometry(top / 1.414, bottom / 1.414, h, 4)
    geo.rotateY(Math.PI / 4)
    const m = mesh(geo, mat)
    m.scale.set(w / bottom, 1, d / bottom)
    m.position.y = y
    L.wall.add(m)
    return m
  }
  // 平顶女儿墙 + 角部宝瓶
  const parapet = (w: number, d: number, y: number, mat: THREE.Material) => {
    const h = 0.22, t = 0.14
    for (const sz of [-1, 1]) {
      const b = mesh(new THREE.BoxGeometry(w, h, t), mat)
      b.position.set(0, y + h / 2, sz * (d / 2 - t / 2))
      L.wall.add(b)
    }
    for (const sx of [-1, 1]) {
      const b = mesh(new THREE.BoxGeometry(t, h, d), mat)
      b.position.set(sx * (w / 2 - t / 2), y + h / 2, 0)
      L.wall.add(b)
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const urn = mesh(new THREE.SphereGeometry(0.085, 8, 6), P.gold)
      urn.position.set(sx * (w / 2 - t / 2), y + h + 0.07, sz * (d / 2 - t / 2))
      L.ornament.add(urn)
    }
  }

  // 藏式倒梯形窗：上宽下窄，黑框 + 多重窗楣 + 挑出窗台
  const tibetWindow = (x: number, y: number, z: number, w: number, h: number, rotY = 0) => {
    const g = new THREE.Group()
    const s = new THREE.Shape()
    s.moveTo(-w * 0.58, h / 2); s.lineTo(w * 0.58, h / 2)
    s.lineTo(w * 0.42, -h / 2); s.lineTo(-w * 0.42, -h / 2); s.closePath()
    const hole = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }), dark)
    hole.position.z = -0.03
    g.add(hole)
    // 黑色外框（略大一圈）
    const fs = new THREE.Shape()
    fs.moveTo(-w * 0.68, h * 0.62); fs.lineTo(w * 0.68, h * 0.62)
    fs.lineTo(w * 0.5, -h * 0.6); fs.lineTo(-w * 0.5, -h * 0.6); fs.closePath()
    const inner = new THREE.Path()
    inner.moveTo(-w * 0.58, h / 2); inner.lineTo(-w * 0.42, -h / 2)
    inner.lineTo(w * 0.42, -h / 2); inner.lineTo(w * 0.58, h / 2); inner.closePath()
    fs.holes.push(inner)
    const frame = mesh(new THREE.ExtrudeGeometry(fs, { depth: 0.045, bevelEnabled: false }), frameDark)
    frame.position.z = 0.01
    g.add(frame)
    // 三层叠涩窗楣（藏式特征）
    for (let k = 0; k < 3; k++) {
      const bar = mesh(new THREE.BoxGeometry(w * (1.55 + k * 0.12), 0.05, 0.1 + k * 0.02), k === 1 ? P.accent : P.gold)
      bar.position.set(0, h * 0.62 + 0.04 + k * 0.06, 0.03 + k * 0.015)
      g.add(bar)
    }
    const sill = mesh(new THREE.BoxGeometry(w * 1.1, 0.05, 0.14), P.gold)
    sill.position.set(0, -h * 0.6 - 0.025, 0.05)
    g.add(sill)
    g.position.set(x, y, z)
    g.rotation.y = rotY
    L.wall.add(g)
  }

  L.platform.add(createPlatform({ width: 9.6, depth: 7.6, levels: 2, height: 1.15, stone: P.stone, railings: false }))

  // 白宫（下层主体）+ 红宫（中层）+ 顶部白宫小殿
  makeBlock(8.6, 6.4, 4.5, 8.6, 3.4, P.wall)
  parapet(8.5, 6.3, 5.65, P.wall)
  makeBlock(6.4, 4.9, 3.5, 6.4, 7.4, P.accent)
  parapet(6.25, 4.75, 9.15, P.accent)
  makeBlock(3.6, 3.0, 1.5, 3.6, 9.9, P.wall)
  parapet(3.5, 2.9, 10.65, P.wall)

  // 金顶：歇山鎏金瓦殿（替代原来的金平板）
  const goldRoof = (w: number, d: number, eaveY: number, ridgeY: number, x = 0, z = 0) => {
    const { shell, gables } = buildRoofGeometry({
      type: 'gableHip', width: w, depth: d, eaveY, ridgeY,
      curve: 0.24, upturn: 0.3, ridgeRatio: 0.45,
    })
    const m = mesh(shell, P.gold)
    m.position.set(x, 0, z)
    L.roof.add(m)
    gables.forEach(g => {
      const gm = mesh(g, P.accent)
      gm.position.set(x, 0, z)
      L.wall.add(gm)
    })
    // 金顶用细鎏金正脊 + 两端宝珠，避免大鸱吻喧宾夺主
    const ridgeBar = mesh(new THREE.BoxGeometry(w * 0.48, 0.06, 0.08), P.gold)
    ridgeBar.position.set(x, ridgeY + 0.03, z)
    L.ornament.add(ridgeBar)
    for (const sx of [-1, 1]) {
      const orb = mesh(new THREE.SphereGeometry(0.07, 8, 6), P.gold)
      orb.position.set(x + sx * w * 0.24, ridgeY + 0.09, z)
      L.ornament.add(orb)
    }
  }
  goldRoof(4.05, 3.45, 10.65, 11.65)
  goldRoof(1.75, 1.75, 9.2, 9.75, -2.4, 0)
  goldRoof(1.75, 1.75, 9.2, 9.75, 2.4, 0)
  // 金顶宝顶
  const fin = createFinial(P.gold, P.gold, 0.65)
  fin.position.y = 11.65
  fin.name = 'finial'
  L.ornament.add(fin)

  // 白宫正面梯形窗（三排，随墙面收分内退）
  for (let lev = 0; lev < 3; lev++) {
    for (let i = 0; i < 6; i++) {
      const x = -3.05 + i * 1.22
      const y = 2.15 + lev * 1.18
      const z = 3.24 - lev * 0.22
      tibetWindow(x, y, z, 0.42, 0.54)
    }
  }
  // 红宫窗带
  for (let i = 0; i < 4; i++) {
    tibetWindow(-2.1 + i * 1.4, 7.9, 2.48, 0.5, 0.62)
  }
  // 侧墙窗
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      tibetWindow(sx * 4.24, 2.6 + i * 1.1, -1.6 + i * 1.5, 0.38, 0.5, sx * Math.PI / 2)
    }
  }

  // 之字形登山石阶 + 侧栏墙
  const stair = (x: number, y: number, z: number, w: number, len: number, rise: number, rotY = 0) => {
    const g = new THREE.Group()
    const steps = 8
    for (let i = 0; i < steps; i++) {
      const s = mesh(new THREE.BoxGeometry(w, 0.1, len / steps + 0.02), P.stone)
      s.position.set(0, (i + 0.5) * rise / steps, -len / 2 + (i + 0.5) * len / steps)
      g.add(s)
    }
    for (const sx of [-1, 1]) {
      const rail = mesh(new THREE.BoxGeometry(0.1, rise + 0.25, len), P.wall)
      rail.position.set(sx * (w / 2 + 0.05), rise / 2 + 0.05, 0)
      rail.rotation.x = -Math.atan(rise / len)
      g.add(rail)
    }
    g.position.set(x, y, z)
    g.rotation.y = rotY
    L.platform.add(g)
  }
  stair(-1.2, 0.06, 5.1, 1.15, 2.2, 0.55)
  stair(0.55, 0.61, 4.25, 1.15, 2.0, 0.55, Math.PI / 2)

  // 边角碉楼：收分 + 女儿墙 + 小窗
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const t = mesh(new THREE.CylinderGeometry(0.52, 0.68, 3.3, 4), P.wall)
    t.rotation.y = Math.PI / 4
    t.position.set(sx * 4.0, 2.75, sz * 3.0)
    L.wall.add(t)
    const cap = mesh(new THREE.BoxGeometry(1.02, 0.12, 1.02), P.accent)
    cap.position.set(sx * 4.0, 4.45, sz * 3.0)
    L.ornament.add(cap)
    tibetWindow(sx * 4.0, 3.2, sz * 3.0 + (sz > 0 ? 0.56 : -0.56), 0.22, 0.32, sz > 0 ? 0 : Math.PI)
  }
}

// ---------------------------------------------------------------- 侗族风雨桥
function buildBridge(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const len = 11, width = 2.4
  // 石墩：分水尖 + 砌石缝带
  for (let i = -1; i <= 1; i++) {
    const px = i * 3.6
    const pier = mesh(new THREE.BoxGeometry(1.25, 1.35, width + 0.7), P.stone)
    pier.position.set(px, 0.675, 0)
    L.platform.add(pier)
    for (const sz of [-1, 1]) {
      const cut = mesh(new THREE.CylinderGeometry(0, 0.82, 1.35, 3), P.stone)
      cut.rotation.x = sz > 0 ? Math.PI / 2 : -Math.PI / 2
      cut.rotation.y = Math.PI / 2
      cut.scale.set(0.9, 1, 0.62)
      cut.position.set(px, 0.675, sz * ((width + 0.7) / 2 + 0.34))
      L.platform.add(cut)
    }
    for (let k = 1; k <= 3; k++) {
      const band = mesh(new THREE.BoxGeometry(1.28, 0.025, width + 0.73), P.wood, false)
      band.position.set(px, k * 0.33, 0)
      L.platform.add(band)
    }
  }
  // 桥面 + 两侧木栏板
  const deck = mesh(new THREE.BoxGeometry(len, 0.24, width), P.wood)
  deck.position.y = 1.48
  L.arch.add(deck)
  for (const sz of [-1, 1]) {
    const sill = mesh(new THREE.BoxGeometry(len, 0.09, 0.1), P.wood)
    sill.position.set(0, 1.64, sz * (width / 2 - 0.06))
    L.beam.add(sill)
    const hand = mesh(new THREE.BoxGeometry(len, 0.08, 0.12), P.wood)
    hand.position.set(0, 2.05, sz * (width / 2 - 0.06))
    L.beam.add(hand)
    for (let i = 0; i <= 12; i++) {
      const p = mesh(new THREE.BoxGeometry(0.08, 0.42, 0.08), P.wood)
      p.position.set(-len / 2 + i * len / 12, 1.85, sz * (width / 2 - 0.06))
      L.column.add(p)
    }
  }
  // 廊屋柱网 + 额枋 + 雀替
  for (let i = 0; i <= 10; i++) {
    const x = -len / 2 + (i / 10) * len
    for (const z of [-width / 2 + 0.12, width / 2 - 0.12]) {
      const col = mesh(new THREE.BoxGeometry(0.14, 2.05, 0.14), P.wood)
      col.position.set(x, 2.62, z)
      L.column.add(col)
      if (i < 10) {
        const bracket = createArchBracket(0.42, 0.12, 0.08, P.paint)
        bracket.position.set(x + 0.32, 3.42, z)
        L.bracket.add(bracket)
      }
    }
  }
  for (const z of [-width / 2 + 0.12, width / 2 - 0.12]) {
    const f = createBeamWithHead(len, 0.18, 0.14, P, 0.2)
    f.position.set(0, 3.55, z)
    L.beam.add(f)
  }
  addRoof(L, P, {
    type: 'gable', width: len + 0.6, depth: width + 1.3,
    eaveY: 3.75, ridgeY: 4.55, curve: 0.35, upturn: 0.25,
  }, 0.6, 0)
  // 三座塔亭：柱、额枋、攒尖屋面成套平移到对应桥墩上方
  for (const x of [-3.6, 0, 3.6]) {
    const r = 0.95
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4
      const col = mesh(new THREE.BoxGeometry(0.12, 1.5, 0.12), P.wood)
      col.position.set(x + Math.cos(ang) * r, 4.65, Math.sin(ang) * r)
      L.column.add(col)
    }
    const ring = mesh(new THREE.BoxGeometry(r * 2.1, 0.12, r * 2.1), P.paint)
    ring.position.set(x, 5.32, 0)
    L.beam.add(ring)
    addRoof(L, P, {
      type: 'pyramidal', width: r * 2.8, depth: r * 2.8,
      eaveY: 5.35, ridgeY: 6.4, curve: 0.5, upturn: 0.3,
    }, 0.5, 0, true, [x, 0])
    const tip = mesh(new THREE.ConeGeometry(0.07, 0.35, 8), P.gold)
    tip.position.set(x, 6.58, 0)
    L.ornament.add(tip)
  }
}

// ---------------------------------------------------------------- 石拱桥（赵州桥）
function buildStoneBridge(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const R = 3.5
  const springY = 0.35
  // 主拱：逐块楔形拱石 + 拱背填料，填料上开敞肩小拱洞
  L.arch.add(createVoussoirArch({
    radius: R, thickness: 0.5, depth: 3.0, count: 21, springY, P,
    spandrelHoles: [
      { x: -1.55, y: 3.8, r: 0.42 }, { x: 1.55, y: 3.8, r: 0.42 },
      { x: -2.55, y: 3.25, r: 0.3 }, { x: 2.55, y: 3.25, r: 0.3 },
    ],
  }))
  // 敞肩小拱：同样逐块砌石，坐落在主拱背填料上
  for (const sx of [-1, 1]) {
    for (const off of [1.55, 2.55]) {
      const r = off === 1.55 ? 0.42 : 0.3
      const y = off === 1.55 ? 4.15 : 3.6
      L.arch.add(createVoussoirArch({
        radius: r, thickness: 0.12, depth: 3.04, count: 9,
        springY: y, centerX: sx * off, P, fill: false,
      }))
    }
  }
  // 桥面：分段抬升的平缓曲线，直接压在拱背填料上
  const segs = 18
  for (let i = 0; i < segs; i++) {
    const t = i / (segs - 1)
    const x = -R * 1.12 + t * R * 2.24
    const y = 4.97 + Math.cos((t - 0.5) * Math.PI) * 0.1
    const slab = mesh(new THREE.BoxGeometry(R * 2.24 / segs + 0.02, 0.2, 3.0), P.stone)
    slab.position.set(x, y, 0)
    slab.rotation.z = -Math.sin((t - 0.5) * Math.PI) * 0.08
    L.platform.add(slab)
  }
  // 望柱与透雕栏板：节点落在桥面上
  for (const z of [-1.42, 1.42]) {
    const balustrade = createStoneBalustrade(R * 2.1, P, { posts: 12 })
    balustrade.position.set(0, 5.07, z)
    L.column.add(balustrade)
  }
}

// ---------------------------------------------------------------- 密檐砖塔（嵩岳寺塔）
function buildDensePagoda(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const sides = 12
  const baseR = 2.1
  const layers = 15
  // 塔基：双层须弥座
  L.platform.add(createCircularPlatform(baseR + 0.55, 2, 0.5, P.stone))
  // 塔身抛物线轮廓：r = baseR * (1 - t)^1.6
  let y = 0.5
  const prof = (t: number) => baseR * Math.pow(1 - t, 1.55)
  for (let i = 0; i < layers; i++) {
    const t0 = i / layers
    const t1 = (i + 1) / layers
    const r0 = prof(t0)
    const r1 = prof(t1)
    const h = i === 0 ? 2.6 : 1.05
    // 塔身段：十二边形收分筒体
    const body = mesh(new THREE.CylinderGeometry(r1, r0, h, sides, 1, true), P.stone)
    body.position.y = y + h / 2
    L.wall.add(body)
    // 檐口：叠涩砖层层挑出
    const eaveR = r1 + (i === 0 ? 0.34 : 0.26 - i * 0.006)
    const eh = 0.34
    const seg = sides * 4
    const pos: number[] = [], uv: number[] = [], idx: number[] = []
    for (let k = 0; k <= 4; k++) {
      const v = k / 4
      const rr = r1 + (eaveR - r1) * Math.pow(v, 0.6)
      const yy = y + h + v * eh
      for (let s = 0; s <= seg; s++) {
        const ang = (s / seg) * Math.PI * 2
        pos.push(Math.cos(ang) * rr, yy, Math.sin(ang) * rr)
        uv.push(s / seg * 6, v)
      }
    }
    for (let k = 0; k < 4; k++) for (let s = 0; s < seg; s++) {
      const p1 = k * (seg + 1) + s, p2 = p1 + seg + 1
      idx.push(p1, p2, p1 + 1, p1 + 1, p2, p2 + 1)
    }
    const eaveGeo = new THREE.BufferGeometry()
    eaveGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    eaveGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    eaveGeo.setIndex(idx)
    eaveGeo.computeVertexNormals()
    const eave = mesh(eaveGeo, P.stone)
    eave.name = 'dense-eave'
    L.roof.add(eave)
    y += h + eh * 0.82
  }
  // 塔刹：相轮 + 宝盖 + 宝珠
  const spire = new THREE.Group()
  spire.name = 'spire'
  const mast = mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.6, 10), P.stone)
  mast.position.y = 0.8
  spire.add(mast)
  for (let i = 0; i < 8; i++) {
    const disc = mesh(new THREE.TorusGeometry(0.34 - i * 0.028, 0.05, 6, 20), P.stone)
    disc.rotation.x = Math.PI / 2
    disc.position.y = 1.3 + i * 0.14
    spire.add(disc)
  }
  const canopy = mesh(new THREE.ConeGeometry(0.42, 0.3, 12), P.gold)
  canopy.position.y = 2.5
  spire.add(canopy)
  const pearl = mesh(new THREE.SphereGeometry(0.15, 10, 8), P.gold)
  pearl.position.y = 2.78
  spire.add(pearl)
  spire.position.y = y
  L.ornament.add(spire)
  // 一层塔身：尖拱形假门 + 直棂窗
  for (let s = 0; s < sides; s++) {
    const ang = (s / sides) * Math.PI * 2
    if (s % 3 === 1) {
      const door = mesh(new THREE.BoxGeometry(0.34, 0.62, 0.06), new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.95 }))
      door.position.set(Math.cos(ang) * (baseR - 0.02), 1.6, Math.sin(ang) * (baseR - 0.02))
      door.rotation.y = -ang + Math.PI / 2
      L.wall.add(door)
      // 尖拱门楣
      const arch = mesh(new THREE.TorusGeometry(0.19, 0.045, 5, 12, Math.PI), P.stone)
      arch.position.set(Math.cos(ang) * baseR, 1.98, Math.sin(ang) * baseR)
      arch.rotation.y = -ang + Math.PI / 2
      L.wall.add(arch)
    } else if (s % 3 === 2) {
      const win = mesh(new THREE.BoxGeometry(0.26, 0.4, 0.05), new THREE.MeshStandardMaterial({ color: 0x443a30, roughness: 0.95 }))
      win.position.set(Math.cos(ang) * (baseR - 0.02), 1.72, Math.sin(ang) * (baseR - 0.02))
      win.rotation.y = -ang + Math.PI / 2
      L.wall.add(win)
    }
  }
}

// ---------------------------------------------------------------- 崖构（悬空寺）
function buildCliff(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  // 崖壁：暗色巨石体，中央凹入
  const rock = new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 1, flatShading: true })
  const cliffGeo = new THREE.BoxGeometry(14, 11, 2.2)
  // 顶点扰动出岩理
  const cpos = cliffGeo.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < cpos.count; i++) {
    const vx = cpos.getX(i), vy = cpos.getY(i)
    const n = Math.sin(vx * 3.1 + vy * 2.3) * 0.08 + Math.sin(vx * 7.7 - vy * 5.1) * 0.05
    cpos.setZ(i, cpos.getZ(i) + (vx > 0 ? n * 0.8 : 0))
    cpos.setY(i, vy + Math.sin(vx * 1.7) * 0.12)
  }
  cliffGeo.computeVertexNormals()
  const cliff = mesh(cliffGeo, rock)
  cliff.position.set(0, 5.5, -1.4)
  cliff.receiveShadow = true
  cliff.castShadow = false
  cliff.name = 'cliff-face'
  L.platform.add(cliff)
  // 岩檐：上凸挡落石的岩体
  const brow = mesh(new THREE.BoxGeometry(10, 1.6, 1.8), rock)
  brow.position.set(0, 9.6, -1.2)
  L.platform.add(brow)

  // 楼阁三层：逐层退进崖壁
  const levY = [0.8, 3.3, 5.8]
  const levZ = [0.6, 0.1, -0.4]
  const levW = [4.2, 3.6, 3.0]
  levY.forEach((y0, i) => {
    const w = levW[i]
    const z0 = levZ[i]
    // 悬崖横梁：插入岩体的承重梁
    for (let k = -2; k <= 2; k++) {
      const beam = mesh(new THREE.BoxGeometry(0.16, 0.16, 2.6), P.wood)
      beam.position.set(k * w / 4, y0 - 0.18, z0 - 0.6)
      L.beam.add(beam)
    }
    // 柱网与柱头
    for (const sx of [-1, 1]) {
      for (const dz of [-w * 0.36, w * 0.36]) {
        const col = createColumn(0.11, 2.1, P.wood)
        col.position.set(sx * w * 0.4, y0, z0 + dz)
        L.column.add(col)
      }
    }
    // 额枋
    const f = createBeamWithHead(w, 0.2, 0.18, P, 0.22)
    f.position.set(0, y0 + 2.0, z0 + w * 0.36)
    L.beam.add(f)
    // 立柱：栈道支撑（细、可晃的辅撑）
    for (let k = -2; k <= 2; k++) {
      if (i === 0) {
        const prop = mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.5, 6), P.wood)
        prop.position.set(k * w / 4, y0 - 0.75, z0 + w * 0.42)
        L.column.add(prop)
      }
    }
    // 槅扇墙
    const panel = mesh(new THREE.BoxGeometry(w, 1.4, 0.08), P.wood)
    panel.position.set(0, y0 + 0.7, z0 - w * 0.32)
    L.wall.add(panel)
    const lattice = createLattice(w * 0.9, 0.9, P.gold)
    lattice.position.set(0, y0 + 0.9, z0 - w * 0.28)
    L.wall.add(lattice)
    // 栈道：悬挑木道与栏杆
    const walk = mesh(new THREE.BoxGeometry(w + 1.2, 0.08, 0.8), P.wood)
    walk.position.set(0, y0 - 0.06, z0 + w * 0.42)
    L.platform.add(walk)
    for (let k = -3; k <= 3; k++) {
      const post = mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), P.wood)
      post.position.set(k * (w + 1.2) / 6, y0 + 0.2, z0 + w * 0.42 + 0.34)
      L.column.add(post)
    }
    const rail = mesh(new THREE.BoxGeometry(w + 1.2, 0.06, 0.06), P.wood)
    rail.position.set(0, y0 + 0.46, z0 + w * 0.42 + 0.34)
    L.beam.add(rail)
    // 每层歇山小顶
    addRoof(L, P, {
      type: 'gable', width: w + 0.7, depth: 1.9,
      eaveY: y0 + 2.15, ridgeY: y0 + 2.75, curve: 0.4, upturn: 0.22,
    }, 0.55, 0, true, [0, z0])
    // 三教殿：最高层加匾额
    if (i === 2) {
      const plaque = mesh(new THREE.BoxGeometry(0.9, 0.3, 0.06), new THREE.MeshStandardMaterial({ color: 0x2d2418 }))
      plaque.position.set(0, y0 + 1.5, z0 - w * 0.3 + 0.06)
      L.wall.add(plaque)
    }
  })
  // 直登栈梯连接层间
  for (let i = 0; i < 2; i++) {
    const y0 = levY[i]
    const z0 = levZ[i] + levW[i] * 0.42
    const ladder = mesh(new THREE.BoxGeometry(0.6, 0.06, 2.5), P.wood)
    ladder.rotation.x = -Math.atan2(levY[i + 1] - y0, 0.9)
    ladder.position.set(0, (y0 + levY[i + 1]) / 2 + 0.3, z0 - 1.25)
    L.platform.add(ladder)
  }
}

// ---------------------------------------------------------------- 碉楼（开平）
function buildDiaolou(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const W = 3.4, D = 3.2
  const floors = 6
  const fh = 1.9
  const y0 = 0.4
  const concrete = new THREE.MeshStandardMaterial({ map: stoneTexture('#b8aa93', 'diaolou-wall'), roughness: 0.88 })
  L.platform.add(createPlatform({ width: W + 0.6, depth: D + 0.6, levels: 1, height: y0, stone: P.stone, railings: false }))
  // 楼身：混凝土逐层
  for (let f = 0; f < floors; f++) {
    const y = y0 + f * fh
    const body = mesh(new THREE.BoxGeometry(W - f * 0.06, fh, D - f * 0.06), concrete)
    body.position.y = y + fh / 2
    L.wall.add(body)
    // 窗：铁框窄窗 + 窗楣
    for (const sx of [-1, 1]) {
      for (let i = -1; i <= 1; i++) {
        if (f === 0 && i === 0 && sx === 1) continue
        const win = mesh(new THREE.BoxGeometry(0.34, 0.62, 0.06), new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.3, roughness: 0.6 }))
        win.position.set(sx * (W - f * 0.06) / 2, y + fh / 2, i * 1.0)
        win.rotation.y = Math.PI / 2
        L.wall.add(win)
        const lintel = mesh(new THREE.BoxGeometry(0.06, 0.08, 0.46), concrete)
        lintel.position.set(sx * (W - f * 0.06) / 2, y + fh / 2 + 0.38, i * 1.0)
        L.wall.add(lintel)
      }
    }
    for (const sz of [-1, 1]) for (let i = -1; i <= 1; i++) {
      const win = mesh(new THREE.BoxGeometry(0.34, 0.62, 0.06), new THREE.MeshStandardMaterial({ color: 0x2a2c30, metalness: 0.3, roughness: 0.6 }))
      win.position.set(i * 1.05, y + fh / 2, sz * (D - f * 0.06) / 2)
      L.wall.add(win)
    }
  }
  // 顶层柱廊
  const topY = y0 + floors * fh
  const col = new THREE.MeshStandardMaterial({ map: stoneTexture('#cbbd9e', 'diaolou-col'), roughness: 0.85 })
  for (let i = -2; i <= 2; i++) {
    for (const sz of [-1, 1]) {
      const c = mesh(new THREE.BoxGeometry(0.22, 1.4, 0.22), col)
      c.position.set(i * (W - 0.3) / 4, topY + 0.7, sz * (D - 0.3) / 2)
      L.column.add(c)
    }
  }
  const archBar = mesh(new THREE.BoxGeometry(W + 0.1, 0.3, D + 0.1), concrete)
  archBar.position.y = topY + 1.5
  L.beam.add(archBar)
  // 燕子窝角堡
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const turret = mesh(new THREE.BoxGeometry(0.95, 0.85, 0.95), concrete)
    turret.position.set(sx * (W / 2 - 0.3), topY + 2.05, sz * (D / 2 - 0.25))
    L.wall.add(turret)
    for (let k = 0; k < 3; k++) {
      const port = mesh(new THREE.BoxGeometry(0.09, 0.12, 0.09), new THREE.MeshStandardMaterial({ color: 0x1a1c20 }))
      const portZ = sz * (D / 2 - 0.25 + 0.48)
      port.position.set(sx * (W / 2 - 0.3), topY + 2.15, portZ * (Math.cos(k * 0.5) || 1))
      if (k === 1) port.position.set(sx * (W / 2 - 0.3) + 0.42, topY + 2.15, sz * (D / 2 - 0.25))
      L.wall.add(port)
    }
  }
  // 拜占庭穹顶
  const domeY = topY + 1.65
  const domeR = 1.15
  const dome = mesh(new THREE.SphereGeometry(domeR, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), P.gold)
  dome.position.y = domeY
  L.roof.add(dome)
  const drum = mesh(new THREE.CylinderGeometry(domeR + 0.04, domeR + 0.1, 0.35, 20), concrete)
  drum.position.y = domeY - 0.18
  L.roof.add(drum)
  // 穹顶鎏金宝顶
  const finial = mesh(new THREE.ConeGeometry(0.12, 0.4, 10), P.gold)
  finial.position.y = domeY + domeR + 0.16
  L.ornament.add(finial)
}

// ---------------------------------------------------------------- 十字脊角楼（故宫角楼）
function buildCornerTower(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const W = 3.0, D = 3.0
  // 曲尺形城台：十字折角须弥座
  const arm = 1.15
  const platform = new THREE.Group()
  const pts: [number, number, number, number][] = [
    [-W / 2 - 0.7, -D / 2 - 0.7, -W + 0.4, D / 2 + 0.7],  // 左下块
    [W / 2 + 0.7, D / 2 + 0.7, -W / 2 - 0.7, -D + 0.4],   // 右上块
  ]
  pts.forEach(([x0, z0, x1, z1]) => {
    const b = mesh(new THREE.BoxGeometry(Math.abs(x0 - x1), 0.85, Math.abs(z0 - z1)), P.stone)
    b.position.set((x0 + x1) / 2, 0.425, (z0 + z1) / 2)
    platform.add(b)
  })
  L.platform.add(platform)
  // 箭窗：城台四面
  for (let i = 0; i < 3; i++) {
    const win = mesh(new THREE.BoxGeometry(0.24, 0.34, 0.05), new THREE.MeshStandardMaterial({ color: 0x33261e }))
    win.position.set(-W + 1.4 + i * 0.7, 0.5, -D / 2 - 0.72)
    L.wall.add(win)
  }

  // 楼身：两层木构
  const y1 = 0.85
  const y2 = y1 + 2.3
  ;[y1, y2].forEach((y0, fi) => {
    // 柱网
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const col = createColumn(0.12, fi === 0 ? 1.6 : 1.4, P.wood)
      col.position.set(sx * W * 0.36, y0, sz * D * 0.36)
      L.column.add(col)
    }
    // 槅扇围合
    const wallH = fi === 0 ? 1.6 : 1.4
    for (const sz of [-1, 1]) {
      const panel = mesh(new THREE.BoxGeometry(W * 0.86, wallH * 0.8, 0.07), P.wood)
      panel.position.set(0, y0 + wallH * 0.4, sz * D * 0.36)
      L.wall.add(panel)
    }
    for (const sx of [-1, 1]) {
      const panel = mesh(new THREE.BoxGeometry(0.07, wallH * 0.8, D * 0.86), P.wood)
      panel.position.set(sx * W * 0.36, y0 + wallH * 0.4, 0)
      L.wall.add(panel)
    }
    // 斗拱
    const d = createDougong({ wood: P.wood, paint: P.paint, gold: P.gold, scale: 0.5, layers: 2, arms: 1 })
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const dg = d.clone()
      dg.position.set(sx * W * 0.36, y0 + wallH, sz * D * 0.36)
      L.bracket.add(dg)
    }
  })
  // 下檐：腰檐环绕
  addRoof(L, P, {
    type: 'hip', width: W + 1.3, depth: D + 1.3,
    eaveY: y1 + 1.7, ridgeY: y2 + 0.0, curve: 0.45, upturn: 0.3,
  }, 0.42, 0)
  // 上檐 + 十字脊：两个互相垂直的歇山嵌套
  addRoof(L, P, {
    type: 'gableHip', width: W + 0.4, depth: D + 0.4,
    eaveY: y2 + 1.45, ridgeY: y2 + 2.35, curve: 0.5, upturn: 0.34, ridgeRatio: 1.0,
  }, 1.0, 0)
  addRoof(L, P, {
    type: 'gableHip', width: D + 0.4, depth: W + 0.4,
    eaveY: y2 + 1.45, ridgeY: y2 + 2.35, curve: 0.5, upturn: 0.34, ridgeRatio: 1.0,
  }, 1.0, 0)
  // 宝顶
  const fin = createFinial(P.gold, P.gold, 0.7)
  fin.position.y = y2 + 2.85
  fin.name = 'finial'
  L.ornament.add(fin)
}

// ---------------------------------------------------------------- 晋商堡院（乔家大院）
function buildSiheyuan(a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette): void {
  const cW = 11.4, cD = 10.2
  const wallH = 4.2
  // 堡墙：北、东、西三面围合
  const mkWall = (w: number, d: number, x: number, z: number) => {
    const m = mesh(new THREE.BoxGeometry(w, wallH, d), P.wall)
    m.position.set(x, wallH / 2, z)
    L.wall.add(m)
  }
  mkWall(cW, 0.5, 0, -cD / 2)
  mkWall(0.5, cD, -cW / 2, 0)
  mkWall(0.5, cD, cW / 2, 0)
  // 南面前墙：中间留 2.2m 门洞
  for (const sx of [-1, 1]) {
    const seg = (cW - 2.2) / 2
    mkWall(seg, 0.5, sx * (2.2 / 2 + seg / 2), cD / 2)
  }
  // 门楼：门扇 + 石过梁 + 匾额 + 瓦檐
  const gate = new THREE.Group()
  const gW = 2.2, gH = 2.9
  const door = mesh(new THREE.BoxGeometry(gW * 0.8, gH, 0.22), new THREE.MeshStandardMaterial({ color: 0x3a2216, roughness: 0.9 }))
  door.position.set(0, gH / 2, 0)
  gate.add(door)
  const header = mesh(new THREE.BoxGeometry(gW + 0.3, 0.2, 0.4), P.stone)
  header.position.set(0, gH + 0.1, 0)
  gate.add(header)
  const plaque = mesh(new THREE.BoxGeometry(gW * 0.66, 0.34, 0.08), new THREE.MeshStandardMaterial({ color: 0x26180f }))
  plaque.position.set(0, gH + 0.5, 0.03)
  gate.add(plaque)
  const plaqueFrame = mesh(new THREE.BoxGeometry(gW * 0.76, 0.44, 0.04), P.gold, false)
  plaqueFrame.position.set(0, gH + 0.5, 0)
  gate.add(plaqueFrame)
  const hood = mesh(new THREE.BoxGeometry(gW + 1.0, 0.1, 0.8), P.tile)
  hood.position.set(0, gH + 0.95, 0.22)
  hood.rotation.x = 0.2
  gate.add(hood)
  gate.position.set(0, 0, cD / 2)
  L.wall.add(gate)

  // 六院：三进 × 两列（双「喜」布局示意）
  const rowZ = [-cD / 2 + 2.0, 0.1, cD / 2 - 2.4]
  const colX = [-cW / 4 - 0.1, cW / 4 + 0.1]
  const houseW = cW / 2 - 1.3
  const houseD = 2.8
  rowZ.forEach((cz, ri) => {
    colX.forEach(cx => {
      const houseH = 3.1
      // 正房：砖墙身
      const body = mesh(new THREE.BoxGeometry(houseW, houseH, houseD * 0.62), P.wall)
      body.position.set(cx, houseH / 2, cz - houseD * 0.2)
      L.wall.add(body)
      // 单坡顶（四水归堂）：北高南低
      const hTop = houseH + 0.55
      const slopeGeo = new THREE.BufferGeometry()
      const pos: number[] = [], uv: number[] = [], idx: number[] = []
      const quad = (
        ax: number, ay: number, az: number,
        bx: number, by: number, bz: number,
        cx2: number, cy2: number, cz2: number,
        dx: number, dy: number, dz: number,
      ) => {
        const s = pos.length / 3
        pos.push(ax, ay, az, bx, by, bz, cx2, cy2, cz2, dx, dy, dz)
        uv.push(0, 0, 4, 0, 4, 2, 0, 2)
        idx.push(s, s + 1, s + 2, s, s + 2, s + 3)
      }
      const xL = cx - houseW / 2, xR = cx + houseW / 2
      const zN = cz - houseD * 0.51, zF = cz + houseD * 0.11
      // 主坡：北墙顶(hTop) → 南檐口(houseH-0.1)
      quad(xL, hTop, zN, xR, hTop, zN, xR, houseH - 0.1, zF, xL, houseH - 0.1, zF)
      // 北立面封檐
      quad(xL, houseH, zN, xR, houseH, zN, xR, hTop, zN, xL, hTop, zN)
      // 东西两侧封
      quad(xL, houseH, zN, xL, hTop, zN, xL, hTop, zF, xL, houseH, zF)
      quad(xR, houseH, zN, xR, hTop, zN, xR, hTop, zF, xR, houseH, zF)
      slopeGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      slopeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
      slopeGeo.setIndex(idx)
      slopeGeo.computeVertexNormals()
      L.roof.add(mesh(slopeGeo, P.tile))
      // 前檐木柱廊
      for (let i = 0; i <= 4; i++) {
        const col = mesh(new THREE.BoxGeometry(0.12, 2.3, 0.12), P.wood)
        col.position.set(xL + (i / 4) * houseW, 1.15, cz + houseD * 0.02)
        L.column.add(col)
      }
      const lintel = mesh(new THREE.BoxGeometry(houseW, 0.16, 0.16), P.wood)
      lintel.position.set(cx, 2.4, cz + houseD * 0.02)
      L.beam.add(lintel)
      // 槅扇门窗
      const doorway = mesh(new THREE.BoxGeometry(houseW * 0.84, 1.6, 0.07), P.wood)
      doorway.position.set(cx, 2.0, cz - houseD * 0.2 + houseD * 0.31)
      L.wall.add(doorway)
      const lat = createLattice(houseW * 0.74, 1.1, P.gold)
      lat.position.set(cx, 2.05, cz - houseD * 0.2 + houseD * 0.31 + 0.05)
      L.wall.add(lat)
      // 北墙小高窗
      if (ri === 0) {
        for (let i = 0; i < 3; i++) {
          const win = mesh(new THREE.BoxGeometry(0.4, 0.5, 0.06), new THREE.MeshStandardMaterial({ color: 0x2c1d12 }))
          win.position.set(cx + (i - 1) * 0.9, 2.2, cz - houseD * 0.51)
          L.wall.add(win)
        }
      }
    })
  })
  // 内院十字甬道
  const path = mesh(new THREE.BoxGeometry(1.2, 0.06, cD - 5.4), P.stone, false)
  path.position.set(0, 0.03, -0.5)
  L.platform.add(path)
}

// ---------------------------------------------------------------- 入口
const BUILDERS: Record<string, (a: Architecture, L: Record<LayerId, THREE.Group>, P: Palette) => void> = {
  hall: buildHall,
  circular: buildCircular,
  pagoda: buildPagoda,
  pavilion: buildPavilion,
  garden: buildGarden,
  tulou: buildTulou,
  huizhou: buildHuizhou,
  fortress: buildFortress,
  bridge: buildBridge,
  stonebridge: buildStoneBridge,
  densePagoda: buildDensePagoda,
  cliff: buildCliff,
  diaolou: buildDiaolou,
  cornerTower: buildCornerTower,
  siheyuan: buildSiheyuan,
}

export function buildArchitecture(a: Architecture): BuiltArchitecture {
  const root = new THREE.Group()
  root.name = a.name
  const layers = makeLayers()
  const P = buildPalette(a.palette)
  const builder = BUILDERS[a.archetype] ?? buildHall
  builder(a, layers, P)

  Object.values(layers).forEach(l => root.add(l))
  root.updateMatrixWorld(true)
  const plan = buildExplodePlan(root, layers, a.archetype)

  // 环境配景：独立于结构层，不参与拆解
  const scenery = new THREE.Group()
  scenery.name = 'scenery'
  const box = new THREE.Box3()
  plan.units.forEach(u => box.expandByObject(u.group))
  const size = box.getSize(new THREE.Vector3())
  const maxX = size.x / 2, maxZ = size.z / 2

  const isCourtyard = ['hall', 'garden', 'huizhou', 'pavilion'].includes(a.archetype)
  if (isCourtyard) {
    for (const sx of [-1, 1]) {
      const lion = createStoneLion(P.stone, 0.92)
      lion.position.set(sx * maxX * 0.42, 0, maxZ + 1.15)
      lion.rotation.y = sx > 0 ? -0.3 : 0.3
      scenery.add(lion)
    }
  }

  const spots: [number, number][] = a.archetype === 'bridge'
    ? [[-maxX - 1.6, -maxZ - 1.2], [maxX + 1.6, -maxZ - 1.2], [-maxX - 2.3, maxZ + 1.3], [maxX + 2.3, maxZ + 1.3]]
    : [
      [-maxX - 1.5, -maxZ - 0.7], [maxX + 1.5, -maxZ - 0.7],
      [-maxX - 2.1, maxZ + 0.1], [maxX + 2.1, maxZ + 0.1],
      [-maxX - 0.9, maxZ + 2.0],
    ]
  spots.forEach(([x, z], i) => {
    const tree = createPineTree(0.85 + (i % 3) * 0.12, i + a.id.length)
    tree.position.set(x, 0, z)
    scenery.add(tree)
  })
  root.add(scenery)

  return { root, layers, scenery, plan }
}

export const LAYER_LABELS: Record<LayerId, string> = {
  platform: '台基',
  column: '柱网',
  beam: '梁架',
  bracket: '斗拱',
  roof: '屋面',
  ornament: '脊饰',
  wall: '墙体',
  arch: '拱券',
}
