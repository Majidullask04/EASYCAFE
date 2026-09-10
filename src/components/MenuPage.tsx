import React, { useState } from 'react'
import {
  Plus,
  Search,
  Check,
  X,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Edit2,
  Trash2,
  Flame,
  Leaf,
} from 'lucide-react'
import { MenuItem } from '../types'

interface MenuPageProps {
  menuItems: MenuItem[]
  onToggleAvailable: (id: string) => void
  onAddItem: (item: MenuItem) => void
  currency: string
}

export const MenuPage: React.FC<MenuPageProps> = ({
  menuItems,
  onToggleAvailable,
  onAddItem,
  currency,
}) => {
  const [activeCategory, setActiveCategory] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)

  // Add Item form state
  const [name, setName] = useState('')
  const [category, setCategory] = useState('Coffee')
  const [price, setPrice] = useState('220')
  const [emoji, setEmoji] = useState('☕')
  const [description, setDescription] = useState('')
  const [isVeg, setIsVeg] = useState(true)
  const [isBestseller, setIsBestseller] = useState(false)

  const categories = ['ALL', 'Coffee', 'Beverages', 'Food', 'Bakery']

  const filteredItems = menuItems.filter((it) => {
    const matchesCategory = activeCategory === 'ALL' || it.category === activeCategory
    const matchesSearch =
      it.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      it.description.toLowerCase().includes(searchQuery.toLowerCase())
    return matchesCategory && matchesSearch
  })

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return

    const newItem: MenuItem = {
      id: `m-${Date.now()}`,
      name: name.trim(),
      category,
      price: Number(price) || 150,
      available: true,
      emoji: emoji.trim() || '☕',
      description: description.trim() || 'Freshly prepared specialty dish.',
      isVeg,
      isBestseller,
    }

    onAddItem(newItem)
    setShowAddModal(false)
    setName('')
    setDescription('')
  }

  return (
    <div className="menu-page">
      {/* Page Header Toolbar */}
      <div className="page-toolbar">
        <div className="toolbar-left">
          <div className="search-input-box">
            <Search size={16} />
            <input
              type="text"
              placeholder="Search catalogue items..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="category-tabs">
            {categories.map((c) => (
              <button
                key={c}
                className={`cat-tab ${activeCategory === c ? 'active' : ''}`}
                onClick={() => setActiveCategory(c)}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <button className="btn primary glow" onClick={() => setShowAddModal(true)}>
          <Plus size={16} />
          <span>Add New Dish</span>
        </button>
      </div>

      {/* Grid of Dishes */}
      <div className="menu-catalog-grid">
        {filteredItems.map((item) => (
          <div
            key={item.id}
            className={`menu-dish-card ${!item.available ? 'out-of-stock' : ''}`}
          >
            <div className="dish-top-bar">
              <span className={`veg-tag ${item.isVeg ? 'veg' : 'non-veg'}`}>
                <span className="veg-circle" />
              </span>
              {item.isBestseller && (
                <span className="bestseller-tag">
                  <Flame size={12} /> Bestseller
                </span>
              )}
              <button
                className={`toggle-stock-btn ${item.available ? 'in-stock' : 'sold-out'}`}
                onClick={() => onToggleAvailable(item.id)}
                title={item.available ? 'Mark Out of Stock (86)' : 'Mark Available'}
              >
                {item.available ? '● Available' : '○ Sold Out'}
              </button>
            </div>

            <div className="dish-emoji-preview">{item.emoji}</div>

            <div className="dish-content">
              <span className="dish-category">{item.category}</span>
              <h3 className="dish-title">{item.name}</h3>
              <p className="dish-desc">{item.description}</p>

              <div className="dish-footer">
                <strong className="dish-price">
                  {currency}
                  {item.price}
                </strong>
                <button
                  className="quick-toggle"
                  onClick={() => onToggleAvailable(item.id)}
                >
                  {item.available ? 'Mark 86' : 'Restore'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Add New Item Modal */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="add-item-modal">
            <div className="modal-header">
              <h3>Add New Menu Dish</h3>
              <button className="close-btn" onClick={() => setShowAddModal(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateItem} className="add-item-form">
              <div className="form-group">
                <label>Dish Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Vanilla Bean Affogato"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Category</label>
                  <select value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="Coffee">Coffee</option>
                    <option value="Beverages">Beverages</option>
                    <option value="Food">Food</option>
                    <option value="Bakery">Bakery</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Price ({currency})</label>
                  <input
                    type="number"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label>Icon / Emoji</label>
                  <input
                    type="text"
                    value={emoji}
                    onChange={(e) => setEmoji(e.target.value)}
                    maxLength={3}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea
                  placeholder="Appetizing description for the customer QR menu..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                />
              </div>

              <div className="form-checkboxes">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={isVeg}
                    onChange={(e) => setIsVeg(e.target.checked)}
                  />
                  <span>Vegetarian Dish</span>
                </label>

                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={isBestseller}
                    onChange={(e) => setIsBestseller(e.target.checked)}
                  />
                  <span>Highlight as Bestseller</span>
                </label>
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
                  Save to Catalogue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
