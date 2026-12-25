import * as THREE from 'three'

type Cache = Record<string, THREE.CanvasTexture>
const cache: Cache = {}

function canvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return [c, c.getContext('2d')!]
}

function finish(c: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(repeatX, repeatY)
  t.anisotropy = 8
  return t
}

/** 瓦垄纹理：沿 V 方向的条状瓦筒 + 横向瓦片接缝 */
export function tileTexture(base: string, light: string, dark: string, key = base): THREE.CanvasTexture {
  if (cache[key]) return cache[key]
  const [c, ctx] = canvas(512)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 512, 512)

  // 瓦筒：每 22px 一条，带高光和阴影
  const step = 22
  for (let x = 0; x < 512; x += step) {
    const g = ctx.createLinearGradient(x, 0, x + step, 0)
    g.addColorStop(0, dark)
    g.addColorStop(0.35, light)
    g.addColorStop(0.65, base)
    g.addColorStop(1, dark)
    ctx.fillStyle = g
    ctx.fillRect(x, 0, step, 512)
  }
  // 横向瓦片接缝
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'
  ctx.lineWidth = 2
  for (let y = 16; y < 512; y += 34) {
    ctx.beginPath()
    for (let x = 0; x <= 512; x += step / 2) {
      const wave = Math.sin((x / step) * Math.PI) * 3
      if (x === 0) ctx.moveTo(x, y + wave)
      else ctx.lineTo(x, y + wave)
    }
    ctx.stroke()
  }
  // 细微斑驳
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)'
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 3, 2)
  }
  return (cache[key] = finish(c, 1, 1))
}

/** 木纹：顺纹细线 + 节疤 */
export function woodTexture(color: string, key = color): THREE.CanvasTexture {
  if (cache[key]) return cache[key]
  const [c, ctx] = canvas(256)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 90; i++) {
    const y = Math.random() * 256
    ctx.strokeStyle = `rgba(0,0,0,${0.02 + Math.random() * 0.08})`
    ctx.lineWidth = 0.5 + Math.random() * 2
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(70, y + Math.random() * 8 - 4, 170, y + Math.random() * 8 - 4, 256, y)
    ctx.stroke()
  }
  for (let i = 0; i < 3; i++) {
    const x = Math.random() * 256, y = Math.random() * 256
    ctx.strokeStyle = 'rgba(0,0,0,0.12)'
    ctx.beginPath()
    ctx.ellipse(x, y, 6 + Math.random() * 10, 3 + Math.random() * 4, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  return (cache[key] = finish(c, 1, 1))
}

/** 石材：细颗粒 + 层理 */
export function stoneTexture(color: string, key = color): THREE.CanvasTexture {
  if (cache[key]) return cache[key]
  const [c, ctx] = canvas(256)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2)
  }
  for (let i = 0; i < 12; i++) {
    ctx.strokeStyle = 'rgba(0,0,0,0.05)'
    ctx.lineWidth = 1 + Math.random() * 2
    ctx.beginPath()
    const y = Math.random() * 256
    ctx.moveTo(0, y)
    ctx.lineTo(256, y + Math.random() * 14 - 7)
    ctx.stroke()
  }
  return (cache[key] = finish(c, 1, 1))
}

/** 夯土：水平分层 + 拉筋孔洞 */
export function earthTexture(color: string, key = color): THREE.CanvasTexture {
  if (cache[key]) return cache[key]
  const [c, ctx] = canvas(256)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 256, 256)
  for (let y = 0; y < 256; y += 13) {
    ctx.fillStyle = `rgba(60,35,15,${0.05 + Math.random() * 0.08})`
    ctx.fillRect(0, y, 256, 2 + Math.random() * 2)
    ctx.fillStyle = 'rgba(255,235,195,0.035)'
    ctx.fillRect(0, y + 3, 256, 2)
  }
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,240,210,0.05)' : 'rgba(50,30,10,0.06)'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 1.5)
  }
  return (cache[key] = finish(c, 1, 1))
}

