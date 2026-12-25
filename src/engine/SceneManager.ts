import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { BuiltArchitecture, LayerId } from './ArchitectureFactory'
import { unitOffsetFor } from './explode'
import { groundTexture, contactShadowTexture } from './textures'

export type CameraPreset = 'hero' | 'front' | 'side' | 'top' | 'detail'
export type TimeOfDay = 'day' | 'dusk' | 'night'

interface CameraTarget {
  pos: THREE.Vector3
  look: THREE.Vector3
}

const PRESETS: Record<CameraPreset, CameraTarget> = {
  hero: { pos: new THREE.Vector3(13.5, 9.2, 15.5), look: new THREE.Vector3(0, 4.0, 0) },
  front: { pos: new THREE.Vector3(0, 5.2, 17.5), look: new THREE.Vector3(0, 4.1, 0) },
  side: { pos: new THREE.Vector3(17.5, 5.8, 0), look: new THREE.Vector3(0, 4.0, 0) },
  top: { pos: new THREE.Vector3(0.01, 21, 0.02), look: new THREE.Vector3(0, 2.5, 0) },
  detail: { pos: new THREE.Vector3(6.5, 6.4, 8.2), look: new THREE.Vector3(2.0, 5.2, 2.0) },
}

const LIGHTING: Record<TimeOfDay, {
  skyTop: number; skyBottom: number; sun: number; sunIntensity: number
  ambient: number; ambientIntensity: number; rim: number; fog: number; dust: number
}> = {
  day: { skyTop: 0x182736, skyBottom: 0x6f6a5c, sun: 0xfff1d8, sunIntensity: 3.1, ambient: 0xbfd4e8, ambientIntensity: 1.25, rim: 0x8fb4d8, fog: 0x2b2d2e, dust: 0.55 },
  dusk: { skyTop: 0x241c2b, skyBottom: 0xb06238, sun: 0xffb06a, sunIntensity: 2.7, ambient: 0x9c7690, ambientIntensity: 0.95, rim: 0xff9a5c, fog: 0x3a2a28, dust: 0.85 },
  night: { skyTop: 0x080c18, skyBottom: 0x1b2636, sun: 0x9fb8e8, sunIntensity: 0.85, ambient: 0x4c6288, ambientIntensity: 0.55, rim: 0xffc982, fog: 0x11151f, dust: 0.4 },
}

export class SceneManager {
  readonly scene = new THREE.Scene()
  readonly camera: THREE.PerspectiveCamera
  readonly renderer: THREE.WebGLRenderer
  readonly controls: OrbitControls

  private container: HTMLElement
  private clock = new THREE.Clock()
  private raf = 0
  private built: BuiltArchitecture | null = null
  private sun: THREE.DirectionalLight
  private ambient: THREE.HemisphereLight
  private rim: THREE.DirectionalLight
  private skyMat: THREE.ShaderMaterial
  private dust: THREE.Points
  private contactShadow: THREE.Mesh
  private targetPos = PRESETS.hero.pos.clone()
  private targetLook = PRESETS.hero.look.clone()
  private transition = false
  private explodeTarget = 0
  private explodeCurrent = 0
  private autoRotate = true
  private timeOfDay: TimeOfDay = 'dusk'
  private guideLines: THREE.LineSegments
  private baseDist = 20
  private baseLookY = 4

  constructor(container: HTMLElement) {
    this.container = container
    const w = container.clientWidth || 800
    const h = container.clientHeight || 600

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setSize(w, h)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.15
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.appendChild(this.renderer.domElement)

    // 环境光照探针：让琉璃、金饰、石材有真实反射层次
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    this.scene.environmentIntensity = 0.42
    pmrem.dispose()

    this.scene.fog = new THREE.FogExp2(0x2b2d2e, 0.012)

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 300)
    this.camera.position.copy(PRESETS.hero.pos)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.07
    this.controls.minDistance = 6
    this.controls.maxDistance = 38
    this.controls.maxPolarAngle = Math.PI * 0.495
    this.controls.target.copy(PRESETS.hero.look)
    this.controls.autoRotateSpeed = 0.55
    this.controls.autoRotate = true
    this.controls.addEventListener('start', () => { this.autoRotate = false; this.transition = false })

