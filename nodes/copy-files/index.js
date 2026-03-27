import { cpSync, existsSync, mkdirSync } from 'fs'
import { resolve } from 'path'

const source = process.env.MODES_INPUT_SOURCE
const destination = process.env.MODES_INPUT_DESTINATION

if (!source || !destination) {
  console.error('Missing MODES_INPUT_SOURCE or MODES_INPUT_DESTINATION')
  process.exit(1)
}

const src = resolve(source)
const dest = resolve(destination)

if (!existsSync(src)) {
  console.error(`Source folder does not exist: ${src}`)
  process.exit(1)
}

if (!existsSync(dest)) {
  mkdirSync(dest, { recursive: true })
}

cpSync(src, dest, { recursive: true })

console.log(`Copied files from ${src} to ${dest}`)

// Output JSON so Modes can pass it to the next node
console.log(JSON.stringify({ result: `Copied from ${src} to ${dest}` }))
