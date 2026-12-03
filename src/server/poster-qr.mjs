/**
 * ============================================================================
 * QR DE ACCESO AR INCRUSTADO EN EL AFICHE
 * Generación local (sin APIs externas) con `qrcode` + composición con `sharp`.
 * El QR ya no ocupa una banda de ancho completo: se dibuja en un sello
 * redondeado, compacto y alineado a la esquina inferior derecha. Su luz y su
 * oscuridad se derivan del fondo de esa esquina, y el tamaño se calcula para
 * que impreso conserve módulos grandes. Así se integra al diseño sin banda
 * blanca, pero mantiene contraste suficiente para escanearse desde otro
 * teléfono.
 * ============================================================================
 */
import QRCode from 'qrcode'
import sharp from 'sharp'

const QR_MAX_DARK = '#0b1510'
const PANEL_LUMINANCE_TARGET = 0.58
const DARK_LUMINANCE_TARGET = 0.045
const QR_ERROR_CORRECTION = 'M'

/** URL pública que abre directamente la campaña en la experiencia WebAR. */
export function campaignArUrl(campaignId, baseUrl = '') {
  const base = String(
    baseUrl || process.env.PUBLIC_BASE_URL || process.env.VITE_PUBLIC_URL || ''
  ).replace(/\/+$/, '')
  return `${base}/ar/${encodeURIComponent(String(campaignId || ''))}`
}

function parseHex(hex) {
  const clean = String(hex || '').replace(/^#/, '')
  const value = clean.length === 3
    ? clean.split('').map((char) => char + char).join('')
    : clean.padEnd(6, '0').slice(0, 6)
  return [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16) || 0)
}

function toHex(rgb) {
  return `#${rgb.map((value) => Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0')).join('')}`
}

function blend(from, to, weight) {
  return from.map((value, index) => Math.round(value + (to[index] - value) * weight))
}

function linearChannel(value) {
  const channel = value / 255
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
}

function relativeLuminance(rgb) {
  const [r, g, b] = rgb.map(linearChannel)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function lightenUntil(rgb, target) {
  let result = rgb
  for (let i = 0; i < 12 && relativeLuminance(result) < target; i++) {
    result = blend(result, [255, 255, 255], 0.28)
  }
  return result
}

function darkenUntil(rgb, target) {
  let result = rgb
  const deepest = parseHex(QR_MAX_DARK)
  for (let i = 0; i < 12 && relativeLuminance(result) > target; i++) {
    result = blend(result, deepest, 0.32)
  }
  return result
}

/**
 * Calcula un sello compacto en la esquina inferior derecha. El QR se
 * dimensiona en píxeles enteros y reserva 2 módulos de zona tranquila. El
 * tamaño se define como proporción del ancho para que, impreso, el módulo
 * conserve varios milímetros y siga siendo legible sin dominar el afiche.
 */
export const QR_PANEL_WIDTH_RATIO = 0.17

export function computeQrLayout({ width, height, moduleCount }) {
  const margin = Math.max(16, Math.round(width * 0.03))
  const padding = Math.max(6, Math.round(width * 0.008))
  const maxPanel = Math.min(
    Math.round(width * QR_PANEL_WIDTH_RATIO),
    Math.max(96, Math.round(height * 0.15))
  )
  const usable = Math.max(20, maxPanel - 2 * padding)
  const moduleSize = Math.max(1, Math.min(10, Math.floor(usable / (moduleCount + 4))))
  const qrSize = moduleCount * moduleSize
  const quietZone = 2 * moduleSize
  const panelSize = qrSize + 2 * quietZone + 2 * padding
  const panelLeft = Math.max(0, width - margin - panelSize)
  const panelTop = Math.max(0, height - margin - panelSize)

  return {
    margin,
    padding,
    moduleSize,
    quietZone,
    qrSize,
    panelSize,
    panelLeft,
    panelTop,
    qrLeft: panelLeft + padding + quietZone,
    qrTop: panelTop + padding + quietZone,
    radius: Math.max(8, Math.round(panelSize * 0.1)),
    shadowOffset: Math.max(2, Math.round(panelSize * 0.025)),
    shadowBlur: Math.max(4, Math.round(panelSize * 0.05)),
  }
}

/**
 * Toma el color medio del área donde irá el panel. Si el fondo es oscuro, lo
 * aclara lo justo para que funcione el QR; si ya es claro, lo conserva para que
 * el panel se confunda con el afiche.
 */
async function samplePanelColor(buffer, layout, sourceWidth, sourceHeight) {
  try {
    const left = Math.max(0, Math.min(layout.panelLeft, sourceWidth - 1))
    const top = Math.max(0, Math.min(layout.panelTop, sourceHeight - 1))
    const region = await sharp(buffer)
      .extract({
        left,
        top,
        width: Math.max(1, Math.min(layout.panelSize, sourceWidth - left)),
        height: Math.max(1, Math.min(layout.panelSize, sourceHeight - top)),
      })
      .resize(1, 1, { fit: 'fill' })
      .raw()
      .toBuffer({ resolveWithObject: true })
    return [region.data[0], region.data[1], region.data[2]]
  } catch {
    return [245, 245, 245]
  }
}

function panelSvg(layout, panelHex, borderHex) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.panelSize}" height="${layout.panelSize}" viewBox="0 0 ${layout.panelSize} ${layout.panelSize}">
  <rect x="0.5" y="0.5" width="${layout.panelSize - 1}" height="${layout.panelSize - 1}" rx="${layout.radius}" fill="${panelHex}" stroke="${borderHex}" stroke-width="1" />
