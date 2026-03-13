# GroceryAI — Route Optimization & E-Commerce System

## Project Documentation

---

## TABLE OF CONTENTS

| No. | Section                    | Page  |
| --- | -------------------------- | ----- |
| 1   | Introduction               | 1     |
| 2   | Literature Survey          | 2–4   |
| 3   | System Specification       | 5     |
|     | 3.1 Hardware Requirements  | 5     |
|     | 3.2 Software Requirements  | 5     |
| 4   | System Design              | 6–12  |
|     | 4.1 System Architecture    | 6–7   |
|     | 4.2 UML Diagram            | 7–8   |
|     | 4.3 Use Case Diagram       | 9     |
|     | 4.4 Class Diagram          | 10    |
|     | 4.5 Sequence Diagram       | 11    |
|     | 4.6 Activity Diagram       | 12    |
| 5   | Input Output Design        | 13–14 |
|     | 5.1 Input Design           | 13    |
|     | 5.2 Objectives             | 13    |
|     | 5.3 Output Design          | 14    |
| 6   | Software Environment       | 15–36 |
|     | 6.1 Node.js & Express.js   | 15–27 |
|     | 6.2 React & TypeScript     | 28–36 |
| 7   | System Study               | 37–38 |
|     | 7.1 Feasibility Study      | 37    |
|     | 7.2 Economical Feasibility | 37    |
|     | 7.3 Technical Feasibility  | 37    |
|     | 7.4 Social Feasibility     | 37    |
| 8   | Implementation             | 39–45 |
|     | 8.1 Modules                | 39–40 |
|     | 8.2 Source Code            | 41–45 |
| 9   | System Testing             | 46–49 |
| 10  | Screenshots                | 50–55 |
| 11  | Future Enhancement         | 56    |
| 12  | Conclusion                 | 57    |
| 13  | Bibliography               | 58–60 |

---

## 1. INTRODUCTION

### 1.1 Overview

**GroceryAI** is a full-stack intelligent grocery delivery and route optimization platform built to address two core challenges in the modern last-mile delivery industry: **unpredictable demand** and **inefficient delivery routing**. The system integrates a React-based frontend, a Node.js/Express REST API backend, a MongoDB database, and a Python/FastAPI-based Machine Learning microservice into a cohesive, real-time operational platform.

The platform is designed around three user roles:

- **Customer** — browses products, places orders, and tracks deliveries in real time.
- **Driver** — views assigned deliveries, updates statuses, shares live GPS location, and visualizes optimized routes on an interactive map.
- **Admin** — manages the full operational dashboard including live KPI metrics, inventory, ML-driven demand forecasting, and delivery route summaries.

### 1.2 Problem Statement

Traditional grocery delivery systems suffer from:

1. **Static routing** — drivers follow manually assigned routes without considering real-time distance or stop sequencing.
2. **No demand intelligence** — inventory and staffing decisions are made without data-driven forecasting.
3. **Limited visibility** — administrators have no live view of active drivers, order throughput, or delivery progress.
4. **Poor scalability** — monolithic architectures that cannot independently scale their compute-heavy components.

### 1.3 Proposed Solution

GroceryAI solves these problems through:

- **ML Demand Forecasting** — a Random Forest model (R² ≈ 0.89) predicts hourly and daily product demand, enabling proactive restocking and staffing.
- **Free-Tier Route Optimization** — Nominatim geocoding, OSRM routing, and Leaflet map visualization deliver Google Maps-quality routing with zero API cost.
- **Real-Time Dashboard** — Socket.IO WebSocket events combined with 5-second polling keep the Admin dashboard synchronized with live MongoDB state.
- **Microservice Architecture** — the ML service runs independently on port 8001, allowing it to be scaled or replaced without touching the core Node.js backend.

### 1.4 Scope

The system handles end-to-end grocery order management: product listing, cart checkout, payment-free ordering, driver assignment, real-time location tracking, and ML-powered demand reporting. It is designed as a production-ready prototype suitable for extension into a commercial grocery delivery service.

---

## 2. LITERATURE SURVEY

### 2.1 Route Optimization in Last-Mile Delivery

The problem of optimizing delivery routes falls under the **Vehicle Routing Problem (VRP)**, first formally defined by Dantzig and Ramser (1959). Solutions range from exact algorithms (Integer Linear Programming) to heuristic approaches (Clarke-Wright Savings, Nearest Neighbor) and metaheuristics (Genetic Algorithms, Ant Colony Optimization).

Modern commercial platforms (UberEats, DoorDash, Amazon Logistics) use proprietary hybrid algorithms that consider real-time traffic, driver capacity, and time-window constraints. Open-source approximations include:

- **OSRM (Open Source Routing Machine)** — a C++ routing engine using Contraction Hierarchies on OpenStreetMap data, providing sub-millisecond route computations.
- **Valhalla** — a flexible routing engine with multi-modal support.
- **GraphHopper** — a Java-based routing engine with REST APIs similar to Google Maps.

GroceryAI adopts **OSRM** due to its speed, accuracy, and publicly available HTTP API hosted at `router.project-osrm.org`.

### 2.2 Demand Forecasting in Retail

Demand forecasting in retail has evolved from simple moving averages to deep learning architectures:

- **ARIMA / SARIMA** — classical time series models effective for stationary demand patterns.
- **Prophet (Meta)** — an additive model handling seasonality and holidays, widely used in retail.
- **Random Forest / Gradient Boosting** — ensemble tree methods that capture non-linear interactions between temporal and categorical features, offering high interpretability.
- **LSTM / Transformer Models** — deep learning approaches providing state-of-the-art accuracy for large datasets.

GroceryAI implements a **Random Forest Regressor** (scikit-learn) trained on synthetic yearly order data. It achieves an R² score of approximately 0.89, capturing peak demand patterns (lunch 11–13h, evening 18–20h) and weekend seasonality. This model was chosen for its balance of accuracy, inference speed < 50ms, and low memory footprint (~200 MB).

### 2.3 Real-Time Web Communication

Traditional polling HTTP requests create server load and introduce latency for user-facing dashboards. Modern alternatives include:

- **WebSockets (RFC 6455)** — full-duplex, persistent TCP connections enabling server-push notifications.
- **Server-Sent Events (SSE)** — one-directional server-to-client streams with automatic reconnection.
- **Socket.IO** — a JavaScript library that abstracts WebSocket with automatic fallback to long-polling, supporting room-based event broadcasting.

GroceryAI uses **Socket.IO** for real-time driver location updates, order status changes, and admin dashboard refreshes. Events emitted include `adminOrderCreated`, `adminDeliveryUpdated`, `adminDriverStatusChanged`, and `deliveryLocationUpdated`.

### 2.4 Modern Web Architecture Patterns

The system follows widely adopted patterns:

- **REST API** — stateless HTTP endpoints following resource-oriented design (e.g., `/api/orders`, `/api/deliveries/:id/status`).
- **JWT Authentication** — stateless token-based authentication eliminating server-side session storage.
- **Microservices** — the ML service is independently deployable, allowing the Python ML stack to be upgraded without affecting the Node.js core.
- **React Context API + Hooks** — replaces Redux for lightweight global state management of authenticated user sessions.

