# Full-Stack Docker Compose Development Environment

A production-ready, standardized development environment blueprint that orchestrates a multi-service full-stack application using a single command. This configuration mitigates local dependency issues and guarantees architectural parity across different development environments.

---

## 1. Problem Statement

Modern full-stack applications heavily rely on a distributed ecosystem of specialized services: databases, key-value stores, asynchronous message brokers, and reverse proxies. When onboarding software engineers or moving across machines, the traditional configuration strategy introduces significant bottlenecks:

* **"Works on my Machine" Syndrome:** Discrepancies in local OS architectures, runtime engine versions (Node.js, Postgres), and environment configurations lead to non-reproducible runtime bugs.
* **Host Environment Pollution:** Installing complex software packages locally (e.g., native PostgreSQL, Redis, RabbitMQ) litters background processes and manages system ports inefficiently.
* **Configuration Drift:** Manually executing step-by-step connection parameters across distinct codebases inevitably leads to misconfigured credentials and connectivity failures.
* **Brittle Initialization Order:** Starting services manually can cause downstream applications (like APIs) to crash if they attempt to connect to upstream databases or message brokers before those systems are fully initialized and ready to receive traffic.

---

## 2. Approach

To address these pain points, this project containerizes every single architectural boundary and encapsulates them into a declarative multi-container specification using **Docker Compose**.

The engineering architecture implements the following robust paradigms:

1. **True Health Checks & Strict Dependency Ordering:** Moving away from standard, naive container startup orders, this project implements custom container-level health validation checks (`pg_isready`, `redis-cli ping`, `rabbitmq-diagnostics`). The application server strictly waits for infrastructure readiness (`service_healthy`) before initializing its runtime.
2. **Isolated Bridge Networking:** All service runtimes communicate exclusively within an isolated, named virtual overlay network. External ports are closed to the host machine unless explicitly required, ensuring a secure and minimal attack surface.
3. **Encapsulated Environment Scoping:** Production variables, access control credentials, and service configurations are completely externalized into automated environment structures (`.env`), decoupling operations from business-logic application source code.
4. **Layered Compositions for Multi-Stage Execution:** By separating fundamental definitions (`docker-compose.yml`) from runtime development requirements (`docker-compose.override.yml`), we achieve a modular infrastructure that handles local asset synchronization and *hot-reloading* seamlessly.

---

## 3. Architecture Diagram

The diagram below illustrates how client traffic passes through an unified reverse proxy gatekeeper and routes internally to individual sandboxed services via Docker's internal DNS naming layer:

```mermaid
graph TD
    Client[Client / Web Browser] -->|Port 80| Nginx[Nginx Reverse Proxy]
    
    subgraph Isolated Docker Named Network: fullstack-network
        Nginx -->|/| Frontend[React Frontend: Port 3000]
        Nginx -->|/api| Backend[Node.js Backend: Port 5000]
        
        Backend -->|Health Dependent| Postgres[(PostgreSQL: Port 5432)]
        Backend -->|Health Dependent| Redis[(Redis Cache: Port 6379)]
        Backend -->|Health Dependent| RabbitMQ[RabbitMQ Broker: Port 5672]
    end

    Adminer[Adminer DB GUI: Port 8080] -->|External Access| Postgres
    Client -->|Management Access: Port 15672| RabbitMQ

    subgraph Persistent Storage
        Postgres --> Volume[(postgres_data Volume)]
    end

```

---

## 4. Tech Stack & Justification

| Technology | Role | Justification for Selection |
| --- | --- | --- |
| **Nginx** | Reverse Proxy / API Gateway | Acts as a single entry point for client requests, preventing Cross-Origin Resource Sharing (CORS) complications during development by serving frontend assets and backend endpoints from the same hostname. |
| **React (Vite)** | Frontend Framework | High-performance Single Page Application (SPA) compiler. Vite leverages native ES modules to deliver fast Hot Module Replacement (HMR), ideal for fast feedback loops inside Docker containers. |
| **Node.js (Express)** | Backend Engine | Lightweight event-driven architecture that naturally manages simultaneous non-blocking asynchronous system connections to database pools, socket caches, and event message brokers. |
| **PostgreSQL** | Relational Database | ACID-compliant enterprise-grade storage engine for persisting structural domains reliably across long-term states. |
| **Redis** | Key-Value Cache layer | Ultra-low latency memory data store utilized to cache heavily queried data aggregates and offload computing tasks from the database layer. |
| **RabbitMQ** | Asynchronous Message Broker | Standardized AMQP enterprise messaging system to decouple inter-service operations, manage background worker queues, and structure event-driven systems. |
| **Adminer** | Database Administration GUI | A single-file, highly lightweight database client that substitutes heavy desktop programs (like pgAdmin or DBeaver) without draining local hardware resources. |

