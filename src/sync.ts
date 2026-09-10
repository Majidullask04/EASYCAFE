import { Order, MenuItem, Ingredient, AppSettings } from './types'

export type RealTimeEvent =
  | { type: 'ORDER_CREATED'; order: Order }
  | { type: 'ORDER_STATUS_CHANGED'; orderId: string; status: Order['status'] }
  | { type: 'MENU_UPDATED'; items: MenuItem[] }
  | { type: 'INVENTORY_UPDATED'; ingredients: Ingredient[] }
  | { type: 'SETTINGS_UPDATED'; settings: AppSettings }

type Listener = (event: RealTimeEvent) => void

class RealTimeSync {
  private channel: BroadcastChannel | null = null
  private listeners: Set<Listener> = new Set()

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.channel = new BroadcastChannel('easycafe_realtime')
      this.channel.onmessage = (msg) => {
        if (msg.data && msg.data.type) {
          this.emitLocal(msg.data as RealTimeEvent)
        }
      }
    }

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
  }

  broadcast(event: RealTimeEvent) {
    // 1. Post to broadcast channel
    if (this.channel) {
      try {
        this.channel.postMessage(event)
      } catch {
        // Fallback to storage
      }
    }

    // 2. Storage bridge for cross-origin or older browsers
    try {
      localStorage.setItem('easycafe_event_bridge', JSON.stringify({ ...event, _ts: Date.now() }))
    } catch {
      // Storage might be full or private mode
    }

    // 3. Emit locally
    this.emitLocal(event)
  }

  private emitLocal(event: RealTimeEvent) {
    this.listeners.forEach((fn) => fn(event))
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}

export const realTimeSync = new RealTimeSync()