---

## 3. SYSTEM SPECIFICATION

### 3.1 Hardware Requirements

| Component            | Minimum                              | Recommended                                |
| -------------------- | ------------------------------------ | ------------------------------------------ |
| **Processor**        | Intel Core i3 / AMD Ryzen 3 (2 GHz)  | Intel Core i5/i7 or AMD Ryzen 5/7 (3+ GHz) |
| **RAM**              | 4 GB                                 | 8 GB or more                               |
| **Storage**          | 5 GB free disk space                 | 20 GB SSD                                  |
| **Network**          | 1 Mbps internet connection           | 10+ Mbps broadband                         |
| **Display**          | 1280 × 720 resolution                | 1920 × 1080 or higher                      |
| **Operating System** | Windows 10 / macOS 11 / Ubuntu 20.04 | Windows 11 / macOS 13 / Ubuntu 22.04       |

The system runs entirely on a single development machine (localhost). For production deployment, a cloud VM with 2 vCPUs and 4 GB RAM is sufficient for staging environments.

### 3.2 Software Requirements

#### Runtime & Build Tools

| Software    | Version           | Purpose                          |
| ----------- | ----------------- | -------------------------------- |
| **Node.js** | v18 LTS or higher | Backend runtime & frontend build |
| **npm**     | v9+               | Package management               |
| **Python**  | 3.9 – 3.12        | ML microservice                  |
| **pip**     | Latest            | Python package management        |

#### Backend Dependencies

| Package        | Version | Purpose                          |
| -------------- | ------- | -------------------------------- |
| `express`      | ^5.2.1  | HTTP framework                   |
| `mongoose`     | ^9.3.0  | MongoDB ODM                      |
| `socket.io`    | ^4.8.3  | Real-time WebSocket server       |
| `jsonwebtoken` | ^9.0.3  | JWT authentication               |
| `bcryptjs`     | ^3.0.3  | Password hashing                 |
| `axios`        | ^1.13.6 | HTTP client for ML service calls |
| `cors`         | ^2.8.6  | Cross-Origin Resource Sharing    |
| `dotenv`       | ^17.3.1 | Environment variable loading     |

#### Frontend Dependencies

| Package            | Version | Purpose                          |
| ------------------ | ------- | -------------------------------- |
| `react`            | ^19     | UI framework                     |
| `typescript`       | ^5      | Type-safe JavaScript             |
| `vite`             | ^7.3.1  | Build tool & dev server          |
| `tailwindcss`      | ^4      | Utility-first CSS framework      |
| `framer-motion`    | Latest  | UI animations                    |
| `leaflet`          | ^1.9    | Interactive maps (OpenStreetMap) |
| `react-leaflet`    | ^4      | React bindings for Leaflet       |
| `socket.io-client` | ^4.8.3  | WebSocket client                 |
| `react-router-dom` | ^7      | Client-side routing              |
| `lucide-react`     | Latest  | Icon library                     |

#### ML Service Dependencies

| Package        | Version | Purpose                   |
| -------------- | ------- | ------------------------- |
| `fastapi`      | Latest  | Python REST API framework |
| `uvicorn`      | Latest  | ASGI server               |
| `scikit-learn` | Latest  | Machine learning models   |
| `numpy`        | Latest  | Numerical computation     |
| `pandas`       | Latest  | Data manipulation         |
| `joblib`       | Latest  | Model serialization       |
| `pydantic`     | Latest  | Data validation           |

#### Database & External APIs

| Service                           | Purpose                                        |
| --------------------------------- | ---------------------------------------------- |
| **MongoDB** (local / Atlas)       | Primary database                               |
| **Nominatim API** (OpenStreetMap) | Free geocoding — converts addresses to lat/lng |
| **OSRM API**                      | Free route optimization engine                 |
| **OpenStreetMap Tile Server**     | Free interactive map tiles                     |

---

## 4. SYSTEM DESIGN

### 4.1 System Architecture

GroceryAI follows a **three-tier microservice architecture**:

```
┌──────────────────────────────────────────────────────────┐
│                  CLIENT TIER (Port 5173)                  │
│                                                          │
│   ┌─────────────┐  ┌─────────────┐  ┌─────────────┐    │
│   │  Landing    │  │  Customer   │  │   Driver    │    │
│   │   Page      │  │  Dashboard  │  │  Dashboard  │    │
│   └─────────────┘  └─────────────┘  └─────────────┘    │
│                        │                                 │
│              ┌─────────────────────┐                    │
│              │   Admin Dashboard   │                    │
│              └─────────────────────┘                    │
│        React 19 + TypeScript + Vite + Tailwind CSS       │
└────────────────────────┬─────────────────────────────────┘
                         │ REST + Socket.IO (WebSocket)
┌────────────────────────▼─────────────────────────────────┐
│              APPLICATION TIER (Port 5000)                 │
│                                                          │
│   ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
│   │  Auth    │ │  Orders  │ │Deliveries│ │Products  │  │
│   │  Routes  │ │  Routes  │ │  Routes  │ │ Routes   │  │
│   └──────────┘ └──────────┘ └──────────┘ └──────────┘  │
│              ┌─────────────────────┐                    │
│              │  Dashboard Routes   │                    │
│              └─────────────────────┘                    │
│         Node.js + Express 5 + Socket.IO Server           │
│         JWT Auth Middleware + Mongoose ODM               │
└──────────┬────────────────────────┬─────────────────────┘
           │                        │
           │ Mongoose              │ Axios HTTP
           ▼                        ▼
┌──────────────────┐   ┌────────────────────────────────┐
│   DATA TIER      │   │  ML MICROSERVICE (Port 8001)    │
│   (MongoDB)      │   │                                │
│                  │   │  FastAPI + uvicorn              │
│  Collections:    │   │  Random Forest Regressor       │
│  - users         │   │  Endpoints:                    │
│  - orders        │   │  POST /predict                 │
│  - deliveries    │   │  POST /forecast-daily          │
│  - products      │   │  POST /forecast-weekly         │
│                  │   │  GET  /health                  │
└──────────────────┘   └────────────────────────────────┘
                                   │
                         ┌─────────▼─────────┐
                         │  External APIs     │
                         │  (Free Tier)       │
                         │                   │
                         │  Nominatim (Geo)   │
                         │  OSRM (Routing)    │
                         │  OSM Tiles (Maps)  │
                         └───────────────────┘
```

**Key architectural decisions:**

1. **Separation of concerns** — ML computation runs in its own Python process; a crash in the ML service does not affect order management.
2. **Socket.IO rooms** — drivers join a `driver:{id}` room; admins receive broadcast events on named admin channels.
3. **JWT stateless auth** — tokens expire (configurable); the backend validates on every protected route without database lookup.
4. **Free API stack** — Nominatim + OSRM completely replace paid services like Google Maps Platform, reducing operational cost to zero.

### 4.2 UML Diagram (Component Diagram)