</svg>`
}

/** Sombra suave y difusa que despega el sello del fondo sin dibujar una caja. */
function shadowSvg(layout) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${layout.panelSize}" height="${layout.panelSize}" viewBox="0 0 ${layout.panelSize} ${layout.panelSize}">
  <rect x="2" y="2" width="${layout.panelSize - 4}" height="${layout.panelSize - 4}" rx="${layout.radius}" fill="#000000" fill-opacity="0.28" />
</svg>`
}

/**
 * Devuelve el afiche final con el QR integrado en la parte inferior. Se usa
 * para regenerar el image target desde la imagen definitiva y así evitar que
 * el reconocimiento 8th Wall quede desincronizado del afiche entregado.
 */
export async function composePosterWithQr({ buffer, campaignId, baseUrl = '' }) {
  const url = campaignArUrl(campaignId, baseUrl)
  const qr = QRCode.create(url, { errorCorrectionLevel: QR_ERROR_CORRECTION })
  const source = sharp(buffer).flatten({ background: '#ffffff' })
  const { width, height } = await source.metadata()
  if (!width || !height) throw new Error('No se pudieron leer las dimensiones del afiche.')

  const layout = computeQrLayout({ width, height, moduleCount: qr.modules.size })
  const sample = await samplePanelColor(buffer, layout, width, height)
  const panel = lightenUntil(sample, PANEL_LUMINANCE_TARGET)
  const dark = darkenUntil(blend(sample, parseHex(QR_MAX_DARK), 0.82), DARK_LUMINANCE_TARGET)
  const panelHex = toHex(panel)
  const darkHex = toHex(dark)
  const borderHex = toHex(blend(panel, dark, 0.18))

  const matrixPng = await QRCode.toBuffer(url, {
    type: 'png',
    errorCorrectionLevel: QR_ERROR_CORRECTION,
    margin: 0,
    scale: 1,
    color: { dark: darkHex, light: panelHex },
  })
  const qrPng = await sharp(matrixPng)
    .resize(layout.qrSize, layout.qrSize, { kernel: 'nearest' })
    .png()
    .toBuffer()
  const quietQrPng = await sharp(qrPng)
    .extend({
      top: layout.quietZone,
      right: layout.quietZone,
      bottom: layout.quietZone,
      left: layout.quietZone,
      background: panelHex,
    })
    .png()
    .toBuffer()

  const shadowPng = await sharp(Buffer.from(shadowSvg(layout)))
    .blur(layout.shadowBlur)
    .png()
    .toBuffer()

  const composed = await source
    .composite([
      {
        input: shadowPng,
        top: layout.panelTop + layout.shadowOffset,
        left: layout.panelLeft + layout.shadowOffset,
      },
      { input: Buffer.from(panelSvg(layout, panelHex, borderHex)), top: layout.panelTop, left: layout.panelLeft },
      { input: quietQrPng, top: layout.qrTop - layout.quietZone, left: layout.qrLeft - layout.quietZone },
    ])
    .png()
    .toBuffer()

  return {
    buffer: composed,
    url,
    layout,
    palette: { panel: panelHex, dark: darkHex, border: borderHex },
    modules: { size: qr.modules.size, data: qr.modules.data },
  }
}

/** QR independiente, con el mismo destino y estilo que el QR del afiche. */
export async function qrPngForCampaign({ campaignId, baseUrl = '', size = 512 }) {
  const url = campaignArUrl(campaignId, baseUrl)
  const buffer = await QRCode.toBuffer(url, {
    type: 'png',
    width: Math.min(1024, Math.max(128, Number(size) || 512)),
    margin: 2,
    errorCorrectionLevel: QR_ERROR_CORRECTION,
    color: { dark: '#1b4332', light: '#ffffff' },
  })
  return { buffer, url }
}
