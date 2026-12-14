// Publish only the static application and the six public, archived studies.
// Invoked by npm run build:pages after Vite has prepared a fresh output folder.
import {copyFile, mkdir, readFile, writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const here = fileURLToPath(new URL('.',import.meta.url))
const out = join(here,'pages')
const source = join(here,'..','results')
const index = await readFile(join(out,'index.html'),'utf8')
if (/\b(?:src|href)="\//.test(index)) throw new Error('Use a relative Vite base for GitHub Pages')
for (const dir of ['data','figures','summaries']) {
  await mkdir(join(out,'results',dir),{recursive:true})
  for (let i=1;i<=6;i++) {
    const path = join(dir,'e'+i+(dir==='figures'?'.png':'.csv'))
    await copyFile(join(source,path),join(out,'results',path))
  }
}
await copyFile(join(source,'manifest.json'),join(out,'results','manifest.json'))
await copyFile(join(here,'THIRD_PARTY_NOTICES.txt'),join(out,'THIRD_PARTY_NOTICES.txt'))
await writeFile(join(out,'.nojekyll'),'')
console.log('Static WaveLab ready in frontend/pages. Six studies and notices included.')