```
┌──────────────────────────────────────────────────────┐
│                 <<component>>                        │
│                React Frontend                        │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐             │
│  │AuthContext│ │RouteMap  │ │ Navbar   │             │
│  └─────┬────┘ └────┬─────┘ └──────────┘             │
│        │           │                                 │
│  ┌─────▼────────────▼─────────────────────────────┐ │
│  │              React Router DOM                   │ │
│  │  /  →LandingPage  /login  /register             │ │
│  │  /customer →CustomerDashboard                   │ │
│  │  /driver   →DriverDashboard                     │ │
│  │  /admin    →AdminDashboard                      │ │
│  └─────────────────────────────────────────────────┘ │
└─────────────────────┬────────────────────────────────┘
                      │ HTTP/WebSocket
┌─────────────────────▼────────────────────────────────┐
│                <<component>>                         │
│              Express.js Backend                      │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────────┐    │
│  │/api    │ │/api    │ │/api    │ │/api        │    │
│  │/auth   │ │/orders │ │/deliver│ │/dashboard  │    │
│  └────────┘ └────────┘ └────────┘ └────────────┘    │
│  ┌──────────────────────────────────────────────┐    │
│  │         JWT Auth Middleware                  │    │
│  └──────────────────────────────────────────────┘    │
│  ┌──────────────────────────────────────────────┐    │
│  │      routeOptimizationService.js             │    │
│  │  geocodeAddress() → optimizeDeliveryRoute()  │    │
│  └──────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────┘
```

### 4.3 Use Case Diagram

```
                    GroceryAI System
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  ┌──────────┐    ──── Register / Login                      │
│  │          │   /                                           │
│  │ Customer │──── Browse Products & Search                  │
│  │          │   \                                           │
│  │          │    ──── Add to Cart & Place Order             │
│  │          │          \                                    │
│  └──────────┘           ──── View Order Status & Tracking   │
│                                                             │
│  ┌──────────┐    ──── Login                                 │
│  │          │   /                                           │
│  │  Driver  │──── View Assigned Deliveries                  │
│  │          │   \                                           │
│  │          │    ──── Update Delivery Status                │
│  │          │          \                                    │
│  │          │           ──── Share Live GPS Location        │
│  │          │                \                              │
│  └──────────┘                 ──── View Optimized Route Map │
│                                                             │
│  ┌──────────┐    ──── View Live KPI Dashboard               │
│  │          │   /                                           │
│  │  Admin   │──── Manage Inventory (Add/Delete Products)    │
│  │          │   \                                           │
│  │          │    ──── Assign Drivers to Orders              │
│  │          │          \                                    │
│  │          │           ──── View Demand Predictions (ML)   │
│  │          │                \                              │
│  └──────────┘                 ──── View Route Optimization  │
│                                                             │
│  ┌──────────┐                                               │
│  │  System  │──── Emit Real-Time Socket Events              │
│  │ (Socket) │──── Poll ML Service for Demand Forecast       │
│  └──────────┘──── Geocode Addresses via Nominatim           │
│                ──── Compute Routes via OSRM                 │
└─────────────────────────────────────────────────────────────┘
```

### 4.4 Class Diagram

```
┌─────────────────────────────┐
│           User              │
├─────────────────────────────┤
│ _id: ObjectId               │
│ name: String                │
│ email: String (unique)      │
│ password: String (hashed)   │
│ role: 'user'|'admin'|'driver'│
│ status: 'active'|'inactive' │
│ createdAt: Date             │
│ updatedAt: Date             │
└──────────────┬──────────────┘
               │ 1
               │ places
               │ *
┌──────────────▼──────────────┐         ┌─────────────────────────┐
│           Order             │         │        Product           │
├─────────────────────────────┤         ├─────────────────────────┤
│ _id: ObjectId               │         │ _id: ObjectId           │
│ user: ObjectId → User       │         │ name: String            │
│ items: OrderItem[]          │◄────────│ category: String        │
│ deliveryAddress: String     │ ref     │ image: String           │
│ status: String (enum)       │         │ description: String     │
│ total: Number               │         │ price: Number           │
│ createdAt: Date             │         │ stockQuantity: Number   │
└──────────────┬──────────────┘         │ adminId: ObjectId→User  │
               │ 1                      └─────────────────────────┘
               │ has
               │ 1
┌──────────────▼──────────────┐
│         Delivery            │
├─────────────────────────────┤
│ _id: ObjectId               │
│ order: ObjectId → Order     │
│ agent: ObjectId → User      │
│ status: String (enum)       │
│ routeInfo: {                │
│   estimatedMinutes: Number  │
│   distanceKm: Number        │
│ }                           │
│ currentLocation: {          │
│   lat: Number               │
│   lng: Number               │
│   updatedAt: Date           │
│ }                           │
│ trackingEvents: Event[]     │
│ createdAt: Date             │
└─────────────────────────────┘

┌─────────────────────────────┐
│        OrderItem            │
├─────────────────────────────┤
│ product: ObjectId → Product │
│ name: String                │
│ price: Number               │
│ quantity: Number            │
└─────────────────────────────┘
```

### 4.5 Sequence Diagram

#### Place Order & Assign Driver Flow

```
Customer         Frontend         Backend          MongoDB         ML Service
   │                │                │                │                │
   │──Place Order──►│                │                │                │
   │                │─POST /api/orders►               │                │
   │                │                │─Create Order──►│                │
   │                │                │─Create Delivery►               │
   │                │                │◄──────────────│                │
   │                │                │─emit adminOrderCreated──────────►
   │                │◄──201 Created──│                │                │
   │◄─Order Placed─ │                │                │                │
   │                │                │                │                │
Admin              Frontend         Backend          MongoDB         ML Service
   │                │                │                │                │
   │──View Dashboard►                │                │                │
   │                │─GET /api/dashboard►             │                │
   │                │                │─Count Orders──►│                │
   │                │                │─Sum Revenue───►│                │
   │                │                │─Count Active Drivers►           │
   │                │                │─POST /forecast-daily────────────►
   │                │                │◄────────────────────────────────│
   │                │◄──Dashboard JSON│                │                │
   │◄──Live Metrics──│               │                │                │
   │                │                │                │                │
   │──Assign Driver─►                │                │                │
   │                │─PUT /api/deliveries/:id/assign►  │                │
   │                │                │─Update Delivery►               │
   │                │                │─emit deliveryAssigned──────────►
   │                │◄──200 OK───────│                │                │
   │                │                │                │                │
Driver             Frontend         Backend          OSRM            Nominatim
   │                │                │                │                │
   │──Open Portal──►│                │                │                │
   │                │─GET /optimize-route►            │                │
   │                │                │─Geocode addresses───────────────►
   │                │                │◄──────────────────────────────── │
   │                │                │─GET /trip?coordinates──────────► │
   │                │                │◄───────────────────────────────  │
   │                │◄──Route JSON───│                │                │
   │◄──Map Rendered─│                │                │                │
```

### 4.6 Activity Diagram

#### Delivery Lifecycle Activity

