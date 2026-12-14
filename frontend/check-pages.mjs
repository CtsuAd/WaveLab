// Serve the built files at a non-root path, like a GitHub Pages project.
// --live uses the public URL and follows the portfolio link. No API is started.
import {createServer} from 'node:http'
import {fileURLToPath} from 'node:url'
import {join,resolve,extname} from 'node:path'
import {readFile,stat,mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const here = fileURLToPath(new URL('.',import.meta.url))
const live = process.argv.includes('--live')
const home = process.argv.includes('--portfolio')
const logDir = resolve(here,'../.work',live?'public-check':'static-check')
await mkdir(logDir,{recursive:true})
const repo = 'https://github.com/CtsuAd/WaveLab'
const site = 'https://ctsuad.github.io/WaveLab/'
const root = 'https://ctsuad.github.io/'
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css',
  '.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.csv':'text/csv',
  '.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.txt':'text/plain'}
let base=root
let server
if (!live) {
  server = createServer(async (req,res)=>{
    try {
      const url = new URL(req.url,'http://localhost')
      const path = url.pathname.replace(/\/$/,'/index.html')
      const parent = path.startsWith('/WaveLab/')?'pages':'../.work/portfolio'
      if (parent!=='pages' && !['/index.html','/echofree-preview.png'].includes(path)) throw Error()
      const file = join(here,parent,path.replace(/^\/WaveLab\//,''))
      const type = types[extname(file)]
      if(!type || !(await stat(file)).isFile()) throw Error()
      res.writeHead(200,{'Content-Type':type})
      res.end(await readFile(file))
    } catch {res.writeHead(404);res.end()}
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  base='http://127.0.0.1:'+server.address().port+'/'
}
process.env.WAVELAB_URL=base+'WaveLab/'
process.env.WAVELAB_STATIC='1'
process.env.WAVELAB_SHOTS=logDir
try {
  if (home) {
    const browser = await chromium.launch({channel:process.env.WAVELAB_BROWSER||'chrome',headless:true})
    try {
      const page=await browser.newPage()
      page.setDefaultTimeout(live?45000:12500)
      const errors=[]
      const notices=new Set()
      const record=(url,message)=>{
        // Chromium probes the host's implicit icon even when the portfolio
        // declares none. Keep that diagnostic separate from lab resources.
        if (live && url===root+'favicon.ico' && /\b404\b/.test(message)) {
          notices.add('Portfolio only: HTTP 404 for '+url)
          return
        }
        errors.push(url+' '+message)
      }
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(m.type()==='error')record(m.location().url,m.text())})
      page.on('response',r=>{if(r.status()>=400)record(r.url(),'HTTP '+r.status())})
      if (!live) {
        // Verify the actual href before redirecting the click to a local mirror.
        await page.route(site, route=>route.fulfill({status:302,headers:{location:base+'WaveLab/'}}))
      }
      const focus=page.locator('#wavelab')
      for (const width of [320,360,390,414,780,781,1024,1440]) {
        await page.setViewportSize({width,height:width<780?850:980})
        if(width===320) await page.goto(base+'#wavelab',{waitUntil:'load'})
        await focus.waitFor()
        await page.evaluate(()=>window.scrollTo({top:document.querySelector('#wavelab').offsetTop-24,behavior:'instant'}))
        const entry=focus.getByRole('link',{name:'Open the signal lab',exact:false})
        assert.equal(await entry.getAttribute('href'),site)
        const title=focus.locator('h2 a')
        assert.equal(await title.getAttribute('href'),site)
        assert.equal(await focus.getByRole('link',{name:/Source/}).getAttribute('href'),repo)
        assert.equal(await page.locator('#echofree figure a').getAttribute('href'),root+'EchoFree/')
        assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1),'portfolio overflow '+width)
        await focus.getByText('Instant feedback').click()
        assert.match(await focus.locator('#plot').innerText(),/0\.0163%/)
        await focus.getByText('One slot late').click()
        assert.match(await focus.locator('#plot').innerText(),/0\.3716%/)
        if ([390,1440].includes(width)) {
          await page.screenshot({path:join(logDir,'portfolio-'+width+'.png')})
          for (const link of [title,entry]) {
            await link.click()
            await page.waitForURL(base+'WaveLab/')
            await page.locator('.results[aria-busy=false] .metrics').waitFor()
            assert.equal(await page.locator('.metrics strong').first().innerText(),'1.33e-4')
            assert.equal(await page.locator('.source').getAttribute('href'),repo)
            await page.getByRole('button',{name:'Adaptive',exact:true}).click()
            await page.locator('tbody tr.focus').waitFor()
            assert.equal(await page.locator('tbody tr').count(),7)
            await page.goto(base+'#wavelab',{waitUntil:'load'})
          }
        }
      }
      for (const notice of notices) console.warn(notice)
      assert.deepEqual(errors,[])
      console.log('Portfolio links, chart switching and 8 widths passed. Launched the lab via both title and link at 390 and 1440 px.')
    } finally { await browser.close() }
  }
  await import('./verify.mjs')
} finally {
  server?.close()
  server?.closeAllConnections()
}
