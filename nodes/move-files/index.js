import { renameSync, existsSync, mkdirSync } from 'fs'
import { join, resolve, basename } from 'path'

const filesRaw = process.env.MODES_INPUT_FILES
const destination = process.env.MODES_INPUT_DESTINATION

if (!filesRaw || filesRaw === '""' || filesRaw === '[]') {
  console.log(JSON.stringify({ result: 'No files to move' }))
  process.exit(0)
}

if (!destination) {
  console.error('Missing destination — connect a Folder node to the output')
  process.exit(1)
}

let filesToMove = []
try {
  const parsed = JSON.parse(filesRaw)
  filesToMove = Array.isArray(parsed) ? parsed : []
} catch {
  console.error('Invalid JSON in MODES_INPUT_FILES')
  process.exit(1)
}

const dest = resolve(destination)
if (!existsSync(dest)) {
  mkdirSync(dest, { recursive: true })
}

filesToMove = filesToMove.filter(f => existsSync(f))

for (const filePath of filesToMove) {
  const name = basename(filePath)
  renameSync(filePath, join(dest, name))
  console.log(`Moved: ${name}`)
}

console.log(JSON.stringify({
  result: `Moved ${filesToMove.length} files to ${dest}`
}))