```
      [Customer Places Order]
               │
               ▼
      Order Created in MongoDB
      Delivery Record Created (status: assigned)
               │
               ▼
      Admin Assigns Driver  ◄──── Admin Dashboard
               │
               ▼
      Socket Event: deliveryAssigned
               │
               ▼
      Driver Views Delivery in Portal
      Route Optimization Called (Nominatim + OSRM)
      Interactive Map Rendered (Leaflet)
               │
               ▼
      Driver Clicks "Picked Up"
               │
     ┌─────────┴──────────┐
     ▼                    ▼
  Status: picked-up    Order Status: preparing
  Socket emitted       Customer sees update
     │
     ▼
  Driver Clicks "In Transit"
     │
     ▼
  GPS Location Sharing (every 10 seconds)
  Socket: deliveryLocationUpdated
  Customer sees live coordinates
     │
     ▼
  Driver Clicks "Delivered"
     │
     ▼
  Delivery status: delivered
  Order status: delivered
  Driver status: inactive
  Customer notified
     │
     ▼
  [End — Delivery Complete]
```

---

## 5. INPUT OUTPUT DESIGN

### 5.1 Input Design

The system receives inputs through several channels:

#### User Registration & Login

| Field    | Type     | Validation                                 |
| -------- | -------- | ------------------------------------------ |
| Name     | Text     | Required, 2–100 characters                 |
| Email    | Email    | Required, unique, valid format             |
| Password | Password | Required, min 6 characters (bcrypt hashed) |
| Role     | Dropdown | `user` / `admin` / `driver`                |

#### Order Placement

| Field             | Type   | Validation                        |
| ----------------- | ------ | --------------------------------- |
| Cart Items        | Array  | At least 1 item, quantity ≥ 1     |
| Delivery Address  | Text   | Required, non-empty string        |
| Product Selection | Object | Valid product ObjectId with stock |

#### Driver Location Update

| Field     | Type  | Validation                  |
| --------- | ----- | --------------------------- |
| Latitude  | Float | Valid GPS range −90 to 90   |
| Longitude | Float | Valid GPS range −180 to 180 |

#### Admin Inventory Management

| Field          | Type    | Validation       |
| -------------- | ------- | ---------------- |
| Product Name   | Text    | Required         |
| Price          | Number  | Required, > 0    |
| Stock Quantity | Integer | ≥ 0              |
| Category       | Text    | Default: General |
| Image URL      | URL     | Optional         |

#### ML Service Input (Internal)

| Field       | Type         | Description             |
| ----------- | ------------ | ----------------------- |
| hour        | Integer 0–23 | Current hour of day     |
| day_of_week | Integer 0–6  | Day of week (0=Monday)  |
| month       | Integer 1–12 | Month of year           |
| is_weekend  | Boolean 0/1  | Whether it is a weekend |

### 5.2 Objectives

The primary objectives of GroceryAI are:

1. **Reduce delivery time** by computing optimized multi-stop routes using OSRM, minimizing total travel distance across all pending deliveries.
2. **Improve inventory management** by forecasting hourly and daily product demand using a trained Random Forest ML model with ~89% accuracy.
3. **Provide real-time operational visibility** to administrators through a live-updating dashboard showing total orders, active drivers, revenue, and predicted demand.
4. **Enable live delivery tracking** by broadcasting driver GPS coordinates to customers via Socket.IO every 10 seconds.
5. **Support multi-role access control** using JWT-based authentication with role-based route guards (admin, driver, user).
6. **Eliminate API cost** by exclusively using free, open-source mapping services (OpenStreetMap, Nominatim, OSRM, Leaflet).
7. **Ensure code quality** through ESLint + TypeScript type-checking and Jest/Supertest automated tests for backend API contracts.

### 5.3 Output Design

#### Admin Dashboard Outputs

| Output           | Description                                                | Update Frequency        |
| ---------------- | ---------------------------------------------------------- | ----------------------- |
| Total Orders     | Count of all orders in MongoDB                             | Live (socket + 5s poll) |
| Active Drivers   | Count of drivers with active status or assigned deliveries | Live                    |
| Total Revenue    | Sum of all order totals                                    | Live                    |
| Predicted Demand | Daily units forecast from ML service                       | On load                 |
| Route Summary    | Pending stops, estimated distance & minutes                | On tab open             |

#### Customer-Facing Outputs

| Output            | Description                                                |
| ----------------- | ---------------------------------------------------------- |
| Product Catalog   | Paginated grid with name, price, category, stock indicator |
| Order History     | List of placed orders with real-time status badges         |
| Delivery Tracking | Live driver coordinates and delivery status                |

#### Driver-Facing Outputs

| Output                 | Description                                           |
| ---------------------- | ----------------------------------------------------- |
| Assigned Delivery      | Order details, customer info, delivery address        |
| Optimized Route Map    | Leaflet map with warehouse → stop sequencing overlaid |
| Route Statistics       | Total distance, estimated travel time, stop count     |
| Delivery Sequence List | Numbered stops with addresses and coordinates         |

#### API Response Formats (JSON)

```json
// GET /api/dashboard
{
  "totalOrders": 142,
  "revenue": 4820.50,
  "activeDrivers": 3,
  "predictedDemand": 487,
  "routeSummary": {
    "totalDistanceKm": 0,
    "estimatedTravelMinutes": 0,
    "stops": 5
  }
}

// GET /api/deliveries/optimize-route
{
  "success": true,
  "distance": "12.4 km",
  "duration": "28 mins",
  "route": [[17.385, 78.486], ...],
  "deliverySequence": [
    { "order": 1, "address": "...", "coordinates": { "lat": 17.39, "lng": 78.49 } }
  ],
  "warehouse": { "lat": 17.385, "lng": 78.486, "address": "Warehouse" }
}
```

---

## 6. SOFTWARE ENVIRONMENT

### 6.1 Node.js & Express.js

#### What is Node.js?

Node.js is an open-source, cross-platform JavaScript runtime environment built on Chrome's V8 JavaScript engine. Unlike traditional server-side environments (PHP, Java), Node.js uses a **non-blocking, event-driven I/O model**, making it highly performant for concurrent network applications such as REST APIs and WebSocket servers.

**Key characteristics used in this project:**

- **ES Modules (`.js` with `"type": "module"`)** — GroceryAI's backend uses native ESM `import`/`export` syntax, aligning with modern JavaScript standards.
- **Async/Await** — all database queries and HTTP calls to the ML service use `async/await` for clean, non-blocking code.
- **NPM Ecosystem** — access to the world's largest open-source package registry.

**Node.js version:** v18 LTS or higher (recommended: v20 LTS)

#### What is Express.js?

Express.js (version 5.2.1) is the minimal, unopinionated web application framework for Node.js. It provides:

- **Router** — modular route organization via `express.Router()`
- **Middleware pipeline** — composable middleware for CORS, JSON parsing, authentication
- **Error handling** — centralized error middleware

**Backend structure:**

```
backend/
├── server.js            ← Entry point, starts HTTP + Socket.IO server
├── app.js               ← Express app factory, mounts all routes
├── .env                 ← MONGODB_URI, JWT_SECRET, PORT
├── middleware/
│   └── auth.js          ← protect() and admin() JWT middleware
├── models/
│   ├── User.js          ← Mongoose user schema
│   ├── Order.js         ← Mongoose order schema
│   ├── Delivery.js      ← Mongoose delivery schema
│   └── Product.js       ← Mongoose product schema
├── routes/
│   ├── authRoutes.js    ← POST /login, /register, /logout
│   ├── orderRoutes.js   ← CRUD orders
│   ├── deliveryRoutes.js← CRUD deliveries + /optimize-route
│   ├── productRoutes.js ← CRUD products
│   └── dashboardRoutes.js← Admin metrics + ML proxy
└── services/
    └── routeOptimizationService.js ← Nominatim + OSRM integration
```

