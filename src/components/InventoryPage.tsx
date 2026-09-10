import React, { useState } from 'react'
import {
  Package,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Search,
  RefreshCw,
  TrendingDown,
} from 'lucide-react'
import { Ingredient } from '../types'

interface InventoryPageProps {
  ingredients: Ingredient[]
  onRestock: (id: string, amount: number) => void
  onAddIngredient: (item: Ingredient) => void
}

export const InventoryPage: React.FC<InventoryPageProps> = ({
  ingredients,
  onRestock,
  onAddIngredient,
}) => {
  const [searchQuery, setSearchQuery] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)

  // Add form state
  const [name, setName] = useState('')
  const [category, setCategory] = useState('Coffee')
  const [stock, setStock] = useState('10')
  const [minStock, setMinStock] = useState('5')
  const [unit, setUnit] = useState('kg')

  const filtered = ingredients.filter(
    (i) =>
      i.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      i.category.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const lowCount = ingredients.filter((i) => i.stock <= i.minStock).length
  const healthyCount = ingredients.length - lowCount
  const healthPercent = Math.round((healthyCount / (ingredients.length || 1)) * 100)

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return

    onAddIngredient({
      id: `ing-${Date.now()}`,
      name: name.trim(),
      category,
      stock: Number(stock) || 1,
      minStock: Number(minStock) || 1,
      unit,
    })

    setShowAddModal(false)
    setName('')
  }

  return (
    <div className="inventory-page">
      {/* Overview Cards */}
      <div className="inventory-summary-cards">
        <div className="panel stock-metric-panel">
          <div className="stock-metric-header">
            <span className="muted">Inventory Health</span>
            <span className="pill healthy">
              <CheckCircle2 size={12} /> {healthPercent}% Nominal
            </span>
          </div>
          <strong className="stock-big-val">{healthPercent}%</strong>
          <div className="progress-bar-lg">
            <div className="progress-fill green" style={{ width: `${healthPercent}%` }} />
          </div>
          <span className="muted">
            {healthyCount} of {ingredients.length} items safely stocked above reorder minimums
          </span>
        </div>

        <div className="panel stock-metric-panel warning">
          <div className="stock-metric-header">
            <span className="muted">Restock Attention</span>
            <span className="pill warning">
              <AlertTriangle size={12} /> Immediate
            </span>
          </div>
          <strong className="stock-big-val alert-color">
            {lowCount} {lowCount === 1 ? 'Item' : 'Items'}
          </strong>
          <p className="restock-alert-text">
            {lowCount > 0
              ? 'Items falling below minimum consumption threshold'
              : 'All raw materials well within buffer limits'}
          </p>
          <div className="auto-deduct-note">
            ⚡ Stock auto-deducts when kitchen orders complete
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="page-toolbar">
        <div className="search-input-box">
          <Search size={16} />
          <input
            type="text"
            placeholder="Search ingredients, dairy, beans..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <button className="btn primary glow" onClick={() => setShowAddModal(true)}>
          <Plus size={16} />
          <span>Add Raw Material</span>
        </button>
      </div>

      {/* Inventory Table */}
      <div className="panel inventory-table-panel">
        <div className="table-header-row">
          <span>Raw Material</span>
          <span>Category</span>
          <span>Current Stock</span>
          <span>Buffer Health</span>
          <span>Safety Minimum</span>
          <span>Quick Restock</span>
        </div>

        <div className="inventory-rows-list">
          {filtered.map((item) => {
            const isLow = item.stock <= item.minStock
            const stockPct = Math.min(100, Math.round((item.stock / (item.minStock * 2.5)) * 100))

            return (
              <div className="inventory-row" key={item.id}>
                <div className="col-name">
                  <strong>{item.name}</strong>
                </div>

                <div className="col-cat">
                  <span className="cat-tag">{item.category}</span>
                </div>

                <div className="col-stock">
                  <strong className={isLow ? 'text-danger' : 'text-success'}>
                    {item.stock} {item.unit}
                  </strong>
                </div>

                <div className="col-progress">
                  <div className="progress-bar-sm">
                    <div
                      className={`progress-fill ${isLow ? 'amber' : 'green'}`}
                      style={{ width: `${Math.max(10, stockPct)}%` }}
                    />
                  </div>
                </div>

                <div className="col-min">
                  <span>
                    {item.minStock} {item.unit}
                  </span>
                </div>

                <div className="col-actions">
                  <button
                    className="btn-restock"
                    onClick={() => onRestock(item.id, 5)}
                    title="Add 5 units to inventory"
                  >
                    +5 {item.unit}
                  </button>
                  <button
                    className="btn-restock"
                    onClick={() => onRestock(item.id, 10)}
                    title="Add 10 units to inventory"
                  >
                    +10 {item.unit}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Add Ingredient Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="add-item-modal">
            <div className="modal-header">
              <h3>Track New Raw Material</h3>
              <button className="close-btn" onClick={() => setShowAddModal(false)}>
                ×
              </button>
            </div>

            <form onSubmit={handleCreate} className="add-item-form">
              <div className="form-group">
                <label>Material Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Vanilla Bean Syrup"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Category</label>
                  <input
                    type="text"
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label>Unit (kg, L, units)</label>
                  <input
                    type="text"
                    required
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Initial Stock</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label>Min. Reorder Alert</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn primary">
                  Save Ingredient
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
