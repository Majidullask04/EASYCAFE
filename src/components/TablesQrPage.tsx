import React, { useState, useEffect } from 'react'
import QRCode from 'qrcode'
import {
  QrCode,
  Users,
  Printer,
  ExternalLink,
  CheckCircle,
  Coffee,
  Sparkles,
  Smartphone,
  Eye,
  X,
  Wifi,
  Radio,
  Copy,
  Download,
} from 'lucide-react'
import { TableInfo } from '../types'

interface TablesQrPageProps {
  tables: TableInfo[]
  onOpenCustomerMenuForTable: (table: string) => void
  cafeName: string
  currency: string
}

// Crisp Vector SVG QR Code generator component using standard QR matrix
export const RealQrCode: React.FC<{
  value: string
  size?: number
  className?: string
  colorDark?: string
  colorLight?: string
}> = ({
  value,
  size = 180,
  className = 'qr-svg',
  colorDark = '#0f172a',
  colorLight = '#ffffff',
}) => {
  const [svgContent, setSvgContent] = useState<string>('')

  useEffect(() => {
    let isMounted = true
    QRCode.toString(value, {
      type: 'svg',
      margin: 1,
      width: size,
      color: {
        dark: colorDark,
        light: colorLight,
      },
      errorCorrectionLevel: 'M',
    })
      .then((svg) => {
        if (isMounted) setSvgContent(svg)
      })
      .catch((err) => {
        console.error('QR code generation error:', err)
      })
    return () => {
      isMounted = false
    }
  }, [value, size, colorDark, colorLight])

  if (!svgContent) {
    return (
      <div
        style={{
          width: size,
          height: size,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#f8fafc',
          borderRadius: '8px',
        }}
        className="qr-loading-placeholder"
      >
        <span style={{ fontSize: '12px', color: '#64748b' }}>Generating QR...</span>
      </div>
    )
  }

  return (
    <div
      className={className}
      style={{ width: size, height: size, display: 'inline-flex' }}
      dangerouslySetInnerHTML={{ __html: svgContent }}
    />
  )
}

// Keep export alias for backwards compatibility
export const SvgQrCode = RealQrCode