/** 梁枋彩画：和玺 / 旋子 / 苏式 的抽象程序化表达 */
export function paintTexture(style: 'hexuan' | 'xuanzi' | 'sushi' | 'plain', base: string, cacheKey?: string): THREE.CanvasTexture {
  const key = cacheKey ?? `paint-${style}-${base}`
  if (cache[key]) return cache[key]
  const [c, ctx] = canvas(512)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 512, 512)

  if (style === 'hexuan') {
    // 和玺：青绿底 + 金色龙纹抽象卷草
    const bands = ['#1d5c70', '#14624f', '#1d5c70']
    bands.forEach((col, i) => {
      ctx.fillStyle = col
      ctx.fillRect(0, i * 170 + 20, 512, 130)
    })
    ctx.strokeStyle = '#d8b45c'
    ctx.lineWidth = 5
    for (let i = 0; i < 8; i++) {
      const x = i * 64 + 32
      ctx.beginPath()
      ctx.arc(x, 85, 26, 0.2, Math.PI * 1.7)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, 255, 24, 0.5, Math.PI * 1.9)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, 425, 26, 0.2, Math.PI * 1.7)
      ctx.stroke()
    }
  } else if (style === 'xuanzi') {
    ctx.fillStyle = '#1c6072'
    ctx.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 8; i++) {
      const x = i * 64 + 32
      for (const y of [110, 340]) {
        ctx.fillStyle = 'rgba(230,220,180,0.75)'
        ctx.beginPath()
        ctx.arc(x, y, 22, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = '#c9a35a'
        ctx.lineWidth = 3
        for (let p = 0; p < 8; p++) {
          const a = (p / 8) * Math.PI * 2
          ctx.beginPath()
          ctx.moveTo(x + Math.cos(a) * 24, y + Math.sin(a) * 24)
          ctx.lineTo(x + Math.cos(a) * 38, y + Math.sin(a) * 38)
          ctx.stroke()
        }
      }
    }
  } else if (style === 'sushi') {
    ctx.fillStyle = '#d8d2bf'
    ctx.fillRect(0, 0, 512, 512)
    // 苏式：山水花鸟的写意色块
    const cols = ['#4a6b5a', '#8c9c7a', '#b4805a', '#5a7880', '#3f5d52']
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = cols[i % cols.length]
      ctx.globalAlpha = 0.5 + Math.random() * 0.3
      ctx.beginPath()
      const x = Math.random() * 512, y = Math.random() * 512
      ctx.ellipse(x, y, 20 + Math.random() * 46, 8 + Math.random() * 22, Math.random() * Math.PI, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#7e6440'
    ctx.lineWidth = 3
    ctx.strokeRect(14, 14, 484, 484)
  }
  return (cache[key] = finish(c, 1, 1))
}

/** 地面：浅色石板 + 网格 */
export function groundTexture(): THREE.CanvasTexture {
  if (cache.ground) return cache.ground
  const [c, ctx] = canvas(512)
  ctx.fillStyle = '#2a2723'
  ctx.fillRect(0, 0, 512, 512)
  ctx.strokeStyle = 'rgba(200,180,140,0.075)'
  ctx.lineWidth = 1
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke()
  }
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.018)'
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2)
  }
  return (cache.ground = finish(c, 8, 8))
}

export function glowTexture(): THREE.CanvasTexture {
  if (cache.glow) return cache.glow
  const [c, ctx] = canvas(128)
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,235,190,0.95)')
  g.addColorStop(0.3, 'rgba(230,180,100,0.35)')
  g.addColorStop(1, 'rgba(230,180,100,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return (cache.glow = finish(c))
}

/** 瓦垄法线贴图：解析计算瓦筒起伏的梯度，让光照真正"摸"到瓦垄 */
export function tileNormalTexture(key = 'tile-normal'): THREE.CanvasTexture {
  if (cache[key]) return cache[key]
  const [c, ctx] = canvas(512)
  const img = ctx.createImageData(512, 512)
  const d = img.data
  const step = 22, seam = 34
  const strength = 3.2
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const ax = (x / step) * Math.PI * 2
      const ay = (y / seam) * Math.PI * 2
      // 高度 = 瓦筒正弦 + 横向瓦片接缝
      const dhdx = Math.cos(ax) * (Math.PI * 2 / step) * 0.5
      const dhdy = -Math.sin(ay) * (Math.PI * 2 / seam) * 0.16
      let nx = -dhdx * strength
      let ny = -dhdy * strength
      const nz = 1
      const len = Math.hypot(nx, ny, nz)
      nx /= len; ny /= len
      const i = (y * 512 + x) * 4
      d[i] = (nx * 0.5 + 0.5) * 255
      d[i + 1] = (ny * 0.5 + 0.5) * 255
      d[i + 2] = (1 / len * 0.5 + 0.5) * 255
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const t = finish(c)
  t.colorSpace = THREE.NoColorSpace
  return (cache[key] = t)
}

/** 接触阴影：建筑脚下的软阴影贴图 */
export function contactShadowTexture(): THREE.CanvasTexture {
  if (cache.contact) return cache.contact
  const [c, ctx] = canvas(256)
  const g = ctx.createRadialGradient(128, 128, 10, 128, 128, 126)
  g.addColorStop(0, 'rgba(0,0,0,0.72)')
  g.addColorStop(0.45, 'rgba(0,0,0,0.38)')
  g.addColorStop(0.78, 'rgba(0,0,0,0.1)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return (cache.contact = t)
}
