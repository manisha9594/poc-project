import React, { useState, useEffect } from 'react';
import { api } from './api';

export default function App() {
  // Navigation & Authentication states
  const [isAuthenticated, setIsAuthenticated] = useState(api.isAuthenticated());
  const [username, setUsername] = useState(api.getUsername());
  const [currentView, setCurrentView] = useState('dashboard'); // 'dashboard' | 'detail'
  const [selectedProductId, setSelectedProductId] = useState(null);
  
  // Product states
  const [products, setProducts] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [categories, setCategories] = useState(['All', 'electronics', 'jewelery', "men's clothing", "women's clothing"]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  
  // Modal & Form states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newProduct, setNewProduct] = useState({
    title: '',
    price: '',
    description: '',
    category: 'electronics',
    image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=600'
  });
  
  // UI UX feedback states
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  // Trigger toast notification
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  // Load products when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadProducts();
    }
  }, [isAuthenticated]);

  // Load specific product detail when viewing detail
  useEffect(() => {
    if (currentView === 'detail' && selectedProductId) {
      loadProductDetail(selectedProductId);
    }
  }, [currentView, selectedProductId]);

  const loadProducts = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.fetchProducts();
      setProducts(data);
    } catch (err) {
      setError(`Failed to load products: ${err.message}`);
      showToast(err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const loadProductDetail = async (id) => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.fetchProductDetail(id);
      setSelectedProduct(data);
    } catch (err) {
      setError(`Failed to retrieve product details: ${err.message}`);
      showToast(err.message, 'error');
      setCurrentView('dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  // Auth Handlers
  const handleLogin = async (usernameInput, passwordInput) => {
    setIsLoading(true);
    setError(null);
    try {
      await api.login(usernameInput, passwordInput);
      setIsAuthenticated(true);
      setUsername(api.getUsername());
      showToast('Logged in successfully! Welcome back.');
    } catch (err) {
      setError(err.message);
      showToast(err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    api.logout();
    setIsAuthenticated(false);
    setUsername('Guest');
    setProducts([]);
    setSelectedProduct(null);
    setCurrentView('dashboard');
    showToast('Logged out successfully. See you next time!');
  };

  // CRUD Handlers
  const handleCreateProduct = async (e) => {
    e.preventDefault();
    if (!newProduct.title || !newProduct.price) {
      showToast('Please fill in title and price', 'error');
      return;
    }

    setIsLoading(true);
    try {
      const created = await api.createProduct({
        ...newProduct,
        price: parseFloat(newProduct.price)
      });
      // Update local products list
      setProducts([created, ...products]);
      setIsAddModalOpen(false);
      // Reset form
      setNewProduct({
        title: '',
        price: '',
        description: '',
        category: 'electronics',
        image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&q=80&w=600'
      });
      showToast('Product added successfully!');
    } catch (err) {
      showToast(`Creation failed: ${err.message}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteProduct = async (id, e) => {
    if (e) e.stopPropagation(); // prevent card click mapping when clicking from card delete btn
    if (!window.confirm('Are you sure you want to delete this product?')) return;

    setIsLoading(true);
    try {
      await api.deleteProduct(id);
      setProducts(products.filter(p => p.id !== id));
      showToast('Product deleted successfully.');
      if (currentView === 'detail') {
        setCurrentView('dashboard');
        setSelectedProduct(null);
      }
    } catch (err) {
      showToast(`Deletion failed: ${err.message}`, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Category Filtering
  const filteredProducts = selectedCategory === 'All' 
    ? products 
    : products.filter(p => p.category.toLowerCase() === selectedCategory.toLowerCase());

  // Render Login page if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="app-container">
        <LoginView onLogin={handleLogin} isLoading={isLoading} error={error} />
        {toast && <Toast message={toast.message} type={toast.type} />}
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Navigation Header */}
      <nav className="navbar">
        <div className="navbar-container">
          <div className="navbar-brand" onClick={() => { setCurrentView('dashboard'); setSelectedProduct(null); }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <path d="M16 10a4 4 0 0 1-8 0"></path>
            </svg>
            <span>NexCart POC</span>
          </div>
          <div className="navbar-user">
            <span className="user-badge">
              <span className="user-avatar"></span>
              {username}
            </span>
            <button className="btn btn-secondary" onClick={handleLogout} style={{ padding: '0.45rem 1rem', fontSize: '0.85rem' }}>
              Logout
            </button>
          </div>
        </div>
      </nav>

      {/* Main Body */}
      <main className="main-content">
        {currentView === 'dashboard' ? (
          <div className="animate-fade-in">
            {/* Dashboard Controls */}
            <div className="dashboard-header">
              <div className="dashboard-title-group">
                <h2>Product Catalog</h2>
                <p>Manage store items and view synced listings.</p>
              </div>
              <button className="btn btn-primary" onClick={() => setIsAddModalOpen(true)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: '4px' }}>
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                Add Product
              </button>
            </div>

            {/* Category Filters */}
            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '2rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`btn ${selectedCategory === cat ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ textTransform: 'capitalize', padding: '0.5rem 1.25rem', fontSize: '0.85rem' }}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Main Products Grid */}
            {isLoading && products.length === 0 ? (
              <LoadingSpinner />
            ) : filteredProducts.length === 0 ? (
              <div className="empty-state">
                <h3>No Products Found</h3>
                <p>There are no products available in the "{selectedCategory}" category.</p>
                {selectedCategory !== 'All' && (
                  <button className="btn btn-primary" onClick={() => setSelectedCategory('All')}>Clear Filter</button>
                )}
              </div>
            ) : (
              <div className="products-grid">
                {filteredProducts.map(prod => (
                  <div 
                    key={prod.id} 
                    className="product-card" 
                    onClick={() => {
                      setSelectedProductId(prod.id);
                      setCurrentView('detail');
                    }}
                  >
                    <div className="product-image-container">
                      <img src={prod.image} alt={prod.title} className="product-image" loading="lazy" />
                      <span className="category-tag">{prod.category}</span>
                    </div>
                    <div className="product-details">
                      <h3 className="product-title" title={prod.title}>{prod.title}</h3>
                      <div className="product-meta">
                        <span className="product-price">${prod.price.toFixed(2)}</span>
                        {prod.rating && (
                          <div className="product-rating">
                            <span style={{ color: '#fbbf24' }}>★</span>
                            <span>{prod.rating.rate} ({prod.rating.count})</span>
                          </div>
                        )}
                      </div>
                      
                      <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedProductId(prod.id);
                            setCurrentView('detail');
                          }}
                        >
                          View Detail
                        </button>
                        <button 
                          className="btn btn-danger" 
                          style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                          onClick={(e) => handleDeleteProduct(prod.id, e)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Detail Page View */
          <div className="animate-fade-in">
            <div className="back-btn-wrapper">
              <button className="btn btn-secondary" onClick={() => { setCurrentView('dashboard'); setSelectedProduct(null); }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: '6px' }}>
                  <line x1="19" y1="12" x2="5" y2="12"></line>
                  <polyline points="12 19 5 12 12 5"></polyline>
                </svg>
                Back to Listings
              </button>
            </div>
            
            {isLoading && !selectedProduct ? (
              <LoadingSpinner />
            ) : selectedProduct ? (
              <div className="detail-layout">
                <div className="detail-image-box">
                  <img src={selectedProduct.image} alt={selectedProduct.title} className="detail-image" />
                </div>
                <div className="detail-info">
                  <span className="detail-category">{selectedProduct.category}</span>
                  <h1 className="detail-title">{selectedProduct.title}</h1>
                  
                  {selectedProduct.rating && (
                    <div className="detail-rating-row">
                      <div className="detail-stars">
                        <span>★</span>
                        <span>{selectedProduct.rating.rate}</span>
                      </div>
                      <span>Based on {selectedProduct.rating.count} reviews</span>
                    </div>
                  )}
                  
                  <div className="detail-divider"></div>
                  
                  <div className="detail-price">${selectedProduct.price.toFixed(2)}</div>
                  
                  <p className="detail-description">{selectedProduct.description}</p>
                  
                  <div className="detail-actions">
                    <button className="btn btn-danger" onClick={() => handleDeleteProduct(selectedProduct.id)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: '4px' }}>
                        <polyline points="3 6 5 6 21 6"></polyline>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      </svg>
                      Remove Product
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="error-container">
                <span className="error-title">Detail Load Error</span>
                <span>The details for this product could not be resolved. It might have been deleted.</span>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer style={{ borderTop: '1px solid var(--border-subtle)', padding: '2rem 1rem', textAlign: 'center', color: 'var(--text-dark)', fontSize: '0.85rem', marginTop: 'auto' }}>
        <p>© 2026 NexCart Integration Layer. Powered by FastAPI and React.</p>
      </footer>

      {/* Add Product Modal */}
      {isAddModalOpen && (
        <div className="modal-overlay" onClick={() => setIsAddModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3 className="modal-title">New Catalog Product</h3>
            <form onSubmit={handleCreateProduct}>
              <div className="form-group">
                <label className="form-label">Product Title</label>
                <input 
                  type="text" 
                  className="form-control" 
                  placeholder="e.g. Leather Jacket" 
                  value={newProduct.title}
                  onChange={(e) => setNewProduct({ ...newProduct, title: e.target.value })}
                  required
                />
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Price ($)</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    className="form-control" 
                    placeholder="e.g. 59.99" 
                    value={newProduct.price}
                    onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select 
                    className="form-control" 
                    value={newProduct.category}
                    onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                    style={{ background: '#1c1d29' }}
                  >
                    <option value="electronics">Electronics</option>
                    <option value="jewelery">Jewelery</option>
                    <option value="men's clothing">Men's Clothing</option>
                    <option value="women's clothing">Women's Clothing</option>
                  </select>
                </div>
              </div>
              
              <div className="form-group">
                <label className="form-label">Image URL</label>
                <input 
                  type="url" 
                  className="form-control" 
                  value={newProduct.image}
                  onChange={(e) => setNewProduct({ ...newProduct, image: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea 
                  className="form-control" 
                  rows="4" 
                  placeholder="Brief description of the product items..."
                  value={newProduct.description}
                  onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                ></textarea>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setIsAddModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isLoading}>
                  {isLoading ? 'Creating...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast System */}
      {toast && <Toast message={toast.message} type={toast.type} />}
    </div>
  );
}

// --- Inner Components ---

function LoginView({ onLogin, isLoading, error }) {
  const [usernameInput, setUsernameInput] = useState('mor_2314');
  const [passwordInput, setPasswordInput] = useState('83r5^_');

  const handleSubmit = (e) => {
    e.preventDefault();
    onLogin(usernameInput, passwordInput);
  };

  return (
    <div className="auth-wrapper">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-logo">NexCart</div>
          <p className="auth-subtitle">Full Stack Integration Dashboard</p>
        </div>
        
        {error && (
          <div className="error-container">
            <span className="error-title">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"></polygon>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
              Sign In Failed
            </span>
            <span style={{ fontSize: '0.85rem' }}>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="username">Username</label>
            <input 
              id="username"
              type="text" 
              className="form-control"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              placeholder="Enter mock username"
              required 
            />
          </div>
          
          <div className="form-group" style={{ marginBottom: '2rem' }}>
            <label className="form-label" htmlFor="password">Password</label>
            <input 
              id="password"
              type="password" 
              className="form-control"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Enter mock password"
              required 
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={isLoading}>
            {isLoading ? 'Verifying Profile...' : 'Authenticate'}
          </button>
        </form>

        <div className="test-info-box">
          <div style={{ fontWeight: 600, marginBottom: '0.25rem', color: 'var(--text-main)' }}>Demo Credentials:</div>
          <div>Username: <code>mor_2314</code></div>
          <div>Password: <code>83r5^_</code></div>
          <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', fontStyle: 'italic' }}>
            Uses Fake Store API database of mock users.
          </div>
        </div>
      </div>
    </div>
  );
}

function LoadingSpinner() {
  return (
    <div className="loading-container">
      <div className="loading-spinner"></div>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Retrieving live ledger...</p>
    </div>
  );
}

function Toast({ message, type }) {
  const isError = type === 'error';
  return (
    <div className={`toast ${isError ? 'toast-error' : 'toast-success'}`}>
      <span style={{ color: isError ? '#ef4444' : '#10b981', fontWeight: 600 }}>
        {isError ? '✕' : '✓'}
      </span>
      <span>{message}</span>
    </div>
  );
}
