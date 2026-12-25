import * as THREE from 'three'
import type { ExplodeUnit } from './explode'

interface SplashSpot {
  pos: THREE.Vector3
  normal: THREE.Vector3
  phase: number
  speed: number
}

interface SampleTri {
  a: THREE.Vector3
  b: THREE.Vector3
  c: THREE.Vector3
  normal: THREE.Vector3
  area: number
}

const FWD = new THREE.Vector3(0, 0, 1)
const SPLASH_COUNT = 150
const DROPS_PER_SPOT = 2

/**
 * 建筑表面的雨雪物理效果：
 * - 积雪：按拆解单元合并朝上三角形生成雪壳，挂到单元下随拆解移动（每单元仅 1 个 draw call）；
 * - 水花：在朝上表面按面积采样落点，雨滴砸下时激起扩散水圈与上跳水珠。
 */
export class SurfaceWeatherEffects {
  private snowMeshes: THREE.Mesh[] = []
  private snowMat: THREE.MeshStandardMaterial
  private splashRoot = new THREE.Group()
  private rings: THREE.InstancedMesh
  private drops: THREE.Points
  private spots: SplashSpot[] = []
  private dummy = new THREE.Object3D()
  private q = new THREE.Quaternion()
  private snowLevel = 0
  private splashLevel = 0

  constructor(root: THREE.Group, units: ExplodeUnit[]) {
    this.snowMat = new THREE.MeshStandardMaterial({
      color: 0xf2f6fb, roughness: 0.86, metalness: 0.02,
      side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: true,
    })

    root.updateMatrixWorld(true)
    const sampleTris: SampleTri[] = []
    // 复用的临时向量，避免逐三角形分配
    const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3()
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), cross = new THREE.Vector3()
    const m = new THREE.Matrix4(), unitInv = new THREE.Matrix4()

