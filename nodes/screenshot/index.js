import screenshot from 'screenshot-desktop'
import sharp from 'sharp'
import { existsSync, mkdirSync } from 'fs'
import { join } from 'path'

const optionsRaw = process.env.MODES_INPUT_SCREENSHOT_OPTIONS
const destination = process.env.MODES_INPUT_DESTINATION

if (!optionsRaw) {
  console.error('No screenshot area selected — click "Select Area" in the node')
  process.exit(1)
}

let opts
try { opts = JSON.parse(optionsRaw) } catch {
  console.error('Invalid screenshot options')
  process.exit(1)
}

// Use destination from pipeline, or saveTo from node options
const saveDir = destination || opts.saveTo

if (!saveDir) {
  console.error('Missing destination — set a save folder or connect a Folder node')
  process.exit(1)
}

const { x, y, width, height } = opts
if (!width || !height) {
  console.error('No area selected — click "Select Area" in the node first')
  process.exit(1)
}

if (!existsSync(saveDir)) mkdirSync(saveDir, { recursive: true })

try {
  console.log(`Capturing screen area (${x},${y}) ${width}x${height}...`)

  // Capture full screen as buffer
  const imgBuffer = await screenshot({ format: 'png' })

  // Get actual image dimensions to handle DPI scaling
  const metadata = await sharp(imgBuffer).metadata()
  const scaleX = metadata.width / opts.screenWidth
  const scaleY = metadata.height / opts.screenHeight

  const cropX = Math.round(x * scaleX)
  const cropY = Math.round(y * scaleY)
  const cropW = Math.round(width * scaleX)
  const cropH = Math.round(height * scaleY)

  // Crop to selected area
  const cropped = await sharp(imgBuffer)
    .extract({ left: cropX, top: cropY, width: cropW, height: cropH })
    .png()
    .toBuffer()

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const fileName = `screenshot_${timestamp}.png`
  const filePath = join(saveDir, fileName)

  await sharp(cropped).toFile(filePath)
  console.log(`Saved: ${fileName}`)
  console.log(JSON.stringify({ result: filePath }))
} catch (err) {
  console.error(`Screenshot failed: ${err.message}`)
  process.exit(1)
}
