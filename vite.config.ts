import { defineConfig, Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import os from 'os'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DB_FILE = path.resolve(__dirname, '.easycafe_db.json')

function getLocalLanIp() {
  const nets = os.networkInterfaces()
  // Priority order: Wi-Fi (en0 on Mac, wlan0 on Linux), then any non-internal IPv4
  const priorityInterfaces = ['en0', 'wlan0', 'wi-fi', 'eth0', 'en1']
  
  for (const preferred of priorityInterfaces) {
    for (const name of Object.keys(nets)) {
      if (name.toLowerCase().includes(preferred)) {
        for (const net of nets[name] || []) {
          if (net.family === 'IPv4' && !net.internal && net.address !== '127.0.0.1') {
            return net.address
          }
        }
      }
    }
  }

  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && net.address !== '127.0.0.1') {
        return net.address
      }
    }
  }
  return '127.0.0.1'
}

function getAllLanIps() {
  const ips: { name: string; ip: string }[] = []
  const nets = os.networkInterfaces()
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push({ name, ip: net.address })
      }
    }
  }
  return ips
}

let serverState: any = null

function loadState() {
  if (serverState) return serverState
  if (fs.existsSync(DB_FILE)) {
    try {
      serverState = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'))
      if (serverState && Array.isArray(serverState.orders) && Array.isArray(serverState.tables)) {
        return serverState
      }
    } catch (e) {
      console.warn('[EasyCafe Server] Could not read .easycafe_db.json')
    }
  }

  serverState = {
    orders: [],
    menuItems: [],
    tables: [],
    ingredients: [],
    settings: null,
    updatedAt: Date.now(),
  }
  return serverState
}

function saveState(state: any) {
  serverState = state
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf-8')
  } catch (e) {
    console.error('[EasyCafe Server] Failed to save .easycafe_db.json:', e)
  }
}

function handleServerEvent(event: any) {
  const state = loadState()
  if (event.type === 'ORDER_CREATED' && event.order) {
    const existingIndex = (state.orders || []).findIndex((o: any) => o.id === event.order.id)
    if (existingIndex >= 0) {
      state.orders[existingIndex] = event.order
    } else {
      state.orders = [event.order, ...(state.orders || [])]
    }
    // Update table
    if (state.tables && event.order.table) {
      state.tables = state.tables.map((t: any) => {
        if (t.name.toLowerCase() === event.order.table.toLowerCase()) {
          return {
            ...t,
            status: 'Occupied',
            activeOrderId: event.order.id,
            activeTotal: event.order.total,
          }
        }
        return t
      })
    }
  } else if (event.type === 'ORDER_STATUS_CHANGED') {
    if (state.orders) {
      state.orders = state.orders.map((o: any) =>
        o.id === event.orderId ? { ...o, status: event.status } : o
      )
    }
    if ((event.status === 'Completed' || event.status === 'Cancelled') && state.tables) {
      state.tables = state.tables.map((t: any) =>
        t.activeOrderId === event.orderId
          ? { ...t, status: 'Available', activeOrderId: undefined, activeTotal: undefined }
          : t
      )
    }
  } else if (event.type === 'MENU_UPDATED') {
    state.menuItems = event.items
  } else if (event.type === 'INVENTORY_UPDATED') {
    state.ingredients = event.ingredients
  } else if (event.type === 'SETTINGS_UPDATED') {
    state.settings = event.settings
  }
  state.updatedAt = Date.now()
  saveState(state)
}

function easyCafeRealTimePlugin(): Plugin {
  const sseClients = new Set<any>()

  function broadcastSSE(event: any) {
    const payload = `data: ${JSON.stringify(event)}\n\n`
    for (const client of sseClients) {
      try {
        client.write(payload)
      } catch {
        sseClients.delete(client)
      }
    }
  }

  return {
    name: 'easycafe-realtime-plugin',
    configureServer(server) {
      // Keep-alive heartbeat ping every 15s to keep mobile connections open
      const timer = setInterval(() => {
        for (const client of sseClients) {
          try {
            client.write(`: ping\n\n`)
          } catch {
            sseClients.delete(client)
          }
        }
      }, 15000)
      if (timer.unref) timer.unref()

      server.middlewares.use((req, res, next) => {
        // Universal CORS for any client on local network
        res.setHeader('Access-Control-Allow-Origin', '*')
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')

        if (req.method === 'OPTIONS') {
          res.statusCode = 204
          res.end()
          return
        }

        const rawUrl = req.url || '/'
        const pathname = rawUrl.split('?')[0]

        // 1. Network IP Discovery for dynamic QR stand generation
        if (pathname === '/api/network-ip' && req.method === 'GET') {
          const ip = getLocalLanIp()
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              ip,
              port: 5173,
              url: `http://${ip}:5173`,
              allIps: getAllLanIps(),
            })
          )
          return
        }

        // 2. Real-Time Server-Sent Events (SSE) Stream
        if (pathname === '/api/sync/events' && req.method === 'GET') {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*',
          })
          res.write(
            `data: ${JSON.stringify({
              type: 'CONNECTED',
              serverTime: Date.now(),
              activeClients: sseClients.size + 1,
            })}\n\n`
          )
          sseClients.add(res)
          req.on('close', () => {
            sseClients.delete(res)
          })
          return
        }

        // 3. Centralized State Fetch (for initial page load on mobile/desktop)
        if (pathname === '/api/sync/state' && req.method === 'GET') {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(loadState()))
          return
        }

        // 4. Ingest and Broadcast Real-Time Events (Order placed, Status advanced, Menu changed)
        if (pathname === '/api/sync/event' && req.method === 'POST') {
          let body = ''
          req.on('data', (chunk) => {
            body += chunk
          })
          req.on('end', () => {
            try {
              const event = JSON.parse(body)
              handleServerEvent(event)
              broadcastSSE(event)
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ success: true, timestamp: Date.now() }))
            } catch (err: any) {
              res.statusCode = 400
              res.end(JSON.stringify({ error: err.message }))
            }
          })
          return
        }

        // 5. Reset to Seed Demo Data
        if (pathname === '/api/sync/reset' && req.method === 'POST') {
          if (fs.existsSync(DB_FILE)) {
            try {
              fs.unlinkSync(DB_FILE)
            } catch (e) {}
          }
          serverState = null
          const fresh = loadState()
          broadcastSSE({ type: 'STATE_RESET', state: fresh })
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ success: true }))
          return
        }

        next()
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), easyCafeRealTimePlugin()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
  },
})
