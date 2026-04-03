import puppeteer from 'puppeteer'

const optionsRaw = process.env.MODES_INPUT_URL_OPTIONS
if (!optionsRaw) {
  console.error('No URL options configured — set a URL in the node')
  process.exit(1)
}

let opts
try { opts = JSON.parse(optionsRaw) } catch {
  console.error('Invalid URL options JSON')
  process.exit(1)
}

const url = opts.url
if (!url) {
  console.error('No URL specified')
  process.exit(1)
}

const clickMode = opts.clickMode || 'none'
const delayMs = (parseFloat(opts.delay) || 2) * 1000
const keepOpen = opts.keepOpen === true || opts.keepOpen === 'true'

try {
  console.log(`Opening ${url}...`)
  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    args: ['--start-maximized']
  })

  const page = (await browser.pages())[0] || await browser.newPage()
  await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 })
  console.log(`Page loaded, waiting ${opts.delay || 2}s before action...`)

  await new Promise(r => setTimeout(r, delayMs))

  if (clickMode === 'coordinates') {
    const x = parseInt(opts.clickX) || 0
    const y = parseInt(opts.clickY) || 0
    console.log(`Clicking coordinates (${x}, ${y})`)
    await page.mouse.click(x, y)
  } else if (clickMode === 'selector') {
    const selector = opts.selector || ''
    if (selector) {
      console.log(`Clicking selector: ${selector}`)
      await page.waitForSelector(selector, { timeout: 10000 })
      await page.click(selector)
    } else {
      console.log('No selector specified, skipping click')
    }
  } else {
    console.log('No click action configured')
  }

  // Small delay after click to let page react
  await new Promise(r => setTimeout(r, 500))

  const title = await page.title()
  console.log(`Page title: ${title}`)

  if (!keepOpen) {
    await browser.close()
    console.log('Browser closed')
  } else {
    console.log('Browser left open')
    // Disconnect without closing so Chrome stays open
    browser.disconnect()
  }

  console.log(JSON.stringify({ result: `Opened ${url}`, title }))
} catch (err) {
  console.error(`Browser error: ${err.message}`)
  process.exit(1)
}
