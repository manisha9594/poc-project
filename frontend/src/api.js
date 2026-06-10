const API_BASE_URL = '/api';

/**
 * Helper to get authorization headers if user is logged in
 */
function getAuthHeaders() {
  const token = localStorage.getItem('nexcart_token');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
}

/**
 * Helper to process response, throwing descriptive errors on failure
 */
async function handleResponse(response) {
  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const errorData = await response.json();
      errorMessage = errorData.detail || errorMessage;
    } catch (e) {
      // JSON parsing failed, keep default message
    }
    throw new Error(errorMessage);
  }
  return response.json();
}

export const api = {
  /**
   * Log in user
   */
  async login(username, password) {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await handleResponse(response);
    if (data.token) {
      localStorage.setItem('nexcart_token', data.token);
      localStorage.setItem('nexcart_username', username);
    }
    return data;
  },

  /**
   * Log out user
   */
  logout() {
    localStorage.removeItem('nexcart_token');
    localStorage.removeItem('nexcart_username');
  },

  /**
   * Check if token exists
   */
  isAuthenticated() {
    return !!localStorage.getItem('nexcart_token');
  },

  /**
   * Get logged-in username
   */
  getUsername() {
    return localStorage.getItem('nexcart_username') || 'Guest';
  },

  /**
   * Get token from local storage
   */
  getToken() {
    return localStorage.getItem('nexcart_token');
  },

  /**
   * Get all products
   */
  async fetchProducts() {
    const response = await fetch(`${API_BASE_URL}/products`, {
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(response);
  },

  /**
   * Get detail for a specific product
   */
  async fetchProductDetail(id) {
    const response = await fetch(`${API_BASE_URL}/products/${id}`, {
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(response);
  },

  /**
   * Add a new product
   */
  async createProduct(product) {
    const response = await fetch(`${API_BASE_URL}/products`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders()
      },
      body: JSON.stringify(product)
    });
    return handleResponse(response);
  },

  /**
   * Delete a product
   */
  async deleteProduct(id) {
    const response = await fetch(`${API_BASE_URL}/products/${id}`, {
      method: 'DELETE',
      headers: { ...getAuthHeaders() }
    });
    return handleResponse(response);
  }
};
