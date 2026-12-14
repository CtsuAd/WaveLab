import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const base=process.env.WAVELAB_URL||'http://127.0.0.1:8765'
const isStatic=process.env.WAVELAB_STATIC==='1'
const shots=process.env.WAVELAB_SHOTS||'../screenshots'
const browser=await chromium.launch({channel:process.env.WAVELAB_BROWSER||'chrome',headless:true})
const page=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true})
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning') errors.push(m.text())})
const requests=[]
page.on('request',r=>requests.push(r.url()))
page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url())})
page.setDefaultTimeout(base.startsWith('https:')?45000:15000)
const el=selector=>page.locator(selector)
const click=async name=>page.getByRole('button',{name,exact:true}).first().click()
const ready=async()=>{await el('.results[aria-busy=false] .metrics').waitFor();await page.waitForTimeout(240)}
const shot=async (name,fullPage=false)=>{
  await page.mouse.move(0,0)
  await page.waitForTimeout(210)
  assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1),'page overflow '+name)
  await page.screenshot({path:shots+'/'+name+'.png',fullPage})
}
const download=async (name,suffix)=>{
  const event=page.waitForEvent('download')
  await click(name)
  const d=await event
  assert(d.suggestedFilename().endsWith(suffix))
  assert.equal(await d.failure(),null)
}
try{
  await mkdir(shots,{recursive:true})
  await page.goto(base)
  await ready()
  await shot('signal-1366')
  assert.equal(await el('.metrics strong').first().innerText(),'1.33e-4')
  assert.equal(await el('.engine').innerText(),isStatic?'In browser':'Engine online')
  assert.equal(await el('.chart').count(),7)
  await download('Export CSV','.csv')
  await download('Export PNG','.png')
  await click('Expand / collapse')
  await el('.enlarged').waitFor()
  await page.keyboard.press('Escape')
  await el('.constellation .canvas').hover()
  await page.keyboard.down('Control')
  await page.mouse.wheel(0,-120)
  await page.keyboard.up('Control')
  await click('Reset zoom')
  await click('RX')
  await click('Compare')
  await click('QPSK')
  await el('#channel').selectOption('Rician')
  await el('#k_db').fill('3')
  await el('#n').fill('12')
  assert(!await el('#n').evaluate(n=>n.checkValidity()))
  await el('#n').fill('2000')
  await click('Run simulation');await ready()
  assert((await el('tbody').innerText()).includes('QPSK'))
  await click('Raw')
  await click('End comparison')
  await click('Reset');await ready()
  assert.equal(await el('#n').inputValue(),'32000')
  await page.setViewportSize({width:1920,height:1080})
  await shot('signal-1920')
  await shot('signal-full',true)
  await click('OFDM Lab');await ready()
  assert.match((await el('.bits .faded').innerText()).replace(/[,\s.]/g,''),/1835\/83200/)
  await el('#fft').selectOption('128');await el('#cp').fill('12')
  await click('Run simulation');await ready()
  await click('Raw');await click('EQ')
  await shot('ofdm',true)
  await page.setViewportSize({width:1440,height:950})
  await click('Adaptive');await ready()
  await el('#delay').fill('1')
  await click('Run simulation');await ready()
  assert.equal(await el('tbody tr').count(),7)
  assert.match(await el('tbody tr.focus').innerText(),/3\.38e-3/)
  await shot('adaptive',true)
  await click('Experiments')
  for(let i=0;i<6;i++){
    await el('.studies button').nth(i).click()
    await el('.study img[src$="e'+(i+1)+'.png"]').waitFor()
    await el('.study img').evaluate(im=>im.decode())
    assert(await el('.study img').evaluate(im=>im.naturalWidth>900))
  }
  for (const [index,suffix] of ['e6.csv','e6.csv','e6.png'].entries()) {
    const event = page.waitForEvent('download')
    await el('.study a[download]').nth(index).click()
    const d = await event
    assert.equal(d.suggestedFilename(),suffix)
    assert.equal(await d.failure(),null)
  }
  await shot('experiments')
  await click('Theory')
  await el('.katex').first().waitFor()
  assert.equal(await el('.katex').count(),6)
  await click('中文')
  await click('信号实验室');await ready()
  await page.setViewportSize({width:1093,height:615})
  await shot('signal-zoom',true)
  await page.setViewportSize({width:390,height:844})
  await shot('mobile',true)
  await click('EN')
  if(!isStatic) {
  // Simulate a controlled API rejection after checking the real engine.

  await page.route('**/api/run',async route=>{
    await new Promise(resolve=>setTimeout(resolve,500))
    await route.fulfill({status:200,contentType:'application/json',body:'invalid response'})
  })
  await click('Run simulation')
  await el('progress').waitFor()
  await el('[role=alert]').waitFor()
  await page.unroute('**/api/run')
  await click('Run simulation');await ready()
  assert.equal(await el('[role=alert]').count(),0)
  } else {
    assert.equal(requests.filter(s=>s.includes('/api/')).length,0,'No server requests expected')
    assert(requests.some(s=>s.includes('/WaveLab/assets/worker-')))
    await el('#db').fill('9')
    await click('Run simulation');await ready()
    assert.notEqual(await el('.metrics strong').first().innerText(),'1.33e-4')
    await click('OFDM Lab');await ready()
    await shot('mobile-ofdm',true)
    await click('Adaptive');await ready()
    await shot('mobile-adaptive',true)
    for(const width of [320,360,390,414,730,731,780,1024,1280]) {
      await page.setViewportSize({width,height:900})
      await page.waitForTimeout(100)
      assert(await page.evaluate(()=>{
        const nav=document.querySelector('nav')
        return nav.scrollWidth<=nav.clientWidth+1 && document.body.scrollWidth<=innerWidth+1 &&
          Array.from(nav.querySelectorAll('button')).every(b=>b.scrollWidth<=b.clientWidth+1)
      }),'navigation overflow at '+width)
    }
  }
  assert.deepEqual(errors,[])
  console.log('Passed · signal, OFDM, adaptive, 6 studies, theory, locale, validation, reset, comparison, PNG, CSV and 5 viewport sizes. No console errors or warnings.')
}finally{console.log(errors);await browser.close()}
