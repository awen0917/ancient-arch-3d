import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { BuiltArchitecture, LayerId } from './ArchitectureFactory'
import { unitOffsetFor } from './explode'
import { groundTexture, contactShadowTexture } from './textures'
import { SurfaceWeatherEffects } from './weatherEffects'

export type CameraPreset = 'hero' | 'front' | 'side' | 'top' | 'detail'
export type TimeOfDay = 'day' | 'dusk' | 'night'
export type Weather = 'clear' | 'rain' | 'snow' | 'fog'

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

/** 天气对昼夜氛围的调制：与 TimeOfDay 正交叠加 */
const WEATHER: Record<Weather, {
  skyMix: number; skyTop: number; skyBottom: number
  fogMix: number; fogColor: number; fogDensity: number
  sunFactor: number; ambientFactor: number; rimFactor: number
  exposure: number; dustFactor: number
  rain: boolean; snow: boolean; mist: boolean
}> = {
  clear: { skyMix: 0, skyTop: 0, skyBottom: 0, fogMix: 0, fogColor: 0, fogDensity: 0.012, sunFactor: 1, ambientFactor: 1, rimFactor: 1, exposure: 0, dustFactor: 1, rain: false, snow: false, mist: false },
  rain:  { skyMix: 0.62, skyTop: 0x2c3540, skyBottom: 0x56616b, fogMix: 0.6, fogColor: 0x4a545e, fogDensity: 0.028, sunFactor: 0.5, ambientFactor: 0.85, rimFactor: 0.45, exposure: -0.08, dustFactor: 0, rain: true, snow: false, mist: true },
  snow:  { skyMix: 0.58, skyTop: 0x6b7682, skyBottom: 0xb7c0c8, fogMix: 0.58, fogColor: 0xaab4be, fogDensity: 0.022, sunFactor: 0.72, ambientFactor: 1.08, rimFactor: 0.6, exposure: 0.02, dustFactor: 0, rain: false, snow: true, mist: true },
  fog:   { skyMix: 0.74, skyTop: 0x8d8b84, skyBottom: 0xc2bdb2, fogMix: 0.8, fogColor: 0xb9b3a6, fogDensity: 0.048, sunFactor: 0.45, ambientFactor: 0.92, rimFactor: 0.35, exposure: -0.02, dustFactor: 0, rain: false, snow: false, mist: true },
}

const RAIN_COUNT = 560
const SNOW_COUNT = 480
const MIST_COUNT = 48
const WEATHER_SPAN = 20

function softDiscTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.8)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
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
  private weather: Weather = 'clear'
  private frameCallback: (() => void) | null = null
  private hidden = false
  private perfSamples = 0
  private perfAccum = 0
  private quality = 1
  private rain: THREE.LineSegments
  private snow: THREE.Points
  private mist: THREE.Points
  private rainSeeds: Float32Array
  private snowSeeds: Float32Array
  private mistSeeds: Float32Array
  private surfaceFx: SurfaceWeatherEffects | null = null
  private roofMats: { mat: THREE.MeshStandardMaterial; roughness: number; metalness: number }[] = []
  private guideLines: THREE.LineSegments
  private baseDist = 20
  private baseLookY = 4

  constructor(container: HTMLElement) {
    this.container = container
    const w = container.clientWidth || 800
    const h = container.clientHeight || 600

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setSize(w, h)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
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
    this.sun.shadow.mapSize.set(1024, 1024)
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

    // 雨：斜落的雨丝（线段），每帧整体下移并循环
    this.rainSeeds = new Float32Array(RAIN_COUNT * 3)
    const rainPos = new Float32Array(RAIN_COUNT * 6)
    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainSeeds[i * 3] = (Math.random() - 0.5) * WEATHER_SPAN * 2
      this.rainSeeds[i * 3 + 1] = Math.random() * 26
      this.rainSeeds[i * 3 + 2] = (Math.random() - 0.5) * WEATHER_SPAN * 2
    }
    const rainGeo = new THREE.BufferGeometry()
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
    this.rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({
      color: 0xc4d6e4, transparent: true, opacity: 0.42, depthWrite: false,
    }))
    this.rain.visible = false
    this.rain.frustumCulled = false
    this.scene.add(this.rain)

    // 雪：缓慢飘落、横向轻摆的柔白圆点
    this.snowSeeds = new Float32Array(SNOW_COUNT * 4)
    const snowPos = new Float32Array(SNOW_COUNT * 3)
    for (let i = 0; i < SNOW_COUNT; i++) {
      this.snowSeeds[i * 4] = (Math.random() - 0.5) * WEATHER_SPAN * 2
      this.snowSeeds[i * 4 + 1] = Math.random() * 24
      this.snowSeeds[i * 4 + 2] = (Math.random() - 0.5) * WEATHER_SPAN * 2
      this.snowSeeds[i * 4 + 3] = Math.random() * Math.PI * 2
    }
    const snowGeo = new THREE.BufferGeometry()
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3))
    const disc = softDiscTexture()
    this.snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({
      map: disc, color: 0xf6f9ff, size: 0.22, transparent: true, opacity: 0.92,
      depthWrite: false, sizeAttenuation: true,
    }))
    this.snow.visible = false
    this.snow.frustumCulled = false
    this.scene.add(this.snow)

    // 低空浮雾：大颗柔边雾团缓慢横移
    this.mistSeeds = new Float32Array(MIST_COUNT * 4)
    const mistPos = new Float32Array(MIST_COUNT * 3)
    for (let i = 0; i < MIST_COUNT; i++) {
      this.mistSeeds[i * 4] = (Math.random() - 0.5) * WEATHER_SPAN * 2.2
      this.mistSeeds[i * 4 + 1] = 0.6 + Math.random() * 4.5
      this.mistSeeds[i * 4 + 2] = (Math.random() - 0.5) * WEATHER_SPAN * 2.2
      this.mistSeeds[i * 4 + 3] = Math.random() * Math.PI * 2
    }
    const mistGeo = new THREE.BufferGeometry()
    mistGeo.setAttribute('position', new THREE.BufferAttribute(mistPos, 3))
    this.mist = new THREE.Points(mistGeo, new THREE.PointsMaterial({
      map: disc, color: 0xd8d4cc, size: 6.5, transparent: true, opacity: 0.13,
      depthWrite: false, sizeAttenuation: true,
    }))
    this.mist.visible = false
    this.mist.frustumCulled = false
    this.scene.add(this.mist)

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
    this.onVisibility = this.onVisibility.bind(this)
    window.addEventListener('resize', this.onResize)
    document.addEventListener('visibilitychange', this.onVisibility)
    this.animate()
  }

  private onVisibility(): void {
    this.hidden = document.hidden
    if (!this.hidden) {
      this.clock.getDelta()
      if (!this.raf) this.animate()
    } else {
      cancelAnimationFrame(this.raf)
      this.raf = 0
    }
  }

  setFrameCallback(cb: (() => void) | null): void { this.frameCallback = cb }

  /** 拆解层标注的静态元数据（仅随建筑变化，不含逐帧坐标） */
  getLabelMeta(): { id: string; label: string; order: number }[] {
    return this.built?.plan.units.map(u => ({ id: u.id, label: u.label, order: u.order })) ?? []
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
    this.surfaceFx?.dispose()
    this.surfaceFx = null
    this.roofMats = []
    if (this.built) {
      this.scene.remove(this.built.root)
      const mats = new Set<THREE.Material>()
      this.built.root.traverse(o => {
        const m = o as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach(x => mats.add(x))
          else mats.add(m.material)
        }
      })
      // 纹理由 textures.ts 全局缓存共享，只释放材质本身
      mats.forEach(m => m.dispose())
    }
    this.built = built
    this.scene.add(built.root)
    this.explodeCurrent = 0
    this.explodeTarget = 0
    this.explode = 0

    // 表面雨雪效果 + 屋面材质湿润基底
    this.surfaceFx = new SurfaceWeatherEffects(built.root, built.plan.units)
    const seen = new Set<THREE.MeshStandardMaterial>()
    built.layers.roof.traverse(o => {
      const m = o as THREE.Mesh
      if (m.material instanceof THREE.MeshStandardMaterial && !seen.has(m.material)) {
        seen.add(m.material)
        this.roofMats.push({ mat: m.material, roughness: m.material.roughness, metalness: m.material.metalness })
      }
    })
    this.applyRoofWetness()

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

  private applyAtmosphere(): void {
    const c = LIGHTING[this.timeOfDay]
    const w = WEATHER[this.weather]
    const top = new THREE.Color(c.skyTop)
    const bottom = new THREE.Color(c.skyBottom)
    if (w.skyMix > 0) {
      top.lerp(new THREE.Color(w.skyTop), w.skyMix)
      bottom.lerp(new THREE.Color(w.skyBottom), w.skyMix)
    }
    this.skyMat.uniforms.topColor.value.copy(top)
    this.skyMat.uniforms.bottomColor.value.copy(bottom)
    this.sun.color.setHex(c.sun)
    this.sun.intensity = c.sunIntensity * w.sunFactor
    this.ambient.color.setHex(c.ambient)
    this.ambient.intensity = c.ambientIntensity * w.ambientFactor
    this.rim.color.setHex(c.rim)
    this.rim.intensity = 0.9 * w.rimFactor
    const fog = this.scene.fog as THREE.FogExp2
    fog.color.setHex(c.fog)
    if (w.fogMix > 0) fog.color.lerp(new THREE.Color(w.fogColor), w.fogMix)
    fog.density = w.fogDensity
    ;(this.dust.material as THREE.PointsMaterial).opacity = c.dust * w.dustFactor
    this.renderer.toneMappingExposure = (this.timeOfDay === 'night' ? 1.35 : 1.15) + w.exposure
    if (this.timeOfDay === 'night') {
      this.sun.position.set(-9, 14, -7)
    } else {
      this.sun.position.set(12, 17, 9)
    }
    this.rain.visible = w.rain
    this.snow.visible = w.snow
    this.mist.visible = w.mist
    this.applyRoofWetness()
  }

  private applyRoofWetness(): void {
    const wet = this.weather === 'rain' ? 1 : 0
    for (const item of this.roofMats) {
      item.mat.roughness = item.roughness * (1 - wet * 0.62)
      item.mat.metalness = item.metalness + wet * 0.22
      item.mat.envMapIntensity = 0.42 + wet * 0.55
    }
  }

  applyTimeOfDay(t: TimeOfDay): void {
    this.timeOfDay = t
    this.applyAtmosphere()
  }

  applyWeather(w: Weather): void {
    this.weather = WEATHER[w] ? w : 'clear'
    this.applyAtmosphere()
  }

  get currentTime(): TimeOfDay { return this.timeOfDay }
  get currentWeather(): Weather { return this.weather }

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
    if (this.hidden) { this.raf = 0; return }
    this.raf = requestAnimationFrame(this.animate)
    const dt = Math.min(this.clock.getDelta(), 0.05)
    const t = this.clock.elapsedTime

    // 自适应分辨率：连续掉帧时降像素比与阴影，稳住交互流畅度
    this.perfAccum += dt
    this.perfSamples++
    if (this.perfSamples >= 45) {
      const avg = this.perfAccum / this.perfSamples
      if (avg > 0.028 && this.quality > 0.7) {
        this.quality = 0.7
        this.renderer.setPixelRatio(1)
        this.sun.shadow.mapSize.set(512, 512)
        this.sun.shadow.map?.dispose()
        this.sun.shadow.map = null
      } else if (avg < 0.018 && this.quality < 1) {
        this.quality = 1
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
        this.sun.shadow.mapSize.set(1024, 1024)
        this.sun.shadow.map?.dispose()
        this.sun.shadow.map = null
      }
      this.perfAccum = 0
      this.perfSamples = 0
    }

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
    this.updateWeather(dt, t)
    this.surfaceFx?.update(dt, {
      snow: this.weather === 'snow',
      rain: this.weather === 'rain',
      explode: this.explodeCurrent,
    })
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
    this.frameCallback?.()
  }

  private updateWeather(dt: number, t: number): void {
    const w = WEATHER[this.weather]
    if (w.rain) {
      const attr = this.rain.geometry.getAttribute('position') as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      const fall = 19 * dt
      for (let i = 0; i < RAIN_COUNT; i++) {
        const s = i * 3
        let y = this.rainSeeds[s + 1] - fall
        if (y < 0) {
          y += 26
          this.rainSeeds[s] = (Math.random() - 0.5) * WEATHER_SPAN * 2
          this.rainSeeds[s + 2] = (Math.random() - 0.5) * WEATHER_SPAN * 2
        }
        this.rainSeeds[s + 1] = y
        const x = this.rainSeeds[s], z = this.rainSeeds[s + 2]
        const o = i * 6
        arr[o] = x; arr[o + 1] = y; arr[o + 2] = z
        arr[o + 3] = x - 0.16; arr[o + 4] = y - 0.72; arr[o + 5] = z - 0.06
      }
      attr.needsUpdate = true
    }
    if (w.snow) {
      const attr = this.snow.geometry.getAttribute('position') as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      const fall = 1.7 * dt
      for (let i = 0; i < SNOW_COUNT; i++) {
        const s = i * 4
        let y = this.snowSeeds[s + 1] - fall
        if (y < 0) {
          y += 24
          this.snowSeeds[s] = (Math.random() - 0.5) * WEATHER_SPAN * 2
          this.snowSeeds[s + 2] = (Math.random() - 0.5) * WEATHER_SPAN * 2
        }
        this.snowSeeds[s + 1] = y
        const phase = this.snowSeeds[s + 3]
        arr[i * 3] = this.snowSeeds[s] + Math.sin(t * 1.1 + phase) * 0.7
        arr[i * 3 + 1] = y
        arr[i * 3 + 2] = this.snowSeeds[s + 2] + Math.cos(t * 0.8 + phase) * 0.5
      }
      attr.needsUpdate = true
    }
    if (w.mist) {
      const attr = this.mist.geometry.getAttribute('position') as THREE.BufferAttribute
      const arr = attr.array as Float32Array
      for (let i = 0; i < MIST_COUNT; i++) {
        const s = i * 4
        const phase = this.mistSeeds[s + 3]
        arr[i * 3] = this.mistSeeds[s] + Math.sin(t * 0.12 + phase) * 2.5
        arr[i * 3 + 1] = this.mistSeeds[s + 1] + Math.sin(t * 0.25 + phase) * 0.2
        arr[i * 3 + 2] = this.mistSeeds[s + 2] + Math.cos(t * 0.1 + phase) * 2.0
      }
      attr.needsUpdate = true
    }
  }

  dispose(): void {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    window.removeEventListener('resize', this.onResize)
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.frameCallback = null
    this.surfaceFx?.dispose()
    this.surfaceFx = null
    this.controls.dispose()
    this.renderer.dispose()
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement)
    }
  }
}