export const TablesQrPage: React.FC<TablesQrPageProps> = ({
  tables,
  onOpenCustomerMenuForTable,
  cafeName,
  currency,
}) => {
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(tables[3] || tables[0])
  const [showPrintModal, setShowPrintModal] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  // Host configuration for mobile scanning vs local browser testing
  const detectedOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')

  // Auto-detect the actual Wi-Fi LAN IP dynamically from the server
  const [lanHost, setLanHost] = useState<string>(() => {
    if (!isLocalhost && typeof window !== 'undefined') return window.location.origin
    return 'http://10.27.46.45:5173'
  })

  useEffect(() => {
    fetch('/api/network-ip')
      .then((res) => res.json())
      .then((data) => {
        if (data && data.url) {
          setLanHost(data.url)
        }
      })
      .catch(() => {})
  }, [])

  const [hostMode, setHostMode] = useState<'network' | 'local' | 'custom'>(
    isLocalhost ? 'network' : 'local'
  )
  const [customHost, setCustomHost] = useState(lanHost)

  useEffect(() => {
    if (hostMode === 'network') {
      setCustomHost(lanHost)
    }
  }, [lanHost, hostMode])

  const activeBaseUrl =
    hostMode === 'local'
      ? detectedOrigin
      : hostMode === 'network'
      ? lanHost
      : customHost.trim() || detectedOrigin

  const qrUrl = selectedTable
    ? `${activeBaseUrl}?table=${encodeURIComponent(selectedTable.name)}`
    : activeBaseUrl

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(qrUrl)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    }
  }

  return (
    <div className="tables-qr-page">
      {/* Floor Plan & Overview */}
      <div className="tables-layout-grid">
        {/* Left: Table Cards Matrix */}
        <div className="tables-matrix-pane">
          <div className="matrix-header">
            <div>
              <h2>Cafe Floor Plan & Tables</h2>
              <span className="muted">
                Real-time synchronized contactless QR ordering · Live kitchen sync
              </span>
            </div>
            <div className="table-legend">
              <span className="legend-item">
                <span className="dot avail" /> Available
              </span>
              <span className="legend-item">
                <span className="dot occ" /> Occupied
              </span>
              <span className="legend-item">
                <span className="dot res" /> Reserved
              </span>
            </div>
          </div>

          <div className="tables-grid">
            {tables.map((table) => {
              const isSelected = selectedTable?.id === table.id
              return (
                <div
                  key={table.id}
                  className={`table-card ${table.status.toLowerCase()} ${
                    isSelected ? 'selected' : ''
                  }`}
                  onClick={() => setSelectedTable(table)}
                >
                  <div className="table-card-top">
                    <strong>{table.name}</strong>
                    <span className={`status-pill ${table.status.toLowerCase()}`}>
                      {table.status}
                    </span>
                  </div>

                  <div className="table-card-body">
                    <span className="table-seats">
                      <Users size={12} /> {table.seats} Seats
                    </span>
                    {table.activeOrderId && (
                      <div className="table-active-order">
                        <span className="order-id">{table.activeOrderId}</span>
                        <strong className="order-sum">
                          {currency}
                          {table.activeTotal}
                        </strong>
                      </div>
                    )}
                  </div>

                  <div className="table-card-footer">
                    <button
                      className="qr-quick-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        setSelectedTable(table)
                        setShowPrintModal(true)
                      }}
                    >
                      <QrCode size={13} /> QR Stand
                    </button>
                    <button
                      className="customer-launch-btn"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenCustomerMenuForTable(table.name)
                      }}
                      title="Open guest menu for this table"
                    >
                      <Smartphone size={13} /> Guest View
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right: Selected Table QR Inspector & Preview */}
        {selectedTable && (
          <div className="table-inspector-pane">
            <div className="panel inspector-card">
              <div className="inspector-header">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3>Table {selectedTable.name} QR Card</h3>
                    <span className="badge-live-pulse" style={{ fontSize: '11px', display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#ecfdf5', color: '#059669', padding: '2px 8px', borderRadius: '12px', fontWeight: 600 }}>
                      ● Live Sync
                    </span>
                  </div>
                  <span className="muted">{cafeName} · Real-time Contactless Ordering</span>
                </div>
                <span className={`pill ${selectedTable.status.toLowerCase()}`}>
                  {selectedTable.status}
                </span>
              </div>

              {/* Host Selector for Phone Scanning vs Localhost */}
              <div
                className="qr-host-selector"
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '10px 12px',
                  marginBottom: '14px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '8px',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#334155',
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <Wifi size={13} /> QR Scan Target URL:
                  </span>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      type="button"
                      onClick={() => setHostMode('network')}
                      style={{
                        padding: '2px 8px',
                        fontSize: '11px',
                        borderRadius: '6px',
                        border: '1px solid',
                        borderColor: hostMode === 'network' ? '#f59e0b' : '#cbd5e1',
                        background: hostMode === 'network' ? '#fef3c7' : '#ffffff',
                        color: hostMode === 'network' ? '#92400e' : '#475569',
                        fontWeight: hostMode === 'network' ? 700 : 500,
                        cursor: 'pointer',
                      }}
                      title="Scan with phone camera over local Wi-Fi"
                    >
                      Phone Wi-Fi (LAN)
                    </button>
                    <button
                      type="button"
                      onClick={() => setHostMode('local')}
                      style={{
                        padding: '2px 8px',
                        fontSize: '11px',
                        borderRadius: '6px',
                        border: '1px solid',
                        borderColor: hostMode === 'local' ? '#f59e0b' : '#cbd5e1',
                        background: hostMode === 'local' ? '#fef3c7' : '#ffffff',
                        color: hostMode === 'local' ? '#92400e' : '#475569',
                        fontWeight: hostMode === 'local' ? 700 : 500,
                        cursor: 'pointer',
                      }}
                      title="Test in current computer browser"
                    >
                      Localhost
                    </button>
                    <button
                      type="button"
                      onClick={() => setHostMode('custom')}
                      style={{
                        padding: '2px 8px',
                        fontSize: '11px',
                        borderRadius: '6px',
                        border: '1px solid',
                        borderColor: hostMode === 'custom' ? '#f59e0b' : '#cbd5e1',
                        background: hostMode === 'custom' ? '#fef3c7' : '#ffffff',
                        color: hostMode === 'custom' ? '#92400e' : '#475569',
                        fontWeight: hostMode === 'custom' ? 700 : 500,
                        cursor: 'pointer',
                      }}
                      title="Enter custom domain or ngrok"
                    >
                      Custom
                    </button>
                  </div>
                </div>

                {hostMode === 'custom' && (
                  <input
                    type="text"
                    value={customHost}
                    onChange={(e) => setCustomHost(e.target.value)}
                    placeholder="https://your-domain.com or http://192.168.1.x:5173"
                    style={{
                      width: '100%',
                      padding: '6px 10px',
                      fontSize: '12px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      marginTop: '4px',
                    }}
                  />
                )}

                <div
                  style={{
                    fontSize: '11px',
                    color: '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Radio size={11} className="spin-slow" color="#f59e0b" />
                  <span>
                    {hostMode === 'network'
                      ? `Camera scannable by any phone on same Wi-Fi (${lanHost})`
                      : hostMode === 'local'
                      ? 'Direct URL for browser tabs on this machine'
                      : 'Using custom domain for remote table scanning'}
                  </span>
                </div>
              </div>

              {/* Scannable Real Vector QR Code */}
              <div className="qr-preview-box">
                <RealQrCode value={qrUrl} size={180} />
                <div className="qr-scan-prompt">
                  <strong>Scan with Camera to Order</strong>
                  <span>Table {selectedTable.name} · {cafeName}</span>
                </div>
              </div>

              <div className="qr-details-list">
                <div className="detail-line">
                  <span>Direct QR Link:</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', maxWidth: '65%' }}>
                    <a
                      href={qrUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="qr-link"
                      title="Open guest menu in new window"
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <span>{qrUrl}</span>
                      <ExternalLink size={12} />
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        color: copiedLink ? '#10b981' : '#64748b',
                        padding: '2px',
                      }}
                      title="Copy URL"
                    >
                      {copiedLink ? <CheckCircle size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                </div>

                <div className="detail-line">
                  <span>Seating Capacity:</span>
                  <strong>{selectedTable.seats} guests</strong>
                </div>

                {selectedTable.activeOrderId && (
                  <div className="detail-line highlight">
                    <span>Active Bill:</span>
                    <strong>
                      {selectedTable.activeOrderId} ({currency}
                      {selectedTable.activeTotal})
                    </strong>
                  </div>
                )}
              </div>

              <div className="inspector-actions">
                <button
                  className="btn primary glow full-width"
                  onClick={() => onOpenCustomerMenuForTable(selectedTable.name)}
                >
                  <Smartphone size={16} />
                  <span>Launch Guest Menu (Table {selectedTable.name})</span>
                </button>

                <div style={{ display: 'flex', gap: '8px', width: '100%' }}>
                  <a
                    href={qrUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="btn secondary"
                    style={{
                      flex: 1,
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '6px',
                    }}
                  >
                    <ExternalLink size={14} />
                    <span>Open in Tab</span>
                  </a>
                  <button
                    className="btn secondary"
                    style={{ flex: 1 }}
                    onClick={() => setShowPrintModal(true)}
                  >
                    <Printer size={14} />
                    <span>Print Stand</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Printable QR Table Stand Card Modal */}
      {showPrintModal && selectedTable && (
        <div className="modal-overlay">
          <div className="print-qr-modal">
            <button className="close-btn" onClick={() => setShowPrintModal(false)}>
              <X size={18} />
            </button>

            <div className="stand-card-printable" id="printable-table-card">
              <div className="stand-card-top">
                <div className="stand-logo">
                  <Coffee size={24} />
                </div>
                <h2>{cafeName}</h2>
                <span className="stand-tagline">Good coffee, effortless ordering.</span>
              </div>

              <div className="stand-qr-container">
                <RealQrCode value={qrUrl} size={210} />
              </div>

              <div className="stand-table-number">
                <span>TABLE</span>
                <strong>{selectedTable.name}</strong>
              </div>

              <div className="stand-instructions">
                <span>1. Scan QR with your phone camera</span>
                <span>2. Explore real-time menu & customize items</span>
                <span>3. Fresh coffee served right to your table!</span>
              </div>

              <div className="stand-footer">
                <span>⚡ Powered by EasyCafe Real-Time OS</span>
              </div>
            </div>

            <div className="print-modal-actions">
              <button className="btn secondary" onClick={() => setShowPrintModal(false)}>
                Close
              </button>
              <button className="btn primary" onClick={() => window.print()}>
                <Printer size={16} /> Print Card
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