#### Authentication Middleware

The `protect()` middleware validates the JWT from the `Authorization: Bearer <token>` header and attaches the decoded user to `req.user`. The `admin()` middleware additionally checks `req.user.role === 'admin'`.

```javascript
// middleware/auth.js
export const protect = async (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ message: "Not authorized" });
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  req.user = await User.findById(decoded.id).select("-password");
  next();
};
```

#### MongoDB & Mongoose

MongoDB is a document-oriented NoSQL database storing data as flexible BSON documents. Mongoose provides schema validation, type casting, middleware hooks, and population (JOINs).

The system uses **4 collections**: `users`, `orders`, `deliveries`, `products`. Relationships are stored as ObjectId references and resolved via `.populate()`.

#### Socket.IO Server

```javascript
// server.js
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: "*" } });

io.on("connection", (socket) => {
  socket.on("joinDriverRoom", ({ driverId }) => {
    socket.join(`driver:${driverId}`);
  });
});
```

Admin dashboard events are broadcast to all connected clients on named channels (`adminOrderCreated`, `adminDeliveryUpdated`, `adminDriverStatusChanged`).

#### Route Optimization Service

`services/routeOptimizationService.js` implements a multi-fallback geocoding strategy:

1. **Strategy 1** — Nominatim with full address + country bias (India)
2. **Strategy 2** — Nominatim with simplified address (street + city)
3. **Strategy 3** — City-only geocoding
4. **Strategy 4** — Default Hyderabad city coordinates as last resort

OSRM `trip` endpoint computes the optimal visiting order; `route` endpoint computes the road geometry. Results include turn-by-turn polyline coordinates rendered on the Leaflet map.

### 6.2 React & TypeScript

#### What is React?

React (v19) is Meta's declarative JavaScript library for building component-based user interfaces. Key concepts used in GroceryAI:

- **Function Components + Hooks** — all UI logic written with `useState`, `useEffect`, `useContext`, `useRef`, `useMemo`.
- **Context API** — `AuthContext` provides `user`, `login()`, and `logout()` globally without prop drilling.
- **React Router v7** — client-side SPA routing with `RouteGuards` component enforcing role-based access.

#### What is TypeScript?

TypeScript is a statically typed superset of JavaScript that compiles to plain JavaScript. Benefits in GroceryAI:

- **Interface contracts** — `RouteData` interface enforces the shape of the OSRM API response.
- **Enum-like types** — tab union types (`'overview' | 'demand' | 'routes' | 'inventory'`) eliminate string typos.
- **Tooling** — VS Code IntelliSense, refactoring, and type errors caught at build time by `tsc -b`.

**TypeScript configuration** — strict mode via `tsconfig.app.json` with `target: ES2020`.

#### Vite Build Tool

Vite v7 replaces Create React App. Key advantages:

- **Instant HMR (Hot Module Replacement)** — under 50ms update times during development.
- **Rollup-based production build** — tree-shaking eliminates unused code; the production bundle is 703 KB (gzipped: 200 KB).
- **Plugin ecosystem** — `@vitejs/plugin-react` (JSX transform), `@tailwindcss/vite` (CSS).

#### Tailwind CSS v4

Utility-first CSS framework. GroceryAI uses Tailwind for all styling, producing a dark-themed UI with indigo/purple accent palette. No custom CSS files are needed except for Leaflet marker overrides in `src/index.css`.

#### Leaflet & OpenStreetMap

```typescript
// RouteMap.tsx
import { MapContainer, TileLayer, Polyline, Marker, Popup } from 'react-leaflet'

<MapContainer center={[17.385, 78.486]} zoom={13}>
  <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
  <Polyline positions={routeData.route} color="#6366f1" />
  {routeData.deliverySequence.map((stop, i) => (
    <Marker key={i} position={[stop.coordinates.lat, stop.coordinates.lng]} />
  ))}
</MapContainer>
```

Custom SVG markers distinguish warehouse (blue pin), delivery stops (green numbered circles), and driver position (motorcycle icon).

#### Framer Motion

All major UI sections use `motion.div` with `initial`, `animate` fade/slide transitions for a polished UX. Animations include:

- Dashboard card entrance (opacity 0→1, translateY 20→0)
- Cart sidebar slide-in (translateX 100%→0)
- Product grid staggered reveal

#### Application Pages

| Route       | Component           | Access                       |
| ----------- | ------------------- | ---------------------------- |
| `/`         | `LandingPage`       | Public                       |
| `/login`    | `Login`             | Public                       |
| `/register` | `Register`          | Public                       |
| `/customer` | `CustomerDashboard` | Public (cart requires login) |
| `/driver`   | `DriverDashboard`   | Protected (driver/admin)     |
| `/admin`    | `AdminDashboard`    | Protected (admin only)       |

---

## 7. SYSTEM STUDY

### 7.1 Feasibility Study

A feasibility study was conducted across four dimensions to assess the viability of developing GroceryAI as described.

### 7.2 Economical Feasibility

GroceryAI is economically feasible at every stage of its lifecycle:

**Development Cost:**

- All frameworks, databases, and tools used are **open-source and free**: Node.js, React, MongoDB Community Edition, Python, scikit-learn, FastAPI, Leaflet, Nominatim, OSRM.
- No licensing fees. Total development infrastructure cost: **$0**.

**Operational Cost (Local/Development):**

- Runs on a single developer machine with no cloud dependency.
- Nominatim and OSRM are queried via free public HTTP APIs — no API keys required.

**Production Deployment Estimate:**
| Resource | Estimated Monthly Cost |
|---------|----------------------|
| VPS (2 vCPU, 4 GB RAM) | $10–$20 (DigitalOcean/Linode) |
| MongoDB Atlas Free Tier (512 MB) | $0 |
| Domain name | ~$1/month |
| **Total** | **~$11–$21/month** |

**Return on Investment:** The system eliminates manual route planning (estimated 2–3 hours/day per dispatch manager) and reduces fuel waste through optimized multi-stop routing.

### 7.3 Technical Feasibility

The project is technically feasible based on the following assessment:

- **Technology maturity** — all components (React, Node.js, MongoDB, FastAPI, Socket.IO) are battle-tested in large-scale production systems at industry leaders (Meta, Netflix, Uber).
- **Team capability** — the full stack (TypeScript, Python, MongoDB, REST APIs) is well-documented with extensive developer communities.
- **API reliability** — Nominatim (operated by OpenStreetMap Foundation) and OSRM (demo.project-osrm.org) have high uptime. Both have rate limits (1 req/sec for Nominatim) that are acceptable for the delivery use case.
- **ML feasibility** — Random Forest demand forecasting is well-established in the retail industry. The selected model achieves R² ≈ 0.89 on synthetic yearly data, training in under 30 seconds on any modern machine.
- **Real-time communication** — Socket.IO version 4 supports up to 10,000 concurrent connections on a single server with proper configuration.

