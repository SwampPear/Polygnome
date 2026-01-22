import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendRoot = path.resolve(__dirname, '../../frontend')

const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'

const isPortAvailable = (port) =>
  new Promise((resolve) => {
    const server = createServer()
    server.once('error', () => resolve(false))
    server.once('listening', () => {
      server.close(() => resolve(true))
    })
    server.listen(port, '127.0.0.1')
  })

const findPort = async (startPort) => {
  for (let port = startPort; port < startPort + 20; port += 1) {
    // eslint-disable-next-line no-await-in-loop
    if (await isPortAvailable(port)) {
      return port
    }
  }
  throw new Error(`No free port found from ${startPort}`)
}

const main = async () => {
  const basePort = Number(process.env.WEB_PORT || 3000)
  const host = process.env.WEB_HOST || 'desktop.lvh.me'
  const port = await findPort(basePort)

  const env = {
    ...process.env,
    WEB_PORT: String(port),
    WEB_HOST: host
  }

  console.log(`Starting frontend on ${host}:${port}`)

  const webArgs = [
    '--prefix',
    frontendRoot,
    'run',
    'dev',
    '--',
    '-H',
    host,
    '-p',
    String(port)
  ]

  const web = spawn(npmCmd, webArgs, {
    env,
    stdio: 'inherit'
  })

  const electron = spawn(npmCmd, ['run', 'electron:dev'], {
    cwd: path.resolve(__dirname, '..'),
    env,
    stdio: 'inherit'
  })

  const shutdown = (signal) => {
    web.kill(signal)
    electron.kill(signal)
  }

  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))

  electron.on('exit', (code) => {
    if (web.exitCode === null) {
      web.kill('SIGTERM')
    }
    process.exit(code ?? 0)
  })
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
