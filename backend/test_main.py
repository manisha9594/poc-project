import pytest
from fastapi.testclient import TestClient
from unittest.mock import AsyncMock, MagicMock, patch
from backend.main import app, custom_products, deleted_product_ids, decode_token_payload

client = TestClient(app)

# Helper to generate a dummy JWT token for testing
def create_test_token(payload: dict) -> str:
    import base64
    import json
    header = {"alg": "HS256", "typ": "JWT"}
    header_b64 = base64.urlsafe_b64encode(json.dumps(header).encode('utf-8')).decode('utf-8').rstrip('=')
    payload_b64 = base64.urlsafe_b64encode(json.dumps(payload).encode('utf-8')).decode('utf-8').rstrip('=')
    signature = "dummysignature"
    return f"{header_b64}.{payload_b64}.{signature}"

@pytest.fixture(autouse=True)
def clean_state():
    """Reset the in-memory state of the backend before each test."""
    custom_products.clear()
    deleted_product_ids.clear()
    yield

def test_decode_token_payload():
    payload = {"user": "test_user", "sub": 123}
    token = create_test_token(payload)
    decoded = decode_token_payload(token)
    assert decoded is not None
    assert decoded["user"] == "test_user"
    assert decoded["sub"] == 123

def test_login_success():
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = {"token": "mock-jwt-token"}
    
    with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
        mock_post.return_value = mock_response
        response = client.post(
            "/api/auth/login",
            json={"username": "mor_2314", "password": "password123"}
        )
        assert response.status_code == 200
        assert response.json() == {"token": "mock-jwt-token"}
        mock_post.assert_called_once()

def test_login_failure():
    mock_response = MagicMock()
    mock_response.status_code = 401
    
    with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
        mock_post.return_value = mock_response
        response = client.post(
            "/api/auth/login",
            json={"username": "wrong_user", "password": "wrong_password"}
        )
        assert response.status_code == 401
        assert "Authentication failed" in response.json()["detail"]

def test_get_products_requires_auth():
    response = client.get("/api/products")
    assert response.status_code == 401  # HTTPBearer returns 403 or 401 if missing auth

def test_get_products_success():
    token = create_test_token({"user": "mor_2314"})
    headers = {"Authorization": f"Bearer {token}"}
    
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = [
        {"id": 1, "title": "Fjallraven Bag", "price": 109.95, "category": "men's clothing"},
        {"id": 2, "title": "Mens Casual Slim Fit", "price": 22.3, "category": "men's clothing"}
    ]
    
    with patch("httpx.AsyncClient.get", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = mock_response
        response = client.get("/api/products", headers=headers)
        assert response.status_code == 200
        data = response.json()
        assert len(data) == 2
        assert data[0]["id"] == 2
        assert data[1]["id"] == 1

def test_get_products_with_custom_and_deleted():
    token = create_test_token({"user": "mor_2314"})
    headers = {"Authorization": f"Bearer {token}"}
    
    # Pre-populate state
    # 1. Custom product
    custom_products[21] = {
        "id": 21,
        "title": "Custom SSD",
        "price": 99.99,
        "category": "electronics"
    }
    # 2. Deleted product ID from upstream
    deleted_product_ids.add(2)
    
    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = [
        {"id": 1, "title": "Fjallraven Bag", "price": 109.95, "category": "men's clothing"},
        {"id": 2, "title": "Mens Casual Slim Fit", "price": 22.3, "category": "men's clothing"}
    ]
    
    with patch("httpx.AsyncClient.get", new_callable=AsyncMock) as mock_get:
        mock_get.return_value = mock_response
        response = client.get("/api/products", headers=headers)
        assert response.status_code == 200
        data = response.json()
        # Should have custom product 21, and upstream product 1. Product 2 should be deleted.
        assert len(data) == 2
        # Sorted descending by ID: 21, then 1
        assert data[0]["id"] == 21
        assert data[1]["id"] == 1

def test_create_product():
    token = create_test_token({"user": "mor_2314"})
    headers = {"Authorization": f"Bearer {token}"}
    
    product_payload = {
        "title": "New Tech SSD",
        "price": 120.50,
        "description": "Super fast speed",
        "category": "electronics"
    }
    
    response = client.post("/api/products", json=product_payload, headers=headers)
    assert response.status_code == 201
    data = response.json()
    assert data["id"] == 21  # 20 (upstream default max) + 1
    assert data["title"] == "New Tech SSD"
    assert data["price"] == 120.50
    assert 21 in custom_products

def test_delete_product():
    token = create_test_token({"user": "mor_2314"})
    headers = {"Authorization": f"Bearer {token}"}
    
    # 1. Delete upstream product (adds to deleted list)
    response = client.delete("/api/products/5", headers=headers)
    assert response.status_code == 200
    assert 5 in deleted_product_ids
    
    # 2. Delete custom product (removes from custom dictionary)
    custom_products[22] = {"id": 22, "title": "Mock Product"}
    response = client.delete("/api/products/22", headers=headers)
    assert response.status_code == 200
    assert 22 not in custom_products
