# GroceryAI - Route Optimization & E-commerce System

This is a full-stack platform consisting of a React + Vite frontend and a Node.js + Express backend, utilizing MongoDB for data storage. It is designed as a template for a grocery delivery and management system, integrating role-based authentication and a backend API for dynamic data rendering.

## How the App Works

The application operates on a role-based authentication system separating Users (Customers) and Admins.

### 1. Registration & Login
When you run the application, you can navigate to the `/register` or `/login` pages.
- **Registration**: Allows you to create a new account. You can select your role as either **User** or **Admin** via the dropdown.
  - *Note*: In a production environment, creating an Admin account would normally be heavily restricted, but for testing purposes, the dropdown allows you to freely create Admins.
- **Login**: Authenticates your credentials against the MongoDB database. Upon success, the backend returns a JSON Web Token (JWT) and your user details.
- **Context API (`AuthContext`)**: The Frontend stores your user details and JWT in `localStorage` and provides it to the entire application using React Context. This is what changes the Navbar to show relevant links and keeps you logged in across page reloads.

### 2. Admin Dashboard
Accessed via `/admin` (only if you are logged in as an Admin):
- **Overview & Analytics**: Contains UI elements to mock out advanced features like demand prediction and route optimization visualizations.
- **Inventory Management**: This tab directly connects to the backend! 
  - **Add Product**: Admins can use the form to send a `POST` request to `/api/products` to insert a new grocery item into the database. The JWT token is sent in the `Authorization` header to prove admin status.
  - **Delete Product**: Admins can click the trash icon next to any product to send a `DELETE` request, wiping it from the database forever.

### 3. Customer Dashboard (Marketplace)
Accessed via `/customer` (typically for Users, but Admins can also view the store):
- **Shop**: This page fetches all products from the `/api/products` via a `GET` request. 
  - **Dynamic Rendering**: If Admins have not added any products in the Admin Dashboard, the store will be fully empty! Once an Admin adds a product, it instantly becomes available here for purchase.
  - **Cart**: Allows users to add available database products to their local shopping cart, calculating subtotals dynamically.

## Getting Started

### Prerequisites
- Node.js installed
- MongoDB installed locally (or a MongoDB Atlas URI)

### Setup the Backend
1. Navigate to the `backend` folder: `cd backend`
2. Install dependencies: `npm install`
3. Make sure the `.env` file exists with your `MONGODB_URI` and `JWT_SECRET`
4. Run the backend server: `node server.js` (Server normally runs on port `5000`)

### Setup the Frontend
1. Open a new terminal in the root directory
2. Install dependencies: `npm install`
3. Run the development server: `npm run dev` (Vite normally runs on port `5173`)

### Testing the App
1. Go to `http://localhost:5173/register` and create an **Admin** account.
2. Go to the Admin Dashboard > Inventory Tab and create a few test products (e.g., "Apples", "Milk", "Bread").
3. Go to the Customer tab (or logout and create a separate User account) to see those products appear in the shop.
