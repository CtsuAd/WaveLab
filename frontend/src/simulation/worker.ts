import {simulate} from './run.ts'
import type {Params} from '../model'

self.onmessage = ({data}: MessageEvent<Params>) => {
  try {
    self.postMessage({result:simulate(data)})
  } catch (error) {
    self.postMessage({error:String(error)})
  }
}
