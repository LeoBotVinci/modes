import { copyFileSync, existsSync, mkdirSync } from 'fs'
import { join, resolve, basename } from 'path'

const filesRaw = process.env.MODES_INPUT_FILES
const destination = process.env.MODES_INPUT_DESTINATION

if (!filesRaw || filesRaw === '""' || filesRaw === '[]') {
  console.log(JSON.stringify({ result: 'No files to copy' }))
  process.exit(0)
}

if (!destination) {
  console.error('Missing destination — connect a Folder node to the output')
  process.exit(1)
}

let filesToCopy = []
try {
  const parsed = JSON.parse(filesRaw)
  filesToCopy = Array.isArray(parsed) ? parsed : []
} catch {
  console.error('Invalid JSON in MODES_INPUT_FILES')
  process.exit(1)
}

const dest = resolve(destination)
if (!existsSync(dest)) {
  mkdirSync(dest, { recursive: true })
}

filesToCopy = filesToCopy.filter(f => existsSync(f))

for (const filePath of filesToCopy) {
  const name = basename(filePath)
  copyFileSync(filePath, join(dest, name))
  console.log(`Copied: ${name}`)
}

console.log(JSON.stringify({
  result: `Copied ${filesToCopy.length} files to ${dest}`
}))
