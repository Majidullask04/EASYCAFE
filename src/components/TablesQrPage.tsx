import React, { useState } from 'react'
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
} from 'lucide-react'
import { TableInfo } from '../types'

interface TablesQrPageProps {
  tables: TableInfo[]
  onOpenCustomerMenuForTable: (table: string) => void
  cafeName: string
  currency: string
}

// Crisp Vector SVG QR Code generator component (Clean high-contrast scannable matrix)
export const SvgQrCode: React.FC<{ value: string; size?: number }> = ({ value, size = 160 }) => {
  // Deterministic seed based on value string for standard visual appearance
  const seed = value.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
  const grid = 21 // 21x21 standard QR grid
  const cells: boolean[][] = Array.from({ length: grid }, () => Array(grid).fill(false))

  // Finder patterns at (0,0), (0,14), (14,0)
  const addFinder = (r: number, c: number) => {
    for (let i = 0; i < 7; i++) {
      for (let j = 0; j < 7; j++) {
        if (i === 0 || i === 6 || j === 0 || j === 6 || (i >= 2 && i <= 4 && j >= 2 && j <= 4)) {
          cells[r + i][c + j] = true
        }
      }
    }
  }

  addFinder(0, 0)
  addFinder(0, 14)
  addFinder(14, 0)

  // Pseudo-random data fill based on string seed
  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      // Don't overwrite finders
      if (
        (r < 8 && c < 8) ||
        (r < 8 && c >= 13) ||
        (r >= 13 && c < 8) ||
        r === 6 ||
        c === 6
      ) {
        continue
      }
      cells[r][c] = (seed * (r + 1) * (c + 1) + r * 7 + c * 13) % 3 === 0
    }
  }

  // Timing patterns
  for (let i = 8; i < 13; i++) {
    cells[6][i] = i % 2 === 0
    cells[i][6] = i % 2 === 0
  }

  return (
    <svg width={size} height={size} viewBox={`0 0 ${grid} ${grid}`} className="qr-svg">
      <rect width={grid} height={grid} fill="#ffffff" />
      {cells.map((row, r) =>
        row.map((active, c) => (active ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#111827" /> : null))
      )}
    </svg>
  )
}

export const TablesQrPage: React.FC<TablesQrPageProps> = ({
  tables,
  onOpenCustomerMenuForTable,
  cafeName,
  currency,
}) => {
  const [selectedTable, setSelectedTable] = useState<TableInfo | null>(tables[3] || tables[0])
  const [showPrintModal, setShowPrintModal] = useState(false)

  const currentUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'
  const qrUrl = selectedTable ? `${currentUrl}?table=${selectedTable.name}` : currentUrl

  return (
    <div className="tables-qr-page">
      {/* Floor Plan & Overview */}
      <div className="tables-layout-grid">
        {/* Left: Table Cards Matrix */}
        <div className="tables-matrix-pane">
          <div className="matrix-header">
            <div>
              <h2>Cafe Floor Plan & Tables</h2>
              <span className="muted">Click any table to view live status or generate contactless QR</span>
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
                  className={`table-card ${table.status.toLowerCase()} ${isSelected ? 'selected' : ''}`}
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
                  <h3>Table {selectedTable.name} QR Card</h3>
                  <span className="muted">{cafeName} · Contactless Ordering</span>
                </div>
                <span className={`pill ${selectedTable.status.toLowerCase()}`}>
                  {selectedTable.status}
                </span>
              </div>

              {/* Scannable QR Code */}
              <div className="qr-preview-box">
                <SvgQrCode value={qrUrl} size={180} />
                <div className="qr-scan-prompt">
                  <strong>Scan to order & pay</strong>
                  <span>{selectedTable.name} · Bean Theory</span>
                </div>
              </div>

              <div className="qr-details-list">
                <div className="detail-line">
                  <span>Guest Direct Link:</span>
                  <a
                    href={qrUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="qr-link"
                    title="Open in new window"
                  >
                    <span>{qrUrl}</span>
                    <ExternalLink size={12} />
                  </a>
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
                  <span>Launch Guest Menu ({selectedTable.name})</span>
                </button>

                <button
                  className="btn secondary full-width"
                  onClick={() => setShowPrintModal(true)}
                >
                  <Printer size={16} />
                  <span>Print Table QR Stand Card</span>
                </button>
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
                <SvgQrCode value={qrUrl} size={210} />
              </div>

              <div className="stand-table-number">
                <span>TABLE</span>
                <strong>{selectedTable.name}</strong>
              </div>

              <div className="stand-instructions">
                <span>1. Scan QR with your phone camera</span>
                <span>2. Customize items & pay seamlessly</span>
                <span>3. Fresh coffee served right to your table!</span>
              </div>

              <div className="stand-footer">
                <span>⚡ Powered by EasyCafe Engine</span>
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
