import * as THREE from 'three'

/** 卷杀柱身：底部略粗、向上收分，中段微鼓，接近宋式柱的侧样 */
export function createColumn(radius: number, height: number, mat: THREE.Material): THREE.Mesh {
  const pts: THREE.Vector2[] = []
  const seg = 14
  for (let i = 0; i <= seg; i++) {
    const t = i / seg
    const r = radius * (1 - 0.085 * t + 0.018 * Math.sin(t * Math.PI))
    pts.push(new THREE.Vector2(r, t * height))
  }
  const geo = new THREE.LatheGeometry(pts, 16)
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = true
  m.receiveShadow = true
  return m
}

/** 弓形拱：两端卷杀的横向拱木，替代方盒 */
export function createArchBracket(length: number, height: number, depth: number, mat: THREE.Material): THREE.Mesh {
  const L = length / 2
  const s = new THREE.Shape()
  s.moveTo(-L, 0)
  s.lineTo(-L, height * 0.3)
  s.quadraticCurveTo(-L * 0.55, height * 1.42, 0, height * 1.42)
  s.quadraticCurveTo(L * 0.55, height * 1.42, L, height * 0.3)
  s.lineTo(L, 0)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 8 })
  geo.translate(0, 0, -depth / 2)
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = true
  return m
}

/** 鸱吻：鱼龙形轮廓的挤出剪影 */
export function createChiwenShape(mat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group()
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.bezierCurveTo(0.16 * scale, 0.06 * scale, 0.3 * scale, 0.28 * scale, 0.22 * scale, 0.5 * scale)
  s.bezierCurveTo(0.18 * scale, 0.66 * scale, 0.3 * scale, 0.78 * scale, 0.44 * scale, 0.86 * scale)
  s.lineTo(0.24 * scale, 0.82 * scale)
  s.lineTo(0.3 * scale, 1.02 * scale)
  s.bezierCurveTo(0.08 * scale, 0.9 * scale, -0.06 * scale, 0.72 * scale, -0.12 * scale, 0.5 * scale)
  s.bezierCurveTo(-0.2 * scale, 0.28 * scale, -0.16 * scale, 0.1 * scale, 0, 0)
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.13 * scale, bevelEnabled: true, bevelSize: 0.012 * scale, bevelThickness: 0.012 * scale, bevelSegments: 2, curveSegments: 10 })
  geo.translate(0, 0, -0.065 * scale)
  const body = new THREE.Mesh(geo, mat)
  body.castShadow = true
  g.add(body)
  // 眼部点缀
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.035 * scale, 8, 6), new THREE.MeshStandardMaterial({ color: 0x2a1a10 }))
  eye.position.set(0.14 * scale, 0.62 * scale, 0.075 * scale)
  g.add(eye)
  return g
}

/** 槅扇棂花：横竖棂条组成的格心 */
export function createLattice(width: number, height: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  const bar = 0.022
  const nx = Math.max(4, Math.round(width / 0.34))
  const ny = Math.max(4, Math.round(height / 0.42))
  for (let i = 1; i < nx; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bar, height, 0.022), mat)
    m.position.set(-width / 2 + (i / nx) * width, 0, 0)
    g.add(m)
  }
  for (let j = 1; j < ny; j++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(width, bar, 0.022), mat)
    m.position.set(0, -height / 2 + (j / ny) * height, 0)
    g.add(m)
  }
  // 边框
  for (const sx of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, height, 0.03), mat)
    m.position.set(sx * width / 2, 0, 0)
    g.add(m)
  }
  for (const sy of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(width, 0.035, 0.03), mat)
    m.position.set(0, sy * height / 2, 0)
    g.add(m)
  }
  return g
}

/** 望柱头：云纹石雕的简化表达 */
export function createPostCap(mat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group()
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * scale, 0.06 * scale, 0.07 * scale, 8), mat)
  g.add(base)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07 * scale, 10, 7), mat)
  bulb.position.y = 0.08 * scale
  g.add(bulb)
  const cloud = new THREE.Mesh(new THREE.TorusGeometry(0.065 * scale, 0.016 * scale, 6, 12), mat)
  cloud.rotation.x = Math.PI / 2
  cloud.position.y = 0.13 * scale
  g.add(cloud)
  return g
}

/** 栏板：带镂空如意纹的石栏片 */
export function createRailingPanel(width: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group()
  const h = 0.22
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width, h, 0.045), mat)
  frame.castShadow = true
  g.add(frame)
  // 镂空纹样用深色凹槽表达
  const inset = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.78, h * 0.5, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x4a4439, roughness: 1 }),
  )
  inset.position.z = 0.002
  g.add(inset)
  for (let i = -1; i <= 1; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 5, 12), mat)
    ring.position.set(i * width * 0.22, 0, 0.035)
    g.add(ring)
  }
  return g
}

