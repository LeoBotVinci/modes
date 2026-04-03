const optionsRaw = process.env.MODES_INPUT_TIMER_OPTIONS
let seconds = 5

if (optionsRaw) {
  try {
    const opts = JSON.parse(optionsRaw)
    seconds = parseFloat(opts.seconds) || 5
  } catch {}
}

// Also check direct env var fallback
if (!optionsRaw && process.env.MODES_INPUT_SECONDS) {
  seconds = parseFloat(process.env.MODES_INPUT_SECONDS) || 5
}

console.log(`Waiting ${seconds} seconds...`)

await new Promise(resolve => setTimeout(resolve, seconds * 1000))

console.log(`Wait complete`)
console.log(JSON.stringify({ result: `Waited ${seconds}s` }))