---

## 5. Step-by-Step Implementation Guide

### Step 1: Directory Setup & Environment Configuration

Execute the initialization command via terminal to structure the architecture's modular layout.

```bash
mkdir fullstack-docker-compose
cd fullstack-docker-compose
mkdir frontend backend nginx

```

Create a **`.env`** file at the root level directory to isolate configuration fields:

```env
# Database PostgreSQL Configuration
POSTGRES_USER=admin
POSTGRES_PASSWORD=supersecretpassword
POSTGRES_DB=fullstack_db
POSTGRES_PORT=5432

# Redis Configuration
REDIS_PORT=6379

# RabbitMQ Configuration
RABBITMQ_DEFAULT_USER=guest
RABBITMQ_DEFAULT_PASS=guestpassword
RABBITMQ_PORT=5672
RABBITMQ_UI_PORT=15672

# Application Ports
FRONTEND_PORT=3000
BACKEND_PORT=5000
NGINX_PORT=80
ADMINER_PORT=8080

```

### Step 2: Codebase & Dockerfile Setup

#### A. Backend Service Setup

Navigate into the `backend/` directory and create the three core files to construct the micro-application server stack.

`backend/package.json`:

```json
{
  "name": "backend",
  "version": "1.0.0",
  "main": "server.js",
  "scripts": {
    "start": "node server.js",
    "dev": "node --watch server.js"
  },
  "dependencies": {
    "express": "^4.19.2",
    "pg": "^8.11.5",
    "redis": "^4.6.13",
    "amqplib": "^0.10.4"
  }
}

```

`backend/server.js`:

```javascript
const express = require('express');
const app = express();
const PORT = process.env.PORT || 5000;

app.get('/api', (req, res) => {
  res.json({ 
    status: "success", 
    message: "Hello from the Node.js Backend!" 
  });
});

app.listen(PORT, () => {
  console.log(`Backend engine active on port ${PORT}`);
});

```

`backend/Dockerfile`:

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 5000
CMD ["npm", "run", "dev"]

```

#### B. Frontend Service Setup

Navigate to the `frontend/` directory and generate files for the user interface.

`frontend/package.json`:

```json
{
  "name": "frontend",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "vite build"
  },
  "dependencies": {
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "vite": "^5.2.11"
  }
}

```

`frontend/index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Fullstack Dockerized Environment</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>

```

Create a new inner directory structural leaf path: `frontend/src/` and place `main.jsx` inside it:

`frontend/src/main.jsx`:

```javascript
import React from 'react'
import ReactDOM from 'react-dom/client'

