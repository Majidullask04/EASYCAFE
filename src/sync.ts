import { Order, MenuItem, Ingredient, AppSettings, TableInfo } from './types'

export type RealTimeEvent =
  | { type: 'ORDER_CREATED'; order: Order }
  | { type: 'ORDER_STATUS_CHANGED'; orderId: string; status: Order['status'] }
  | { type: 'MENU_UPDATED'; items: MenuItem[] }
  | { type: 'INVENTORY_UPDATED'; ingredients: Ingredient[] }
  | { type: 'SETTINGS_UPDATED'; settings: AppSettings }
  | { type: 'TABLES_UPDATED'; tables: TableInfo[] }
  | { type: 'STATE_RESET'; state: any }

type Listener = (event: RealTimeEvent) => void

class RealTimeSync {
  private channel: BroadcastChannel | null = null
  private listeners: Set<Listener> = new Set()
  private eventSource: EventSource | null = null
  private isConnectedToNetwork: boolean = false

  constructor() {
    // 1. Same-device tab sync via BroadcastChannel
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.channel = new BroadcastChannel('easycafe_realtime')
        this.channel.onmessage = (msg) => {
          if (msg.data && msg.data.type) {
            this.emitLocal(msg.data as RealTimeEvent)
          }
        }
      } catch (e) {
        console.warn('[Sync] BroadcastChannel error:', e)
      }
    }

    // 2. Storage bridge for cross-origin or older browsers on same device
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === 'easycafe_event_bridge' && e.newValue) {
          try {
            const data = JSON.parse(e.newValue)
            this.emitLocal(data)
          } catch {
            // Ignore parse errors
          }
        }
      })
    }

    // 3. Real cross-device network sync over Server-Sent Events (SSE)
    this.connectNetworkStream()
  }

  private connectNetworkStream() {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return

    try {
      if (this.eventSource) {
        this.eventSource.close()
      }

      this.eventSource = new EventSource('/api/sync/events')

      this.eventSource.onopen = () => {
        this.isConnectedToNetwork = true
      }

      this.eventSource.onmessage = (msg) => {
        try {
          if (!msg.data) return
          const event = JSON.parse(msg.data)
          if (event && event.type && event.type !== 'CONNECTED' && event.type !== 'PING') {
            this.emitLocal(event as RealTimeEvent)
          }
        } catch {
          // ignore heartbeat parse errors
        }
      }

      this.eventSource.onerror = () => {
        this.isConnectedToNetwork = false
        // EventSource will automatically retry in the background
      }
    } catch (err) {
      console.warn('[Sync] Could not open network event stream:', err)
    }
  }

  broadcast(event: RealTimeEvent) {
    // 1. Emit locally immediately (zero-latency UI update for sender)
    this.emitLocal(event)

    // 2. Post to broadcast channel for same-device tabs
    if (this.channel) {
      try {
        this.channel.postMessage(event)
      } catch {
        // Fallback to storage
      }
    }

    // 3. Storage bridge for same-device fallback
    try {
      localStorage.setItem('easycafe_event_bridge', JSON.stringify({ ...event, _ts: Date.now() }))
    } catch {
      // Storage might be full or private mode
    }

    // 4. CROSS-DEVICE NETWORK BROADCAST:
    // Sends the order/event to the central cafe server over LAN Wi-Fi
    // which instantly relays to desktop dashboard and kitchen screens!
    if (typeof window !== 'undefined') {
      fetch('/api/sync/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(event),
      }).catch((err) => {
        console.warn('[Sync] Network broadcast failed (offline or standalone):', err)
      })
    }
  }

  async fetchServerState(): Promise<any | null> {
    if (typeof window === 'undefined') return null
    try {
      const res = await fetch('/api/sync/state')
      if (res.ok) {
        return await res.json()
      }
    } catch {
      // Offline fallback
    }
    return null
  }

  async fetchNetworkIp(): Promise<{ ip: string; port: number; url: string; allIps?: any[] } | null> {
    if (typeof window === 'undefined') return null
    try {
      const res = await fetch('/api/network-ip')
      if (res.ok) {
        return await res.json()
      }
    } catch {
      // Offline fallback
    }
    return null
  }

  emitLocal(event: RealTimeEvent) {
    this.listeners.forEach((fn) => {
      try {
        fn(event)
      } catch (err) {
        console.error('[Sync] Listener error:', err)
      }
    })
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}

export const realTimeSync = new RealTimeSync()

