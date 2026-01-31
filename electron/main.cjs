const { app, BrowserWindow } = require('electron')
const path = require('path')
const { spawn } = require('child_process')
const http = require('http')

let mainWindow
let backendProcess

const isDev = !app.isPackaged
const PORT = 8080

function getBinaryPath() {
  if (isDev) {
    // In dev, we assume the binary is built at backend/main
    return path.join(__dirname, '../backend/main')
  }
  // In production, the binary is unpacked
  const ext = process.platform === 'win32' ? '.exe' : ''
  // electron-builder copies extraResources to Contents/Resources/
  // We will configure it to put the binary in 'bin'
  return path.join(process.resourcesPath, 'bin', 'llm-api-manager' + ext)
}

function startBackend() {
  const binaryPath = getBinaryPath()
  console.log('Starting backend from:', binaryPath)

  // Set CWD to resources path so it can find 'dist' folder
  const cwd = isDev ? path.join(__dirname, '..') : process.resourcesPath

  backendProcess = spawn(binaryPath, [], {
    cwd: cwd,
    env: { 
      ...process.env, 
      SERVER_PORT: PORT.toString(), 
      ENVIRONMENT: 'production',
      // Ensure this matches the Go backend's UserConfigDir logic
      // macOS: ~/Library/Application Support/llm-api-manager/llm-api.db
      DB_PATH: path.join(app.getPath('appData'), 'llm-api-manager', 'llm-api.db') 
    } 
  })

  backendProcess.stdout.on('data', (data) => {
    console.log(`Backend: ${data}`)
  })

  backendProcess.stderr.on('data', (data) => {
    console.error(`Backend Error: ${data}`)
  })

  backendProcess.on('close', (code) => {
    console.log(`Backend exited with code ${code}`)
  })
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    title: "LLM API Manager",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  // Wait for backend to be ready
  const checkServer = () => {
    http.get(`http://localhost:${PORT}/health`, (res) => {
      if (res.statusCode === 200) {
        if (isDev) {
           // In dev, load Vite server
           mainWindow.loadURL('http://localhost:5173')
        } else {
           // In prod, load Go server (which serves dist)
           mainWindow.loadURL(`http://localhost:${PORT}`)
        }
      }
    }).on('error', () => {
      setTimeout(checkServer, 500)
    })
  }

  checkServer()
}

app.whenReady().then(() => {
  startBackend()
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  if (backendProcess) {
    backendProcess.kill()
  }
})
