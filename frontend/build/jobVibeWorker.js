import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

export function jobVibeWorker() {
  return {
    name: 'jobvibe-offline-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      const worker = readFileSync(new URL('./service-worker.js', import.meta.url), 'utf8')
      const version = createHash('sha256').update(worker)
      for (const name of ['offline.html', 'offline.js', 'icon-192.png']) {
        version.update(readFileSync(new URL(`../public/pwa/${name}`, import.meta.url)))
      }
      for (const name of Object.keys(bundle).sort()) {
        version.update(name)
        const artifact = bundle[name]
        version.update(artifact.type === 'chunk' ? artifact.code : artifact.source)
      }
      this.emitFile({
        type: 'asset',
        fileName: 'service-worker.js',
        source: worker.replace('__JOBVIBE_BUILD__', version.digest('hex').slice(0, 16)),
      })
    },
  }
}
