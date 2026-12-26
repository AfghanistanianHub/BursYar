import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { createScholarshipCatalog } from '../engine/deterministic.js'

// The policy gates isolated dependency checks only. No model or student inputs.
export function inspectPolicy(policy) {
  const result = {}
  for (const [name, mode] of Object.entries(policy)) {
    if (mode === 'disabled') {
      result[name] = 'disabled'
      continue
    }
    try {
      if (name === 'ocr') {
        const root = new URL('../public/ocr/', import.meta.url)
        const { files } = JSON.parse(
          readFileSync(new URL('manifest.json', root)),
        )
        if (
          !files.length ||
          !['eng', 'fas', 'pus'].every((l) =>
            files.some((f) => f.path === 'lang/' + l + '.traineddata.gz'),
          )
        )
          throw Error()
        for (const file of files) {
          if (!/^(lang\/)?[\w.-]+$/.test(file.path)) throw Error()
          const bytes = readFileSync(new URL(file.path, root))
          if (createHash('sha256').update(bytes).digest('hex') !== file.sha256)
            throw Error()
        }
      } else if (name === 'extraction') {
        if (
          !readFileSync(
            import.meta
              .resolve('pdfjs-dist/build/pdf.worker.mjs')
              .replace('file://', ''),
          ).length
        )
          throw Error()
      } else if (name === 'model') createScholarshipCatalog([])
      else throw Error()
      result[name] = 'ready'
    } catch {
      result[name] = 'error'
    }
  }
  return result
}
