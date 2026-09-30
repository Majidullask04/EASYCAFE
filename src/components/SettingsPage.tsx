import React, { useState } from 'react'
import {
  Settings,
  Save,
  RotateCcw,
  Volume2,
  ShieldCheck,
  CheckCircle,
  Building,
  Percent,
} from 'lucide-react'
import { AppSettings } from '../types'

interface SettingsPageProps {
  settings: AppSettings
  onUpdateSettings: (s: AppSettings) => void
  onResetData: () => void
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  onUpdateSettings,
  onResetData,
}) => {
  const [formData, setFormData] = useState<AppSettings>(settings)
  const [savedSuccess, setSavedSuccess] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onUpdateSettings(formData)
    setSavedSuccess(true)
    setTimeout(() => setSavedSuccess(false), 3000)
  }

  return (
    <div className="settings-page">
      <form onSubmit={handleSubmit} className="settings-form">
        {/* Outlet Identity */}
        <div className="panel settings-section">
          <div className="section-header">
            <Building size={18} />
            <div>
              <h3>Outlet Identity & Location</h3>
              <span className="muted">Public details printed on receipts and customer QR headers</span>
            </div>
          </div>

          <div className="form-grid-two">
            <div className="form-group">
              <label>Cafe Brand Name</label>
              <input
                type="text"
                value={formData.cafeName}
                onChange={(e) => setFormData({ ...formData, cafeName: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>Outlet Name / Branch</label>
              <input
                type="text"
                value={formData.outletName}
                onChange={(e) => setFormData({ ...formData, outletName: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>City & Address</label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label>GSTIN / Tax ID</label>
              <input
                type="text"
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Easy Cafe Fee & Billing Model */}
        <div className="panel settings-section">
          <div className="section-header">
            <Percent size={18} />
            <div>
              <h3>Easy Cafe Engine & Fee Model</h3>
              <span className="muted">Configure contactless QR platform pricing</span>
            </div>
          </div>

          <div className="fee-model-options">
            <label
              className={`fee-option-card ${
                formData.feeModel === 'Customer pays' ? 'active' : ''
              }`}
            >
              <input
                type="radio"
                name="feeModel"
                checked={formData.feeModel === 'Customer pays'}
                onChange={() => setFormData({ ...formData, feeModel: 'Customer pays' })}
              />
              <div className="option-content">
                <strong>Customer Pays ₹1 Convenience Fee</strong>
                <p>
                  A nominal ₹1 tech fee is added to the guest's digital bill at checkout. Zero fee
                  impact on cafe profits.
                </p>
              </div>
            </label>

            <label
              className={`fee-option-card ${
                formData.feeModel === 'Cafe absorbs' ? 'active' : ''
              }`}
            >
              <input
                type="radio"
                name="feeModel"
                checked={formData.feeModel === 'Cafe absorbs'}
                onChange={() => setFormData({ ...formData, feeModel: 'Cafe absorbs' })}
              />
              <div className="option-content">
                <strong>Cafe Absorbs Fee</strong>
                <p>Guests pay exactly the menu price. EasyCafe fee is deducted from monthly payout.</p>
              </div>
            </label>
          </div>
        </div>

        {/* Audio Alerts & Hardware */}
        <div className="panel settings-section">
          <div className="section-header">
            <Volume2 size={18} />
            <div>
              <h3>Kitchen Audio Bells & Alerts</h3>
              <span className="muted">Audio chime settings for incoming orders</span>
            </div>
          </div>

          <div className="toggle-row">
            <div>
              <strong>Audible POS & Kitchen Bell Chime</strong>
              <p className="muted">
                Synthesizes a clean acoustic double-bell when guest submits a QR order.
              </p>
            </div>
            <label className="switch">
              <input
                type="checkbox"
                checked={formData.soundEnabled}
                onChange={(e) => setFormData({ ...formData, soundEnabled: e.target.checked })}
              />
              <span className="slider round" />
            </label>
          </div>
        </div>

        {/* Save Bar */}
        <div className="settings-actions-bar">
          {savedSuccess && (
            <span className="save-success-tag">
              <CheckCircle size={14} /> Settings saved and synced in real time
            </span>
          )}
          {confirmReset ? (
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Reset demo data?</span>
              <button
                type="button"
                className="btn primary"
                style={{ background: '#dc2626', color: '#ffffff' }}
                onClick={() => {
                  setConfirmReset(false)
                  onResetData()
                }}
              >
                Yes, Reset
              </button>
              <button
                type="button"
                className="btn secondary"
                onClick={() => setConfirmReset(false)}
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn secondary"
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw size={15} /> Reset Demo Data
            </button>
          )}

          <button type="submit" className="btn primary glow">
            <Save size={16} /> Save Configuration
          </button>
        </div>
      </form>
    </div>
  )
}
