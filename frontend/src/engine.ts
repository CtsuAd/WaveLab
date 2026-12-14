import type {Params,Run} from './model'

export const inBrowser = import.meta.env.MODE === 'pages'

// A page switch aborts both the network request and the CPU work in a worker.
// A fresh worker per run also releases large intermediate buffers on mobile.
function runBrowser(params: Params, signal: AbortSignal): Promise<Run> {
  return new Promise((resolve,reject) => {
    const worker = new Worker(new URL('./simulation/worker.ts',import.meta.url),{type:'module'})
    const stop = () => {
      signal.removeEventListener('abort',cancel)
      worker.terminate()
    }
    const cancel = () => {
      stop()
      reject(new DOMException('Cancelled','AbortError'))
    }
    signal.addEventListener('abort', cancel, {once:true})
    worker.onmessage = ({data}) => {
      stop()
      if (data.error) reject(new Error(data.error))
      else resolve(data.result)
    }
    worker.onerror = event => {
      stop()
      reject(new Error(event.message || 'Could not load the browser simulator'))
    }
    worker.postMessage(params)
  })
}

export async function run(params: Params, signal: AbortSignal): Promise<Run> {
  if (inBrowser) return runBrowser(params,signal)
  const response = await fetch('./api/run',{
    method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify(params)
  })
  if (!response.ok) {
    const e = await response.json()
    throw new Error(e.detail?.[0]?.msg||String(response.status))
  }
  return response.json()
}
