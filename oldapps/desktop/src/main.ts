import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import path from 'node:path'

const getDevUrl = () => {
  const host = process.env.WEB_HOST || 'app.lvh.me'
  const port = process.env.WEB_PORT || '3000'
  return process.env.WEB_DEV_URL || `http://${host}:${port}`
}

const getFreePort = () =>
  new Promise<number>((resolve, reject) => {
    const server = createServer()
    server.listen(0, '127.0.0.1')
    server.on('listening', () => {
      const address = server.address()
      if (typeof address === 'object' && address) {
        const port = address.port
        server.close(() => resolve(port))
      } else {
        server.close(() => reject(new Error('Unable to determine free port')))
      }
    })
    server.on('error', reject)
  })

const getWebRoot = () => {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, 'dist-web')
  }
  return path.join(app.getAppPath(), 'dist-web')
}

const isSafeHttpUrl = (rawUrl: string) => {
  try {
    const parsed = new URL(rawUrl)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

let mainWindow: BrowserWindow | null = null

const createMainWindow = (targetUrl: string, allowedOrigins: Set<string>) => {
  console.log('[desktop] creating window', targetUrl)
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    show: false,
    webPreferences: {
      preload: path.join(app.getAppPath(), 'dist', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  })

  mainWindow.on('ready-to-show', () => {
    console.log('[desktop] ready-to-show')
    mainWindow?.show()
    mainWindow?.focus()
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  mainWindow.on('show', () => {
    const bounds = mainWindow?.getBounds()
    console.log('[desktop] window shown', bounds)
  })

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL) => {
    console.error('[desktop] did-fail-load', errorCode, errorDescription, validatedURL)
    if (mainWindow && !mainWindow.isVisible()) {
      console.error('[desktop] showing window after load failure')
      mainWindow.show()
      mainWindow.focus()
    }
  })

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[desktop] render-process-gone', details)
  })

  mainWindow.webContents.on('gpu-process-crashed', (_event, killed) => {
    console.error('[desktop] gpu-process-crashed', { killed })
  })

  mainWindow.webContents.on('will-navigate', (event, url) => {
    let origin = ''
    try {
      origin = new URL(url).origin
    } catch {
      event.preventDefault()
      return
    }

    if (!allowedOrigins.has(origin)) {
      event.preventDefault()
      if (isSafeHttpUrl(url)) {
        void shell.openExternal(url)
      }
    }
  })

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    let origin = ''
    try {
      origin = new URL(url).origin
    } catch {
      return { action: 'deny' }
    }

    if (allowedOrigins.has(origin)) {
      void mainWindow.loadURL(url)
    } else if (isSafeHttpUrl(url)) {
      void shell.openExternal(url)
    }
    return { action: 'deny' }
  })

  console.log('[desktop] loadURL', targetUrl)
  void mainWindow.loadURL(targetUrl).then(() => {
    console.log('[desktop] loadURL resolved', targetUrl)
  })

  console.log('[desktop] windows', BrowserWindow.getAllWindows().length)

  return mainWindow
}

const startNextServer = async () => {
  const port = await getFreePort()
  const webRoot = getWebRoot()
  const serverPath = path.join(webRoot, 'server.js')

  const child = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      NODE_ENV: 'production',
      PORT: String(port)
    },
    cwd: webRoot,
    stdio: 'inherit'
  })

  return { child, port }
}

const registerIpc = () => {
  ipcMain.handle('open-external', async (_event, url: string) => {
    if (!isSafeHttpUrl(url)) {
      return false
    }
    await shell.openExternal(url)
    return true
  })
}

let serverProcess: ReturnType<typeof spawn> | null = null

const boot = async () => {
  console.log('[desktop] boot', { packaged: app.isPackaged, dev: process.env.ELECTRON_DEV })
  const isDev = process.env.ELECTRON_DEV === '1' || !app.isPackaged
  const allowedOrigins = new Set<string>()
  let targetUrl = getDevUrl()

  if (isDev) {
    targetUrl = getDevUrl()
    allowedOrigins.add(new URL(targetUrl).origin)
  } else {
    const { child, port } = await startNextServer()
    serverProcess = child
    targetUrl = `http://127.0.0.1:${port}`
    allowedOrigins.add(new URL(targetUrl).origin)
    allowedOrigins.add(`http://localhost:${port}`)
  }

  registerIpc()
  createMainWindow(targetUrl, allowedOrigins)
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    void boot()
  }
})

app.on('before-quit', () => {
  if (serverProcess) {
    serverProcess.kill()
    serverProcess = null
  }
})

app.whenReady().then(() => {
  console.log('[desktop] app ready')
  void boot()
})

process.on('uncaughtException', (error) => {
  console.error('Uncaught exception in main process', error)
})

process.on('unhandledRejection', (error) => {
  console.error('Unhandled rejection in main process', error)
})
