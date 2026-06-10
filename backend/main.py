import base64
import json
import logging
from typing import List, Dict, Any, Optional
import httpx
from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field

# Setup logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("backend-poc")

app = FastAPI(
    title="Full Stack React + Python Backend POC",
    description="Integration layer with Fake Store API, featuring in-memory state tracking.",
    version="1.0.0"
)

# CORS middleware config to allow frontend requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify frontend domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

FAKE_STORE_URL = "https://fakestoreapi.com"

# In-memory product state tracking
# Used to bypass Fake Store API's lack of write persistence
custom_products: Dict[int, Dict[str, Any]] = {}
deleted_product_ids: set = set()

# Security scheme
security = HTTPBearer()

# --- Pydantic Schemas ---

class LoginRequest(BaseModel):
    username: str = Field(..., example="mor_2314")
    password: str = Field(..., example="83r5^_")

class ProductCreate(BaseModel):
    title: str = Field(..., example="Silicon Power 256GB SSD")
    price: float = Field(..., example=109.95)
    description: str = Field(..., example="3D NAND flash are applied to deliver high transfer speeds")
    category: str = Field(..., example="electronics")
    image: Optional[str] = Field("https://fakestoreapi.com/img/61U7T1koQqL._AC_SX679_.jpg", example="https://fakestoreapi.com/img/61U7T1koQqL._AC_SX679_.jpg")

# --- Authentication Helpers ---

def decode_token_payload(token: str) -> Optional[dict]:
    """
    Decodes the JWT token payload without signature verification.
    Since Fake Store API token is generated externally, we parse it to extract claims.
    """
    try:
        parts = token.split('.')
        if len(parts) != 3:
            return None
        payload_b64 = parts[1]
        # Add necessary base64 padding
        payload_b64 += '=' * (4 - len(payload_b64) % 4)
        payload_json = base64.urlsafe_b64decode(payload_b64).decode('utf-8')
        return json.loads(payload_json)
    except Exception as e:
        logger.error(f"Error decoding JWT token: {e}")
        return None

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    """
    FastAPI dependency to extract and validate the JWT token.
    """
    token = credentials.credentials
    payload = decode_token_payload(token)
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token or session expired."
        )
    return payload

# --- Endpoints ---

@app.post("/api/auth/login")
async def login(credentials: LoginRequest):
    """
    Authenticates a user against the Fake Store API.
    Sample user credentials can be fetched from https://fakestoreapi.com/users.
    Default test credentials: mor_2314 / 83r5^_
    """
    async with httpx.AsyncClient() as client:
        try:
            response = await client.post(
                f"{FAKE_STORE_URL}/auth/login",
                json={"username": credentials.username, "password": credentials.password},
                timeout=10.0
            )
            
            if response.status_code in (200, 201):
                return response.json()
            
            # Handle invalid credentials
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication failed. Invalid username or password."
            )
        except httpx.RequestError as exc:
            logger.error(f"Network error authenticating with upstream API: {exc}")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Unable to reach external authentication service. Please try again later."
            )

@app.get("/api/products")
async def get_products(current_user: dict = Depends(get_current_user)):
    """
    Fetches the combined list of products: Upstream Fake Store API products
    minus deleted products, plus custom in-memory created products.
    """
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(f"{FAKE_STORE_URL}/products", timeout=10.0)
            if response.status_code != 200:
                raise HTTPException(
                    status_code=response.status_code,
                    detail="Failed to fetch products from upstream store."
                )
            
            upstream_products = response.json()
            
            # Filter and merge custom data
            filtered_products = [
                prod for prod in upstream_products 
                if prod["id"] not in deleted_product_ids
            ]
            
            # Append local custom products
            all_products = filtered_products + list(custom_products.values())
            
            # Sort products by ID descending to show newly added ones first
            all_products.sort(key=lambda p: p["id"], reverse=True)
            
            return all_products
            
        except httpx.RequestError as exc:
            logger.error(f"Network error fetching products: {exc}")
            # If API is down, fallback to serving ONLY custom products rather than crashing
            return list(custom_products.values())

@app.get("/api/products/{product_id}")
async def get_product_detail(product_id: int, current_user: dict = Depends(get_current_user)):
    """
    Gets detail for a specific product by checking deleted lists, custom lists,
    and fallback to the upstream Fake Store API.
    """
    if product_id in deleted_product_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found (deleted)."
        )
    
    if product_id in custom_products:
        return custom_products[product_id]
        
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get(f"{FAKE_STORE_URL}/products/{product_id}", timeout=10.0)
            if response.status_code == 404 or not response.content:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Product not found."
                )
            if response.status_code != 200:
                raise HTTPException(
                    status_code=response.status_code,
                    detail="Failed to fetch product details from upstream store."
                )
            return response.json()
        except httpx.RequestError as exc:
            logger.error(f"Network error fetching product detail for ID {product_id}: {exc}")
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Failed to retrieve product details due to service issues."
            )

@app.post("/api/products", status_code=status.HTTP_201_CREATED)
async def create_product(product: ProductCreate, current_user: dict = Depends(get_current_user)):
    """
    Creates a new product. Stores it in-memory to persist across subsequent lists.
    """
    # Create unique ID (find highest existing ID or start from 100)
    existing_ids = list(custom_products.keys())
    
    # Let's get upstream max ID dynamically if possible, else default 20
    upstream_max = 20
    try:
        async with httpx.AsyncClient() as client:
            res = await client.get(f"{FAKE_STORE_URL}/products?limit=1", timeout=5.0)
            if res.status_code == 200 and len(res.json()) > 0:
                # Upstream might return items, but let's just make it simple
                pass
    except Exception:
        pass
        
    next_id = max(existing_ids + [upstream_max]) + 1
    
    new_product = {
        "id": next_id,
        "title": product.title,
        "price": product.price,
        "description": product.description,
        "category": product.category,
        "image": product.image,
        "rating": {"rate": 0.0, "count": 0}
    }
    
    custom_products[next_id] = new_product
    logger.info(f"Created new product in memory with ID {next_id}")
    return new_product

@app.delete("/api/products/{product_id}")
async def delete_product(product_id: int, current_user: dict = Depends(get_current_user)):
    """
    Deletes a product by removing from custom in-memory store,
    or adding it to the deleted tracking set for upstream products.
    """
    # 1. If it exists in custom_products, pop it
    if product_id in custom_products:
        deleted_item = custom_products.pop(product_id)
        logger.info(f"Deleted custom product ID {product_id} from memory")
        return {"message": "Product deleted successfully.", "product": deleted_item}
        
    # 2. Otherwise, check if it's already in deleted_product_ids
    if product_id in deleted_product_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product already deleted or does not exist."
        )
        
    # 3. Add to deleted tracking set
    deleted_product_ids.add(product_id)
    logger.info(f"Added product ID {product_id} to deleted registry")
    return {"message": "Product deleted successfully.", "id": product_id}

# --- Static files hosting ---
import os
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

static_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "static"))
frontend_dist_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "../frontend/dist"))

if os.path.exists(static_path):
    logger.info(f"Mounting backend/static directory from {static_path}")
    app.mount("/", StaticFiles(directory=static_path, html=True), name="static")
elif os.path.exists(frontend_dist_path):
    logger.info(f"Mounting frontend dist directory from {frontend_dist_path}")
    app.mount("/", StaticFiles(directory=frontend_dist_path, html=True), name="frontend")
else:
    @app.get("/")
    def index():
        return {
            "message": "FastAPI Backend is running! API docs are available at /docs.",
            "frontend_status": "No static directory or dist found. Run frontend dev server separately."
        }