    for (const unit of units) {
      // 单元相对 root 只有纵向位移，按 unit 局部空间合并雪壳即可与单元同步
      unitInv.copy(unit.group.matrixWorld).invert()
      const out: number[] = []
      unit.group.traverse(obj => {
        if (!(obj instanceof THREE.Mesh) || !obj.geometry) return
        const g = obj.geometry
        const pos = g.getAttribute('position')
        if (!pos) return
        const index = g.index
        const triCount = Math.floor((index ? index.count : pos.count) / 3)
        m.multiplyMatrices(unitInv, obj.matrixWorld)
        for (let t = 0; t < triCount; t++) {
          const i0 = index ? index.getX(t * 3) : t * 3
          const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1
          const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2
          v0.fromBufferAttribute(pos, i0).applyMatrix4(m)
          v1.fromBufferAttribute(pos, i1).applyMatrix4(m)
          v2.fromBufferAttribute(pos, i2).applyMatrix4(m)
          e1.subVectors(v1, v0)
          e2.subVectors(v2, v0)
          cross.crossVectors(e1, e2)
          const len = cross.length()
          const area = len * 0.5
          if (area < 1e-5) continue
          const ny = Math.abs(cross.y) / len
          if (ny < 0.45) continue
          const lift = 0.018 + ny * 0.05
          out.push(
            v0.x, v0.y + lift, v0.z,
            v1.x, v1.y + lift, v1.z,
            v2.x, v2.y + lift, v2.z,
          )
          sampleTris.push({
            a: v0.clone(), b: v1.clone(), c: v2.clone(),
            normal: cross.clone().divideScalar(len),
            area,
          })
        }
      })
      if (!out.length) continue
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3))
      geo.computeVertexNormals()
      const snow = new THREE.Mesh(geo, this.snowMat)
      snow.renderOrder = 1
      snow.visible = false
      snow.name = 'surface-snow'
      unit.group.add(snow)
      this.snowMeshes.push(snow)
    }

    // 水花落点：按面积加权随机采样（unit 空间在 explode=0 时即 root 空间）
    const totalArea = sampleTris.reduce((s, x) => s + x.area, 0)
    if (totalArea > 0) {
      for (let i = 0; i < SPLASH_COUNT; i++) {
        let r = Math.random() * totalArea
        let pick = sampleTris[sampleTris.length - 1]
        for (const s of sampleTris) {
          r -= s.area
          if (r <= 0) { pick = s; break }
        }
        let u = Math.random(), v = Math.random()
        if (u + v > 1) { u = 1 - u; v = 1 - v }
        const normal = pick.normal.clone()
        if (normal.y < 0) normal.negate()
        const pos = pick.a.clone()
          .addScaledVector(e1.subVectors(pick.b, pick.a), u)
          .addScaledVector(e2.subVectors(pick.c, pick.a), v)
        this.spots.push({ pos, normal, phase: Math.random(), speed: 1.1 + Math.random() * 0.8 })
      }
    }

    // 扩散水圈
    const ringGeo = new THREE.RingGeometry(0.04, 0.095, 10)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xdcecf6, transparent: true, opacity: 0.55,
      side: THREE.DoubleSide, depthWrite: false,
    })
    this.rings = new THREE.InstancedMesh(ringGeo, ringMat, Math.max(1, this.spots.length))
    this.rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.rings.frustumCulled = false
    this.rings.count = this.spots.length
    this.rings.visible = false
    this.splashRoot.add(this.rings)

    // 弹跳水珠
    const nDrops = Math.max(1, this.spots.length * DROPS_PER_SPOT)
    const dropPos = new Float32Array(nDrops * 3)
    const dropGeo = new THREE.BufferGeometry()
    dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3))
    this.drops = new THREE.Points(dropGeo, new THREE.PointsMaterial({
      color: 0xeaf5ff, size: 0.085, transparent: true, opacity: 0.85,
      depthWrite: false, sizeAttenuation: true,
    }))
    this.drops.frustumCulled = false
    this.drops.visible = false
    this.splashRoot.add(this.drops)

    this.splashRoot.name = 'surface-splash'
    root.add(this.splashRoot)
  }

  update(dt: number, opts: { snow: boolean; rain: boolean; explode: number }): void {
    const targetSnow = opts.snow ? 1 : 0
    this.snowLevel += (targetSnow - this.snowLevel) * Math.min(1, dt * 1.6)
    this.snowMat.opacity = this.snowLevel * 0.95
    const showSnow = this.snowLevel > 0.01
    for (const m of this.snowMeshes) m.visible = showSnow

    const targetSplash = opts.rain && opts.explode < 0.05 ? 1 : 0
    this.splashLevel += (targetSplash - this.splashLevel) * Math.min(1, dt * 4)
    const showSplash = this.splashLevel > 0.05 && this.spots.length > 0
    this.rings.visible = showSplash
    this.drops.visible = showSplash
    if (!showSplash) return

    const ringMat = this.rings.material as THREE.MeshBasicMaterial
    const dropMat = this.drops.material as THREE.PointsMaterial
    ringMat.opacity = 0.55 * this.splashLevel
    dropMat.opacity = 0.85 * this.splashLevel
    const dropArr = (this.drops.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array

    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i]
      s.phase = (s.phase + dt * s.speed) % 1
      const life = s.phase
      const scale = life < 0.75 ? 0.35 + (life / 0.75) * 1.5 : (1 - (life - 0.75) / 0.25) * 0.2
      this.dummy.position.copy(s.pos).addScaledVector(s.normal, 0.025)
      this.q.setFromUnitVectors(FWD, s.normal)
      this.dummy.quaternion.copy(this.q)
      this.dummy.scale.setScalar(Math.max(0.001, scale))
      this.dummy.updateMatrix()
      this.rings.setMatrixAt(i, this.dummy.matrix)

      for (let d = 0; d < DROPS_PER_SPOT; d++) {
        const k = (i * DROPS_PER_SPOT + d) * 3
        if (life < 0.55) {
          const t = life / 0.55
          const spread = (d === 0 ? 1 : -1) * 0.09 * t
          const h = 4 * 0.22 * t * (1 - t)
          dropArr[k] = s.pos.x + spread
          dropArr[k + 1] = s.pos.y + h
          dropArr[k + 2] = s.pos.z + spread * 0.6
        } else {
          dropArr[k] = 0; dropArr[k + 1] = -999; dropArr[k + 2] = 0
        }
      }
    }
    this.rings.instanceMatrix.needsUpdate = true
    ;(this.drops.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
  }

  dispose(): void {
    for (const m of this.snowMeshes) {
      m.parent?.remove(m)
      m.geometry.dispose()
    }
    this.snowMeshes = []
    this.snowMat.dispose()
    this.splashRoot.parent?.remove(this.splashRoot)
    this.rings.geometry.dispose()
    ;(this.rings.material as THREE.Material).dispose()
    this.drops.geometry.dispose()
    ;(this.drops.material as THREE.Material).dispose()
  }
}
