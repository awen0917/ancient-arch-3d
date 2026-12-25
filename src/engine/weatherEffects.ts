import * as THREE from 'three'
import type { ExplodeUnit } from './explode'

interface SplashSpot {
  pos: THREE.Vector3
  normal: THREE.Vector3
  phase: number
  speed: number
}

const FWD = new THREE.Vector3(0, 0, 1)
const SPLASH_COUNT = 180
const DROPS_PER_SPOT = 2

/**
 * 建筑表面的雨雪物理效果：
 * - 积雪：扫描朝上的三角形，沿重力方向抬高并铺一层白雪，挂到原构件父节点随拆解移动；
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
  private snowLevel = 0
  private splashLevel = 0

  constructor(root: THREE.Group, units: ExplodeUnit[]) {
    this.snowMat = new THREE.MeshStandardMaterial({
      color: 0xf2f6fb, roughness: 0.86, metalness: 0.02,
      side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: true,
    })

    root.updateMatrixWorld(true)
    const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert()

    // 收集结构层（不含配景）中的全部 Mesh 及其朝上三角形
    const surfaces: { mesh: THREE.Mesh; tri: [THREE.Vector3, THREE.Vector3, THREE.Vector3]; normal: THREE.Vector3; area: number }[] = []
    for (const unit of units) {
      unit.group.traverse(obj => {
        if (!(obj instanceof THREE.Mesh) || !obj.geometry) return
        const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry
        const pos = g.getAttribute('position')
        if (!pos) { if (g !== obj.geometry) g.dispose(); return }
        for (let i = 0; i + 2 < pos.count; i += 3) {
          const a = new THREE.Vector3().fromBufferAttribute(pos, i)
          const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1)
          const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2)
          const ab = b.clone().sub(a), ac = c.clone().sub(a)
          const cross = ab.cross(ac)
          const area = cross.length() * 0.5
          if (area < 1e-5) continue
          const ny = Math.abs(cross.y) / (area * 2)
          if (ny < 0.45) continue
          surfaces.push({ mesh: obj, tri: [a, b, c], normal: cross.normalize(), area })
        }
        if (g !== obj.geometry) g.dispose()
      })
    }

    // 积雪：按源 Mesh 分组，复用其局部顶点与变换，挂到同一父节点
    const byMesh = new Map<THREE.Mesh, { tri: [THREE.Vector3, THREE.Vector3, THREE.Vector3]; normal: THREE.Vector3 }[]>()
    for (const s of surfaces) {
      const arr = byMesh.get(s.mesh) ?? []
      arr.push({ tri: s.tri, normal: s.normal })
      byMesh.set(s.mesh, arr)
    }
    for (const [mesh, tris] of byMesh) {
      const out: number[] = []
      for (const { tri, normal } of tris) {
        // 越平缓积雪越厚（沿重力方向抬升，避免薄壳绕序差异）
        const lift = 0.018 + Math.abs(normal.y) * 0.05
        for (const p of tri) out.push(p.x, p.y + lift, p.z)
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3))
      geo.computeVertexNormals()
      const snow = new THREE.Mesh(geo, this.snowMat)
      snow.position.copy(mesh.position)
      snow.quaternion.copy(mesh.quaternion)
      snow.scale.copy(mesh.scale)
      snow.renderOrder = 1
      snow.visible = false
      snow.name = 'surface-snow'
      ;(mesh.parent ?? root).add(snow)
      this.snowMeshes.push(snow)
    }

    // 水花落点：按面积加权随机采样，转到 root 局部空间
    const totalArea = surfaces.reduce((s, x) => s + x.area, 0)
    if (totalArea > 0) {
      const meshToRoot = new THREE.Matrix4()
      for (let i = 0; i < SPLASH_COUNT; i++) {
        let r = Math.random() * totalArea
        let pick = surfaces[surfaces.length - 1]
        for (const s of surfaces) {
          r -= s.area
          if (r <= 0) { pick = s; break }
        }
        // 三角形内均匀采样
        let u = Math.random(), v = Math.random()
        if (u + v > 1) { u = 1 - u; v = 1 - v }
        const [a, b, c] = pick.tri
        const local = a.clone().addScaledVector(b.clone().sub(a), u).addScaledVector(c.clone().sub(a), v)
        meshToRoot.multiplyMatrices(rootInv, pick.mesh.matrixWorld)
        const normal = pick.normal.clone().transformDirection(meshToRoot).normalize()
        if (normal.y < 0) normal.negate()
        this.spots.push({
          pos: local.applyMatrix4(meshToRoot),
          normal,
          phase: Math.random(),
          speed: 1.1 + Math.random() * 0.8,
        })
      }
    }

    // 扩散水圈
    const ringGeo = new THREE.RingGeometry(0.04, 0.095, 12)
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
    const q = new THREE.Quaternion()

    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i]
      s.phase = (s.phase + dt * s.speed) % 1
      const life = s.phase
      // 水圈：先扩后收，末期归零淡出
      const scale = life < 0.75 ? 0.35 + (life / 0.75) * 1.5 : (1 - (life - 0.75) / 0.25) * 0.2
      this.dummy.position.copy(s.pos).addScaledVector(s.normal, 0.025)
      q.setFromUnitVectors(FWD, s.normal)
      this.dummy.quaternion.copy(q)
      this.dummy.scale.setScalar(Math.max(0.001, scale))
      this.dummy.updateMatrix()
      this.rings.setMatrixAt(i, this.dummy.matrix)

      // 水珠：抛物线上跳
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
