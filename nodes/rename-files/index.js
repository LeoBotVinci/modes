import { renameSync, copyFileSync, unlinkSync, existsSync, mkdirSync } from 'fs'
import { join, resolve, basename, extname } from 'path'

const filesRaw = process.env.MODES_INPUT_FILES
const destination = process.env.MODES_INPUT_DESTINATION
const optionsRaw = process.env.MODES_INPUT_RENAME_OPTIONS

if (!filesRaw) {
  console.error('Missing MODES_INPUT_FILES — connect a Folder node to the input')
  process.exit(1)
}

if (!destination) {
  console.error('Missing destination — connect a Folder node to the output')
  process.exit(1)
}

let filesToRename = []
try {
  filesToRename = JSON.parse(filesRaw)
  if (!Array.isArray(filesToRename)) filesToRename = []
} catch {
  console.error('Invalid JSON in MODES_INPUT_FILES')
  process.exit(1)
}

let options = {}
try {
  if (optionsRaw) options = JSON.parse(optionsRaw)
} catch {
  console.error('Invalid JSON in MODES_INPUT_RENAME_OPTIONS')
  process.exit(1)
}

const dest = resolve(destination)
if (!existsSync(dest)) {
  mkdirSync(dest, { recursive: true })
}

const {
  numbering = 'none',
  numberStart = 1,
  numberPad = 3,
  prefix = '',
  suffix = '',
  findText = '',
  replaceText = '',
  changeCase = 'none',
  removeText = '',
  separator = '_',
} = options

filesToRename = filesToRename.filter(f => existsSync(f))

let count = 0
for (let i = 0; i < filesToRename.length; i++) {
  const filePath = filesToRename[i]
  const ext = extname(filePath)
  let name = basename(filePath, ext)

  // 1. Remove text
  if (removeText) {
    name = name.split(removeText).join('')
  }

  // 2. Find & Replace
  if (findText) {
    name = name.split(findText).join(replaceText)
  }

  // 3. Change case
  if (changeCase === 'lower') name = name.toLowerCase()
  else if (changeCase === 'upper') name = name.toUpperCase()
  else if (changeCase === 'title') {
    name = name.replace(/\w\S*/g, t => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase())
  }

  // 4. Prefix
  if (prefix) {
    name = prefix + separator + name
  }

  // 5. Suffix
  if (suffix) {
    name = name + separator + suffix
  }

  // 6. Numbering
  if (numbering === 'prefix') {
    const num = String(numberStart + i).padStart(numberPad, '0')
    name = num + separator + name
  } else if (numbering === 'suffix') {
    const num = String(numberStart + i).padStart(numberPad, '0')
    name = name + separator + num
  } else if (numbering === 'replace') {
    const num = String(numberStart + i).padStart(numberPad, '0')
    name = num
  }

  const newFileName = name + ext
  const destPath = join(dest, newFileName)

  // Move: copy to destination then remove original
  copyFileSync(filePath, destPath)
  unlinkSync(filePath)
  console.log(`${basename(filePath)} → ${newFileName}`)
  count++
}

console.log(JSON.stringify({
  result: `Renamed and moved ${count} files to ${dest}`
}))
