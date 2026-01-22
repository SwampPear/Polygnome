import { cp, mkdir, rm, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const webRoot = path.resolve(__dirname, '../../frontend')
const desktopRoot = path.resolve(__dirname, '..')
const distWeb = path.join(desktopRoot, 'dist-web')

const exists = async (target) => {
  try {
    await stat(target)
    return true
  } catch {
    return false
  }
}

const copyDir = async (from, to) => {
  await mkdir(to, { recursive: true })
  await cp(from, to, { recursive: true })
}

const main = async () => {
  const standaloneRoot = path.join(webRoot, '.next', 'standalone')
  const staticRoot = path.join(webRoot, '.next', 'static')
  const publicRoot = path.join(webRoot, 'public')

  if (!(await exists(standaloneRoot))) {
    throw new Error('Missing Next standalone output. Ensure next.config.ts sets output: "standalone".')
  }

  await rm(distWeb, { recursive: true, force: true })
  await copyDir(standaloneRoot, distWeb)
  await copyDir(staticRoot, path.join(distWeb, '.next', 'static'))

  if (await exists(publicRoot)) {
    await copyDir(publicRoot, path.join(distWeb, 'public'))
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