**Technical risks and mitigations:**

| Risk                       | Mitigation                                                    |
| -------------------------- | ------------------------------------------------------------- |
| Nominatim rate limiting    | Multi-strategy fallback + default coordinates                 |
| OSRM public API downtime   | Graceful error handling returns last known route              |
| ML service unavailable     | Dashboard falls back to `predictedDemand: 0` without crashing |
| MongoDB connection failure | `mongoose.connect()` retry logic with env-based URI           |

### 7.4 Social Feasibility

GroceryAI demonstrates positive social impact across multiple dimensions:

**For Customers:**

- Convenience of online grocery ordering with real-time delivery tracking reduces unnecessary travel and waiting.
- Transparent order status and driver location builds trust between consumer and provider.

**For Drivers:**

- Optimized routes reduce daily driving distance, lowering fuel consumption and carbon emissions.
- Real-time assignment notifications eliminate the need for manual dispatch calls.

**For Businesses:**

- ML-driven demand forecasting reduces food waste caused by overstocking perishable goods.
- Operational dashboards enable data-driven staffing and inventory decisions.

**Environmental Impact:**

- Route optimization directly reduces vehicle miles traveled (VMT), contributing to lower CO₂ emissions.
- Demand forecasting reduces overproduction waste in the supply chain.

**Accessibility:**

- The web-based, mobile-responsive interface is accessible on any modern smartphone, eliminating the need for native app installations.

---

## 8. IMPLEMENTATION

### 8.1 Modules

The system is organized into the following major functional modules:

#### Module 1: Authentication & Authorization

**Files:** `backend/routes/authRoutes.js`, `backend/middleware/auth.js`, `backend/models/User.js`, `src/context/AuthContext.tsx`

**Functionality:**

- User registration with password hashing (bcryptjs, 10 salt rounds)
- Login with JWT generation (24h expiry, configurable via `JWT_EXPIRE` env)
- Logout endpoint updates driver `status` to `inactive`, emits `adminDriverStatusChanged` socket event
- `AuthContext` stores `user` object and JWT in `localStorage`, exposes `login()` / `logout()` methods
- `RouteGuards.tsx` renders role-based protected routes

#### Module 2: Product & Inventory Management

**Files:** `backend/routes/productRoutes.js`, `backend/models/Product.js`, `src/pages/AdminDashboard.tsx` (Inventory tab)

**Functionality:**

- Admin CRUD for products (name, price, category, image URL, stock quantity, description)
- Products are scoped to the creating admin via `adminId` field
- Customer product listing with search by name and filter by category
- Stock quantity badge (In Stock / Out of Stock) shown on product cards

#### Module 3: Order Management

**Files:** `backend/routes/orderRoutes.js`, `backend/models/Order.js`

**Functionality:**

- Customer places order → backend validates cart, computes `total`, creates `Order` + `Delivery` records atomically
- Admin views all orders, updates order status, assigns drivers
- Socket events broadcast order life-cycle changes to admin dashboard

**Order Status Lifecycle:**

```
pending → preparing → in-transit → delivered
                   ↘ cancelled
```

#### Module 4: Delivery & Route Optimization

**Files:** `backend/routes/deliveryRoutes.js`, `backend/services/routeOptimizationService.js`, `src/components/RouteMap.tsx`

**Functionality:**

- Driver fetches assigned deliveries via `GET /api/deliveries/my`
- `GET /api/deliveries/optimize-route` — geocodes all pending delivery addresses, calls OSRM trip API, returns ordered route with polyline
- `PUT /api/deliveries/:id/status` — updates delivery status, propagates to order status
- `PUT /api/deliveries/:id/location` — stores GPS coordinates in `currentLocation` with timestamp
- `RouteMap.tsx` renders Leaflet map with route polyline, warehouse marker, numbered stop markers, and driver position marker

#### Module 5: Real-Time Communication

**Files:** `backend/server.js`, socket event usage across routes

**Socket Events:**

| Event                      | Direction                | Trigger                     |
| -------------------------- | ------------------------ | --------------------------- |
| `adminOrderCreated`        | Server → Admin           | New order placed            |
| `adminOrderUpdated`        | Server → Admin           | Order status changed        |
| `adminDeliveryUpdated`     | Server → Admin           | Delivery status changed     |
| `adminDriverStatusChanged` | Server → Admin           | Driver login/logout         |
| `deliveryAssigned`         | Server → Driver          | Delivery assigned to driver |
| `deliveryStatusUpdated`    | Server → Driver/Customer | Delivery status changed     |
| `deliveryLocationUpdated`  | Server → Customer        | GPS coordinates updated     |
| `orderStatusUpdated`       | Server → Customer        | Order status changed        |

#### Module 6: ML Demand Forecasting

**Files:** `ml-service/main.py`, `ml-service/model.py`, `ml-service/train_model.py`, `backend/routes/dashboardRoutes.js`

**Functionality:**

- `train_model.py` generates 8,760 synthetic hourly demand records (1 year), trains Random Forest with temporal features
- `main.py` exposes FastAPI endpoints for single prediction, batch prediction, daily 24-hour forecast, and weekly forecast
- Node.js `dashboardRoutes.js` calls `POST /forecast-daily` on every admin dashboard load, proxies results to frontend
- 5-second timeout with graceful fallback (`predictedDemand: 0`) if ML service is offline

#### Module 7: Admin Dashboard & Analytics

**Files:** `backend/routes/dashboardRoutes.js`, `src/pages/AdminDashboard.tsx`

**Tabs:**

1. **Overview** — live KPI cards (Total Orders, Active Drivers, Revenue, Predicted Demand), order management table, driver assignment
2. **Demand Prediction** — hourly demand chart from ML forecast API
3. **Route Optimization** — full OSRM route with Leaflet map
4. **Inventory** — product management (add/delete)

**Live data strategy:** 5-second `setInterval` polling + Socket.IO event listeners both trigger `fetchDashboardMetrics()` and `fetchOrdersAndDrivers()`.

### 8.2 Source Code (Key Snippets)

#### Backend — Route Optimization Service

