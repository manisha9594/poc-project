# NexCart POC - React and Python FastAPI App

This is a simple full-stack project to show how to connect a React frontend with a Python backend.
The backend gets products and login data from the Fake Store API (https://fakestoreapi.com).

**Important Note:** The frontend does not call the Fake Store API directly. It calls our FastAPI backend, and the backend calls the Fake Store API. This makes the backend the integration layer.

---

## Tech Stack and Why I Used Them

### 1. Backend: Python with FastAPI
*   **FastAPI:** It is very easy to write, fast, and gives automatic Swagger API docs at `/docs` which is very useful for testing.
*   **JWT Decode:** Since the Fake Store API returns a mock token on login, the backend decodes the token payload to check if the user is authenticated.
*   **In-Memory DB:** The Fake Store API does not actually save new products or delete them. To make the app work like a real store during testing, I made simple in-memory list and set in the backend. When you add a new product or delete one, the backend saves the changes in memory and merges them with the API list.

### 2. Frontend: React.js (Vite)
*   **Vite:** Much faster to setup and run than Create React App. It also has a proxy configuration to send `/api` calls to the python backend easily.
*   **Vanilla CSS:** I used simple HSL variables and custom CSS to make a clean, modern dark-themed UI with cards, loader animations, and toast alerts.
*   **Zero-Build Version:** I also built a single-file React index.html page under `backend/static/` using CDN React and Babel. This allows you to run and check the whole app instantly in the browser even if you do not have Node.js installed on your computer.

---

## Project Folder Structure

```text
692026pythonfast/
├── backend/
│   ├── main.py            # FastAPI backend logic
│   ├── test_main.py       # Pytest unit tests for APIs
│   ├── requirements.txt   # Python packages (fastapi, httpx, uvicorn, pytest)
│   ├── Dockerfile         # Docker file for backend
│   └── static/
│       └── index.html     # Single-file React client (runs without Node.js)
├── frontend/
│   ├── index.html         # HTML template
│   ├── package.json       # React dependencies and build scripts
│   ├── vite.config.js     # Dev server proxy settings
│   └── src/
│       ├── main.jsx       # React mount entry
│       ├── App.jsx        # Main React component (Login, Catalog, Modals)
│       ├── api.js         # API call helpers
│       └── index.css      # Custom dark theme styles
├── docker-compose.yml     # Orchestration to run backend and static frontend in Docker
├── Python_React_POC.docx  # Requirements file
└── README.md              # Documentation (This file)
```

---

## How to Run the Project

### 1. Run the Backend (Python)
Open your terminal in the project directory:
```bash
# Optional: create a virtual environment
python -m venv venv

# Activate on Windows:
.\venv\Scripts\activate

# Install dependencies:
pip install -r backend/requirements.txt

# Start the server:
python -m uvicorn backend.main:app --reload --port 8000
```
*   The backend will start at `http://127.0.0.1:8000`.
*   You can test API endpoints in your browser at `http://127.0.0.1:8000/docs`.

### 2. Run the Frontend (React.js)
Open a new terminal in the `frontend` folder:
```bash
cd frontend

# Install package dependencies:
npm install

# Start Vite dev server:
npm run dev
```
*   The React app will open at `http://localhost:3000`.
*   All `/api` requests are automatically proxied to the python server.

### 3. Run with Docker (Fastest way to test)
If you have Docker and Docker Compose installed:
```bash
docker-compose up --build
```
*   Open `http://localhost:8000` in your browser. It hosts the backend API and serves the React frontend client directly.

---

## Test Login Credentials
Since authentication is verified using Fake Store API users, you can use these mock credentials to log in:
*   **Username:** `mor_2314`
*   **Password:** `83r5^_`

---

## Running Backend Tests
I wrote 8 automated unit tests for checking auth proxying, state management, and api fallbacks. You can run them using:
```bash
python -m pytest backend/test_main.py -v
```