/** 程序化迎客松：虬曲分节树干 + 斜出枝干 + 云片状针叶簇 */
export function createPineTree(scale = 1, seed = 0): THREE.Group {
  const g = new THREE.Group()
  const rand = (n: number) => {
    const s = Math.sin(seed * 91.7 + n * 37.3) * 43758.5453
    return s - Math.floor(s)
  }
  const bark = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 1 })
  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x2f4c3b, roughness: 0.96 }),
    new THREE.MeshStandardMaterial({ color: 0x3b5c46, roughness: 0.96 }),
    new THREE.MeshStandardMaterial({ color: 0x496b50, roughness: 0.96 }),
  ]

  // 分节弯曲树干
  let prev = new THREE.Vector3(0, 0, 0)
  const lean = (rand(1) - 0.5) * 0.22
  for (let s = 0; s < 4; s++) {
    const h = 0.45 * scale
    const next = new THREE.Vector3(
      lean * (s + 1) * 0.32 * scale + (rand(s + 3) - 0.5) * 0.06 * scale,
      (s + 1) * h,
      (rand(s + 11) - 0.5) * 0.06 * scale,
    )
    const dir = next.clone().sub(prev)
    const r0 = (0.13 - s * 0.022) * scale
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(r0 * 0.86, r0, dir.length(), 8), bark)
    seg.position.copy(prev).add(next).multiplyScalar(0.5)
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    seg.castShadow = true
    g.add(seg)
    prev = next
  }

  // 云片针叶簇：每片由 4~6 个压扁多面体错落拼成，避免机械叠盘
  const pad = (cx: number, cy: number, cz: number, rx: number, rz: number, layer: number) => {
    const count = 5
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + rand(layer * 7 + k) * 0.8
      const d = k === 0 ? 0 : (0.35 + rand(layer * 13 + k) * 0.45)
      const r = (0.24 + rand(layer * 5 + k) * 0.14) * scale
      const tuft = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMats[(layer + k) % 3])
      tuft.position.set(
        (cx + Math.cos(a) * rx * d) * scale,
        (cy + (rand(layer * 3 + k) - 0.5) * 0.09) * scale,
        (cz + Math.sin(a) * rz * d) * scale,
      )
      tuft.scale.set(1 + rand(k + 20) * 0.5, 0.36 + rand(k + 30) * 0.16, 0.85 + rand(k + 40) * 0.4)
      tuft.rotation.y = rand(layer + k * 3) * Math.PI
      tuft.castShadow = true
      g.add(tuft)
    }
  }

  // 斜出侧枝 + 对应云片
  const branches = [
    { y: 1.05, dir: -1, len: 0.72, z: 0.12 },
    { y: 1.35, dir: 1, len: 0.68, z: -0.18 },
    { y: 1.62, dir: -1, len: 0.54, z: -0.2 },
  ]
  branches.forEach((b, i) => {
    const start = new THREE.Vector3(lean * (i + 1) * 0.1 * scale, b.y * scale, 0)
    const end = new THREE.Vector3((b.dir * b.len) * scale, (b.y + 0.22) * scale, b.z * scale)
    const dir = end.clone().sub(start)
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.025 * scale, 0.05 * scale, dir.length(), 6), bark)
    br.position.copy(start).add(end).multiplyScalar(0.5)
    br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    br.castShadow = true
    g.add(br)
    pad(b.dir * b.len * 1.05, b.y + 0.26, b.z, 0.42, 0.34, i)
  })
  pad(lean * 1.2, 1.92, 0.02, 0.48, 0.42, 4)
  return g
}

/** 石狮：门前守兽的几何化表达 */
export function createStoneLion(mat: THREE.Material, scale = 1): THREE.Group {
  const g = new THREE.Group()
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.7 * scale, 0.36 * scale, 0.55 * scale), mat)
  pedestal.position.y = 0.18 * scale
  pedestal.castShadow = true
  g.add(pedestal)

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.26 * scale, 12, 9), mat)
  body.scale.set(1, 0.85, 1.25)
  body.position.set(0, 0.62 * scale, 0)
  body.castShadow = true
  g.add(body)

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.19 * scale, 12, 9), mat)
  head.position.set(0, 0.87 * scale, 0.22 * scale)
  head.castShadow = true
  g.add(head)

  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2
    const curl = new THREE.Mesh(new THREE.SphereGeometry(0.075 * scale, 7, 5), mat)
    curl.position.set(Math.cos(a) * 0.19 * scale, 0.88 * scale + Math.sin(a) * 0.16 * scale, 0.15 * scale)
    g.add(curl)
  }
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * scale, 0.07 * scale, 0.32 * scale, 7), mat)
    leg.position.set(sx * 0.14 * scale, 0.45 * scale, 0.24 * scale)
    g.add(leg)
  }
  return g
}