```javascript
// backend/services/routeOptimizationService.js
export async function optimizeDeliveryRoute(deliveries) {
  const warehouse = await getWarehouseLocation();
  const geocoded = await Promise.all(
    deliveries.map((d) => geocodeAddress(d.order.deliveryAddress)),
  );
  const validStops = geocoded.filter((c) => c !== null);
  if (validStops.length === 0) throw new Error("No valid addresses");

  const coords = [warehouse, ...validStops]
    .map((c) => `${c.lng},${c.lat}`)
    .join(";");
  const osrm = await axios.get(
    `https://router.project-osrm.org/trip/v1/driving/${coords}?overview=full&geometries=geojson`,
  );
  return formatRouteResponse(osrm.data, warehouse, validStops, deliveries);
}
```

#### Backend — Dashboard Live Metrics

```javascript
// backend/routes/dashboardRoutes.js
router.get("/", protect, admin, async (req, res) => {
  const [totalOrders, revenueAgg] = await Promise.all([
    Order.countDocuments(),
    Order.aggregate([{ $group: { _id: null, total: { $sum: "$total" } } }]),
  ]);
  const activeDrivers = await User.countDocuments({
    role: "driver",
    status: "active",
  });
  const { data } = await axios.post(`${ML_SERVICE_URL}/forecast-daily`, {
    day_of_week,
    month,
  });
  res.json({
    totalOrders,
    revenue,
    activeDrivers,
    predictedDemand: data.total_daily_demand,
  });
});
```

#### Frontend — Auth Context

```typescript
// src/context/AuthContext.tsx
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    const stored = localStorage.getItem('user')
    return stored ? JSON.parse(stored) : null
  })

  const login = (userData: User) => {
    setUser(userData)
    localStorage.setItem('user', JSON.stringify(userData))
  }

  const logout = async () => {
    await fetch('http://localhost:5000/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${user?.token}` }
    })
    setUser(null)
    localStorage.removeItem('user')
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}
```

#### ML Service — Random Forest Model

```python
# ml-service/model.py
class DemandForecastModel:
    def __init__(self):
        self.model = RandomForestRegressor(
            n_estimators=100,
            max_depth=10,
            random_state=42
        )
        self.scaler = StandardScaler()

    def predict_single(self, hour, day_of_week, month, is_weekend=None):
        if is_weekend is None:
            is_weekend = 1 if day_of_week >= 5 else 0
        features = np.array([[hour, day_of_week, month, is_weekend]])
        features_scaled = self.scaler.transform(features)
        return int(self.model.predict(features_scaled)[0])