    // 天空渐变球
    const skyGeo = new THREE.SphereGeometry(140, 32, 16)
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x241c2b) },
        bottomColor: { value: new THREE.Color(0xb06238) },
        exponent: { value: 0.85 },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPosition = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition).y;
          float f = pow(max(h * 0.5 + 0.5, 0.0), exponent);
          gl_FragColor = vec4(mix(bottomColor, topColor, f), 1.0);
        }`,
    })
    this.scene.add(new THREE.Mesh(skyGeo, this.skyMat))

    // 灯光
    this.ambient = new THREE.HemisphereLight(0x9c7690, 0x2a2622, 0.95)
    this.scene.add(this.ambient)

    this.sun = new THREE.DirectionalLight(0xffb06a, 2.7)
    this.sun.position.set(12, 17, 9)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.camera.near = 1
    this.sun.shadow.camera.far = 60
    this.sun.shadow.camera.left = -15
    this.sun.shadow.camera.right = 15
    this.sun.shadow.camera.top = 18
    this.sun.shadow.camera.bottom = -8
    this.sun.shadow.bias = -0.0007
    this.sun.shadow.normalBias = 0.025
    this.scene.add(this.sun)

    this.rim = new THREE.DirectionalLight(0xff9a5c, 0.9)
    this.rim.position.set(-11, 8, -12)
    this.scene.add(this.rim)

    // 地台
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(26, 72),
      new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 1, metalness: 0, color: 0x9a9488 }),
    )
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.03
    ground.receiveShadow = true
    this.scene.add(ground)

    for (const r of [7.6, 9.4, 12.5]) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r, r + 0.018, 96),
        new THREE.MeshBasicMaterial({ color: 0xc9a86a, transparent: true, opacity: 0.16, side: THREE.DoubleSide }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.005
      this.scene.add(ring)
    }

    // 建筑脚下的接触阴影
    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: contactShadowTexture(), transparent: true, depthWrite: false, opacity: 0.82,
      }),
    )
    this.contactShadow.rotation.x = -Math.PI / 2
    this.contactShadow.position.y = 0.008
    this.scene.add(this.contactShadow)

    // 浮尘
    const dp: number[] = []
    for (let i = 0; i < 420; i++) {
      dp.push((Math.random() - 0.5) * 34, Math.random() * 14, (Math.random() - 0.5) * 34)
    }
    const dg = new THREE.BufferGeometry()
    dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3))
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({
      color: 0xffd9a0, size: 0.055, transparent: true, opacity: 0.55, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }))
    this.scene.add(this.dust)

    // 拆解引导线：串联各营造单元的序号标高
    const guideGeo = new THREE.BufferGeometry()
    guideGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3))
    this.guideLines = new THREE.LineSegments(guideGeo, new THREE.LineDashedMaterial({
      color: 0xe0c48c, dashSize: 0.16, gapSize: 0.12,
      transparent: true, opacity: 0.6, depthTest: false,
    }))
    this.guideLines.visible = false
    this.guideLines.renderOrder = 20
    this.scene.add(this.guideLines)

    this.applyTimeOfDay('dusk')
    this.onResize = this.onResize.bind(this)
    window.addEventListener('resize', this.onResize)
    this.animate()
  }

  private onResize(): void {
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    if (!w || !h) return
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h)
  }

  setArchitecture(built: BuiltArchitecture): void {
    if (this.built) {
      this.scene.remove(this.built.root)
      this.built.root.traverse(o => {
        const m = o as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
      })
    }
    this.built = built
    this.scene.add(built.root)
    this.explodeCurrent = 0
    this.explodeTarget = 0
    this.explode = 0

    // 相机只按主体建筑取景，配景不参与构图计算
    const box = new THREE.Box3()
    built.plan.units.forEach(u => box.expandByObject(u.group))
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    const dist = Math.max(13, Math.max(size.x, size.z) * 1.35 + size.y * 0.6)
    this.baseDist = dist
    this.baseLookY = center.y * 0.72
    this.targetLook.set(center.x, this.baseLookY, center.z)
    this.targetPos.set(dist * 0.72, size.y * 0.72 + 3.5, dist * 0.86)
    this.contactShadow.scale.set(size.x * 1.75, size.z * 1.75, 1)
    this.contactShadow.position.set(center.x, 0.008, center.z)

    // 引导线几何：每层一条横杠 + 相邻层之间的竖向连接
    const n = built.plan.units.length
    const arr = new Float32Array(Math.max(2, n * 2 + Math.max(0, n - 1) * 2) * 3)
    this.guideLines.geometry.dispose()
    this.guideLines.geometry = new THREE.BufferGeometry()
    this.guideLines.geometry.setAttribute('position', new THREE.BufferAttribute(arr, 3))
    this.guideLines.visible = false
    this.transition = true
  }

  /** 结构拆解：0 完整，1 全展开 */
  set explode(v: number) {
    const next = THREE.MathUtils.clamp(v, 0, 1)
    if (Math.abs(next - this.explodeTarget) < 0.001) return
    this.explodeTarget = next
    // 相机随展开高度自适应拉远，保持完整分层构图
    if (this.built) {
      const H = this.built.plan.totalHeight
      const look = this.targetLook.clone()
      look.y = this.baseLookY + (H * 0.48 - this.baseLookY) * next
      const dist = Math.max(this.baseDist * 1.35, H * 1.85) * next + this.baseDist * (1 - next)
      this.targetLook.copy(look)
      this.targetPos.set(
        look.x + dist * 0.58,
        look.y + dist * 0.38,
        look.z + dist * 0.72,
      )
      this.transition = true
    }
  }
  get explode(): number { return this.explodeCurrent }

  private applyExplode(v: number): void {
    const built = this.built
    if (!built) return
    const { units, maxX } = built.plan
    units.forEach(u => { u.group.position.y = u.offsetY * v })
    built.scenery.visible = v < 0.04

    // 更新引导线顶点
    const railX = maxX + 0.28
    const pos = this.guideLines.geometry.getAttribute('position') as THREE.BufferAttribute
    let k = 0
    const put = (x: number, y: number, z: number) => { pos.setXYZ(k++, x, y, z) }
    units.forEach((u, i) => {
      const y = (u.baseMinY + u.baseMaxY) / 2 + u.offsetY * v
      put(railX - 0.22, y, 0)
      put(railX + 0.22, y, 0)
      if (i < units.length - 1) {
        const ny = (units[i + 1].baseMinY + units[i + 1].baseMaxY) / 2 + units[i + 1].offsetY * v
        put(railX, y, 0)
        put(railX, ny, 0)
      }
    })
    pos.needsUpdate = true
    this.guideLines.geometry.setDrawRange(0, k)
    this.guideLines.computeLineDistances()
    this.guideLines.visible = v > 0.05
  }

  setCameraPreset(name: CameraPreset): void {
    const p = PRESETS[name]
    this.targetPos.copy(p.pos)
    this.targetLook.copy(p.look)
    this.transition = true
  }

  focusPoint(point: [number, number, number]): void {
    const p = new THREE.Vector3(...point)
    const dir = this.camera.position.clone().sub(this.controls.target).normalize()
    this.targetLook.copy(p)
    this.targetPos.copy(p).add(dir.multiplyScalar(9.5))
    this.transition = true
  }

  setAutoRotate(v: boolean): void {
    this.autoRotate = v
    this.controls.autoRotate = v
  }

  get isAutoRotate(): boolean { return this.autoRotate }

  applyTimeOfDay(t: TimeOfDay): void {
    this.timeOfDay = t
    const c = LIGHTING[t]
    this.skyMat.uniforms.topColor.value.setHex(c.skyTop)
    this.skyMat.uniforms.bottomColor.value.setHex(c.skyBottom)
    this.sun.color.setHex(c.sun)
    this.sun.intensity = c.sunIntensity
    this.ambient.color.setHex(c.ambient)
    this.ambient.intensity = c.ambientIntensity
    this.rim.color.setHex(c.rim)
    ;(this.scene.fog as THREE.FogExp2).color.setHex(c.fog)
    ;(this.dust.material as THREE.PointsMaterial).opacity = c.dust
    this.renderer.toneMappingExposure = t === 'night' ? 1.35 : 1.15
    if (t === 'night') {
      this.sun.position.set(-9, 14, -7)
    } else {
      this.sun.position.set(12, 17, 9)
    }
  }

  get currentTime(): TimeOfDay { return this.timeOfDay }

  /** 世界坐标 -> 屏幕像素坐标；结构拆解时热点随所属营造单元同步偏移 */
  project(point: [number, number, number], layerId?: LayerId): { x: number; y: number; visible: boolean } {
    const v = new THREE.Vector3(...point)
    if (this.built && this.explodeCurrent > 0.001) {
      v.y += unitOffsetFor(this.built.plan, point, layerId) * this.explodeCurrent
    }
    v.project(this.camera)
    return {
      x: (v.x * 0.5 + 0.5) * this.container.clientWidth,
      y: (-v.y * 0.5 + 0.5) * this.container.clientHeight,
      visible: v.z < 1 && v.z > -1,
    }
  }

  /** 拆解态的层标注锚点（屏幕像素坐标） */
  getExplodeLabels(): { id: string; label: string; order: number; x: number; y: number; visible: boolean }[] {
    if (!this.built || this.explodeCurrent <= 0.05) return []
    const w = this.container.clientWidth
    const h = this.container.clientHeight
    return this.built.plan.units.map(u => {
      const v = new THREE.Vector3(u.anchor.x, u.anchor.y + u.offsetY * this.explodeCurrent, u.anchor.z)
      v.project(this.camera)
      return {
        id: u.id, label: u.label, order: u.order,
        x: (v.x * 0.5 + 0.5) * w,
        y: (-v.y * 0.5 + 0.5) * h,
        visible: v.z < 1 && v.z > -1,
      }
    })
  }

  private animate = (): void => {
    this.raf = requestAnimationFrame(this.animate)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const t = this.clock.elapsedTime

    if (this.transition) {
      const k = 1 - Math.pow(0.001, dt)
      this.camera.position.lerp(this.targetPos, k)
      this.controls.target.lerp(this.targetLook, k)
      if (this.camera.position.distanceTo(this.targetPos) < 0.08) this.transition = false
    }

    if (Math.abs(this.explodeTarget - this.explodeCurrent) > 0.001) {
      this.explodeCurrent += (this.explodeTarget - this.explodeCurrent) * Math.min(1, dt * 5)
      this.applyExplode(this.explodeCurrent)
    }

    this.dust.rotation.y = t * 0.006
    this.dust.position.y = Math.sin(t * 0.2) * 0.12
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this.onResize)
    this.controls.dispose()
    this.renderer.dispose()
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement)
    }
  }
}