function App() {
  return (
    <div style={{ textAlign: 'center', marginTop: '50px', fontFamily: 'sans-serif' }}>
      <h1>React Frontend Running! 🚀</h1>
      <p>Full Stack Docker Compose Environment initialized successfully.</p>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

```

`frontend/Dockerfile`:

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev", "--", "--port", "3000"]

```

### Step 3: Reverse Proxy Configuration (Nginx)

Navigate to the `nginx/` folder. This layer aggregates internal endpoints to streamline host networking interfaces.

`nginx/default.conf`:

```nginx
server {
    listen 80;

    # Dynamic Proxying to React UI Frontend Dev Engine
    location / {
        proxy_pass http://frontend:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Gateway Routing to Express Application API
    location /api {
        proxy_pass http://backend:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

```

`nginx/Dockerfile`:

```dockerfile
FROM nginx:1.25-alpine
RUN rm /etc/nginx/conf.d/default.conf
COPY default.conf /etc/nginx/conf.d/default.conf
EXPOSE 80

```

### Step 4: Multi-Container Orchestration (Docker Compose)

Create the orchestration declaration engine at your root level repository layer.

`docker-compose.yml`:

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    container_name: fullstack_postgres
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    networks:
      - fullstack-network
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: fullstack_redis
    networks:
      - fullstack-network
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 5

  rabbitmq:
    image: rabbitmq:3-management-alpine
    container_name: fullstack_rabbitmq
    environment:
      RABBITMQ_DEFAULT_USER: ${RABBITMQ_DEFAULT_USER}
      RABBITMQ_DEFAULT_PASS: ${RABBITMQ_DEFAULT_PASS}
    ports:
      - "${RABBITMQ_UI_PORT}:15672"
    networks:
      - fullstack-network
    healthcheck:
      test: ["CMD", "rabbitmq-diagnostics", "-q", "check_running"]
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    build: ./backend
    container_name: fullstack_backend
    environment:
      PORT: ${BACKEND_PORT}
      POSTGRES_HOST: postgres
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    networks:
      - fullstack-network
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
      rabbitmq:
        condition: service_healthy

  frontend:
    build: ./frontend
    container_name: fullstack_frontend
    networks:
      - fullstack-network
    depends_on:
      - backend

  nginx:
    build: ./nginx
    container_name: fullstack_nginx
    ports:
      - "${NGINX_PORT}:80"
    networks:
      - fullstack-network
    depends_on:
      - frontend
      - backend

  adminer:
    image: adminer:latest
    container_name: fullstack_adminer
    ports:
      - "${ADMINER_PORT}:8080"
    networks:
      - fullstack-network
    depends_on:
      postgres:
        condition: service_healthy

networks:
  fullstack-network:
    driver: bridge

volumes:
  postgres_data:
    driver: local

```

### Step 5: Development Overrides

Create this configuration to bind internal mount tracks directly into operational folders. This allows files compiled outside docker environments to propagate changes across environments in real-time.

`docker-compose.override.yml`:

```yaml
version: '3.8'

services:
  backend:
    volumes:
      - ./backend:/app
      - /app/node_modules

  frontend:
    volumes:
      - ./frontend:/app
      - /app/node_modules

```

---

## 6. How to Run & Access Services

### Booting up the Environment

Execute the initialization command directly at the root folder of your workspace project path:

```bash
docker compose up --build

```

To shutdown operations safely, close any operational processes using standard interruption bindings, or execute the following clear path via a split terminal shell window:

```bash
docker compose down

```

### Access Ports Mapping Matrix

| Operational Component | Target URL Portal | Host Port Access | Network Communication Role |
| --- | --- | --- | --- |
| **Nginx Web Gateway** | [http://localhost](https://www.google.com/search?q=http://localhost) | `80` | External Gateway entry interface |
| **React App Frontend** | Routed implicitly via Nginx Gateway | `3000` (Internal Proxy) | Application view interface canvas |
| **Node.js Express API** | [http://localhost/api](https://www.google.com/search?q=http://localhost/api) | `5000` (Internal Proxy) | Engine core system route handler |
| **Adminer Engine Console** | [http://localhost:8080](https://www.google.com/search?q=http://localhost:8080) | `8080` | Relational Storage management GUI |
| **RabbitMQ Admin Panel** | [http://localhost:15672](https://www.google.com/search?q=http://localhost:15672) | `15672` | Real-time AMQP messaging event monitor |

---

## 7. Lessons Learned & Troubleshooting

During structural orchestration iterations, several key design paradigms were established to resolve complex environment conflicts:

### 1. The Race Condition Pitfall (`depends_on` vs `healthcheck`)

> **What went wrong:** Initially, utilizing basic string list declarations for dependencies (`depends_on: - postgres`) caused the Node.js service to crash frequently during initial setup.
> **Why it happened:** Docker’s base dependencies specification only monitors whether the target container has *started*, not whether the engine inside it is ready to receive requests. PostgreSQL requires several seconds to initialize internally, during which the Node.js backend would try to connect and crash immediately.
> **The Resolution:** Switched to strict structured health monitoring properties. By pairing a robust `healthcheck` script with `condition: service_healthy` inside `depends_on`, downstream API nodes remain stalled until upstream target ports pass connectivity validations successfully.

### 2. Node Modules Locking & Cache Strategy

> **What went wrong:** Applying mount properties to runtime development folders obscured compiled node libraries, resulting in missing module exceptions.
> **Why it happened:** In standard volume binding operations (`./backend:/app`), a host folder can completely overwrite an existing destination folder inside a container. If a host folder lacks compiled dependencies, it will mask the modules installed during the container build stage.
> **The Resolution:** Added anonymous sub-volume overrides (`- /app/node_modules`). This configuration instructs Docker to store the internal container library path in a dedicated storage area, preventing local file changes from overwriting it.

### 3. Loopback Inversion inside Container Topologies

> **What went wrong:** Initial configurations where services attempted connections via `localhost:5432` or explicit machine IP scopes failed immediately.
> **Why it happened:** Within a containerized ecosystem, `localhost` resolves to that individual container's isolated context rather than the parent machine's loopback interface.
> **The Resolution:** Implemented named container bridging network domains. This configuration allows services to locate each other dynamically using their container names as domain endpoints (e.g., `postgres` or `redis`), leveraging Docker's internal DNS routing layer.