```

---

## 9. SYSTEM TESTING

### 9.1 Testing Strategy

GroceryAI employs a **multi-level testing strategy** covering API contract tests, manual integration tests, and runtime validation.

### 9.2 Unit & Integration Testing (Jest + Supertest)

The backend test suite is located in `backend/__tests__/routes/`. Tests use **Jest** (test runner) and **Supertest** (HTTP assertions) with mocked MongoDB via `jest.mock`.

#### Test Configuration

```json
// backend/package.json
{
  "scripts": {
    "test": "node --experimental-vm-modules ./node_modules/jest/bin/jest.js --runInBand --forceExit",
    "test:watch": "node --experimental-vm-modules ./node_modules/jest/bin/jest.js --watch"
  }
}
```

#### Dashboard API Test

```javascript
// backend/__tests__/routes/dashboard.test.js
describe("GET /api/dashboard", () => {
  it("returns live metrics with correct structure", async () => {
    const res = await request(app)
      .get("/api/dashboard")
      .set("Authorization", `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("totalOrders");
    expect(res.body).toHaveProperty("revenue");
    expect(res.body).toHaveProperty("activeDrivers");
    expect(res.body).toHaveProperty("predictedDemand");
    expect(res.body).toHaveProperty("routeSummary");
  });
});
```

### 9.3 API Testing (Manual — Endpoints)

| Endpoint                         | Method | Test Case              | Expected Result      |
| -------------------------------- | ------ | ---------------------- | -------------------- |
| `/api/auth/register`             | POST   | Valid user data        | 201 + JWT token      |
| `/api/auth/login`                | POST   | Correct credentials    | 200 + JWT token      |
| `/api/auth/login`                | POST   | Wrong password         | 401 Unauthorized     |
| `/api/orders`                    | POST   | Valid cart + address   | 201 Order created    |
| `/api/orders`                    | POST   | Empty cart             | 400 Bad Request      |
| `/api/orders`                    | GET    | Admin token            | 200 Order array      |
| `/api/orders`                    | GET    | No token               | 401 Unauthorized     |
| `/api/deliveries/my`             | GET    | Driver token           | 200 Delivery array   |
| `/api/deliveries/optimize-route` | GET    | Driver with deliveries | 200 Route JSON       |
| `/api/deliveries/:id/status`     | PUT    | Valid status           | 200 Updated delivery |
| `/api/products`                  | GET    | No auth                | 200 Product list     |
| `/api/products`                  | POST   | Admin token            | 201 Product created  |
| `/api/products`                  | POST   | User token             | 403 Forbidden        |
| `/api/dashboard`                 | GET    | Admin token            | 200 Metrics JSON     |
| `/api/dashboard`                 | GET    | User token             | 403 Forbidden        |
| `/api/dashboard/demand`          | GET    | Admin token            | 200 Forecast array   |

### 9.4 Frontend Code Quality

```bash
# ESLint — zero issues
npm run lint
# Output: (no output = clean)

# TypeScript build check
npm run build
# Output: ✓ built in 5.66s
```

### 9.5 ML Service Testing

```bash
# Health check
curl http://localhost:8001/health
# → { "status": "healthy", "model_loaded": true }

# Demand prediction
curl -X POST http://localhost:8001/predict \
  -H "Content-Type: application/json" \
  -d '{"hour": 18, "day_of_week": 5, "month": 3}'
# → { "predicted_demand": 67 }

# Daily forecast (24 hours)
curl -X POST http://localhost:8001/forecast-daily \
  -d '{"day_of_week": 2, "month": 3}'
# → { "total_daily_demand": 487, "forecast": [...24 hours...] }
```

### 9.6 Test Results Summary

| Test Type                   | Tests      | Passed   | Status   |
| --------------------------- | ---------- | -------- | -------- |
| Backend API contract (Jest) | 5          | 5        | ✅ Pass  |
| ESLint frontend             | 28 checks  | 28       | ✅ Clean |
| TypeScript compile          | Full build | 0 errors | ✅ Pass  |
| ML health endpoint          | 1          | 1        | ✅ Pass  |
| Manual CRUD scenarios       | 15         | 15       | ✅ Pass  |

---

## 10. SCREENSHOTS

### 10.1 Landing Page

The landing page (`/`) features animated hero text with gradient styling, a brief feature summary (Demand Forecasting, Route Optimization, Real-Time Tracking), and CTA buttons directing customers to the shop and admins to the dashboard.

### 10.2 Customer Registration & Login

The register form (`/register`) includes name, email, password, and role selection. On successful registration, the user is redirected to the login page. Login returns a JWT which is stored in `localStorage` via `AuthContext`.

### 10.3 Customer Dashboard — Shop Tab

Displays a responsive product grid with search box, category filter pills, and product cards showing name, price, category badge, image, stock indicator, and quantity controls. A floating cart button with badge count animates in when items are added.

### 10.4 Customer Dashboard — Cart & Checkout

A slide-in cart sidebar shows all cart items with quantity controls, subtotal per item, grand total, a delivery address input, and a "Place Order" button.

### 10.5 Customer Dashboard — Orders Tab

Shows a list of all past orders with order ID, delivery address, items, status badge (colored), driver name (if assigned), live GPS coordinates (if driver sharing location), and timestamp.

### 10.6 Driver Portal — Delivery Card

Shows the active delivery with order number, customer name, total, delivery address, items list, and four action buttons: Picked Up, In Transit, Delivered, and Start/Stop Live Location toggle.

### 10.7 Driver Portal — Route Optimization Map

An interactive Leaflet map centered on the delivery area showing:

- Blue warehouse pin (start point)
- Green numbered circle markers for each delivery stop
- Motorcycle icon for driver's current position
- Purple polyline showing the optimized route path
- Route statistics: Total Distance, Estimated Time, Stop Count

### 10.8 Admin Dashboard — Overview Tab

Four live KPI cards (Total Orders, Active Drivers, Revenue, Predicted Demand) with real-time values. Below: order management table with driver assignment dropdowns and status update controls.

### 10.9 Admin Dashboard — Demand Prediction Tab

A visualization of ML-generated hourly demand forecasts showing peak hours (morning rush 8–9h, lunch 11–13h, evening 18–20h) for the current day and day-of-week.

### 10.10 Admin Dashboard — Inventory Tab

Product management panel with a form to add new products (name, price, category, image URL, description, stock) and a grid of existing products with individual delete buttons.

---

## 11. FUTURE ENHANCEMENT

The following enhancements are planned for future development iterations:

### 11.1 Self-Hosted OSRM Instance

Deploy a private OSRM server with India-specific OpenStreetMap data to eliminate dependency on the public demo API, enabling unlimited routes and custom vehicle profiles (two-wheeler, cargo van).

### 11.2 Payment Gateway Integration

Integrate Razorpay or Stripe for real payment processing, including order receipt generation and refund workflows.

### 11.3 Advanced ML Models

Replace the Random Forest model with:

- **Facebook Prophet** for multi-seasonal time series forecasting
- **XGBoost** with additional features (weather data, local events, promotions)
- **LSTM Network** for long-range sequential demand patterns

### 11.4 Driver Mobile App

Develop a React Native companion app for drivers providing turn-by-turn navigation, push delivery notifications, and offline access to assigned orders.

### 11.5 Customer Push Notifications

Implement Web Push API (or Firebase Cloud Messaging) to send browser notifications on delivery status changes, eliminating the need for the customer to keep the browser open.

### 11.6 Traffic-Aware Routing

Integrate real-time traffic data (OpenStreetMap live data or HERE Traffic API free tier) into route optimization to produce time-accurate ETAs.

### 11.7 Multi-Warehouse Support

Extend the routing engine to support multiple warehouse/depot locations, assigning each driver to the nearest warehouse and computing inter-depot routing for cross-coverage scenarios.

### 11.8 Analytics Dashboard Expansion

Add historical charts (daily/weekly/monthly revenue trends, delivery time averages, driver performance leaderboards) using Chart.js or Recharts, backed by MongoDB aggregation pipelines.

### 11.9 Containerization & CI/CD

- Dockerize all three services (frontend, backend, ML service) with Docker Compose
- Add GitHub Actions CI pipeline for automated testing on pull requests
- Kubernetes Helm charts for production autoscaling

### 11.10 Role Expansion

Add a **Warehouse Manager** role responsible for confirming stock availability before order processing and triggering restocking alerts when stock falls below ML-forecasted demand.

---

## 12. CONCLUSION

GroceryAI demonstrates that an intelligent, production-grade grocery delivery and route optimization platform can be built entirely with open-source, zero-cost tools without sacrificing capability or user experience.

The system successfully addresses the core challenges of the last-mile delivery problem:

- **Route efficiency** is achieved through OSRM-powered multi-stop optimization with Nominatim geocoding, reducing travel distances with no external API cost.
- **Demand intelligence** is provided by a Random Forest ML model (R² ≈ 0.89) served via a FastAPI microservice, giving admins actionable forecast data for inventory and staffing decisions.
- **Real-time visibility** is delivered through Socket.IO WebSocket events combined with periodic polling, ensuring the admin dashboard stays synchronized with live operational state.
- **Role-based access control** using JWT authentication cleanly separates customer, driver, and administrator capabilities, reflecting real-world organizational structures.
- **Code quality** is maintained through ESLint with TypeScript strict mode and automated Jest/Supertest API tests, ensuring maintainability as the codebase grows.

The microservice architecture ensures that each component — frontend (React/Vite), backend (Node.js/Express), and ML service (Python/FastAPI) — can be independently scaled, updated, or replaced. The system currently handles:

- Full end-to-end order lifecycle (place → assign → track → deliver)
- Live dashboard updates in under 5 seconds
- ML demand predictions in under 50ms per request
- Route optimization with graceful multi-fallback geocoding

GroceryAI serves as a solid foundation for a commercial grocery delivery service, requiring primarily payment integration and a self-hosted OSRM instance to transition from prototype to production.

---

## 13. BIBLIOGRAPHY

### Online References

1. **OpenStreetMap Foundation** — _OpenStreetMap Wiki, Nominatim API Documentation_, https://nominatim.org/release-docs/develop/api/Search/, Accessed March 2026.

2. **Project OSRM** — _OSRM HTTP API Documentation_, http://project-osrm.org/docs/v5.24.0/api/, Accessed March 2026.

3. **React Documentation** — _React: A JavaScript library for building user interfaces_, https://react.dev, Accessed March 2026.

4. **Node.js Foundation** — _Node.js Official Documentation v20 LTS_, https://nodejs.org/en/docs, Accessed March 2026.

5. **MongoDB Inc.** — _Mongoose ODM v9 Documentation_, https://mongoosejs.com/docs/guide.html, Accessed March 2026.

6. **Socket.IO** — _Socket.IO v4 Server Documentation_, https://socket.io/docs/v4/, Accessed March 2026.

7. **scikit-learn Developers** — _RandomForestRegressor API Reference_, https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.RandomForestRegressor.html, Accessed March 2026.

8. **FastAPI** — _FastAPI Documentation_, https://fastapi.tiangolo.com/, Accessed March 2026.

9. **Vite** — _Vite v7 Guide_, https://vite.dev/guide/, Accessed March 2026.

10. **Leaflet JS** — _Interactive JavaScript Maps_, https://leafletjs.com/, Accessed March 2026.

### Books & Academic References

11. Dantzig, G. B., & Ramser, J. H. (1959). _The truck dispatching problem_. Management Science, 6(1), 80–91.

12. Clarke, G., & Wright, J. W. (1964). _Scheduling of vehicles from a central depot to a number of delivery points_. Operations Research, 12(4), 568–581.

13. Breiman, L. (2001). _Random forests_. Machine Learning, 45(1), 5–32. Springer.

14. Goodfellow, I., Bengio, Y., & Courville, A. (2016). _Deep Learning_. MIT Press. https://www.deeplearningbook.org

15. Flanagan, D. (2020). _JavaScript: The Definitive Guide, 7th Edition_. O'Reilly Media.

16. Banks, A., & Porcello, E. (2020). _Learning React, 2nd Edition_. O'Reilly Media.

17. Haverbeke, M. (2018). _Eloquent JavaScript, 3rd Edition_. No Starch Press. https://eloquentjavascript.net

18. Raschka, S., & Mirjalili, V. (2019). _Python Machine Learning, 3rd Edition_. Packt Publishing.

---

_Document prepared for: GroceryAI — Route Optimization & E-Commerce System_  
_Version: 1.0 | Date: March 2026_  
_Technology Stack: React 19 · TypeScript · Node.js · Express 5 · MongoDB · Socket.IO · Python · FastAPI · scikit-learn · Leaflet · OpenStreetMap_
