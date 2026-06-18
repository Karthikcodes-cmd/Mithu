const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'database.json');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper functions for database operations
function readDB() {
  try {
    const data = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading database:", err);
    return { menu: [], orders: [] };
  }
}

function writeDB(data) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf8');
  } catch (err) {
    console.error("Error writing database:", err);
  }
}

// 1. Get menu
app.get('/api/menu', (req, res) => {
  const db = readDB();
  res.json(db.menu);
});

// 2. Add stock (Owner only)
app.post('/api/menu/stock', (req, res) => {
  const { itemId, quantityToAdd } = req.body;
  
  if (!itemId || typeof quantityToAdd !== 'number' || quantityToAdd <= 0) {
    return res.status(400).json({ error: "Invalid item ID or quantity" });
  }

  const db = readDB();
  const item = db.menu.find(m => m.id === itemId);

  if (!item) {
    return res.status(404).json({ error: "Menu item not found" });
  }

  item.stock += quantityToAdd;
  writeDB(db);

  res.json({ success: true, item });
});

// 3. Place order (Customer)
app.post('/api/orders', (req, res) => {
  const { name, email, phone, address, items } = req.body;

  if (!name || !email || !phone || !address || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: "Missing customer details or order items" });
  }

  const db = readDB();
  let total = 0;
  const orderItems = [];

  // Validate stock and prepare order items
  for (const requestedItem of items) {
    const menuItem = db.menu.find(m => m.id === requestedItem.id);
    if (!menuItem) {
      return res.status(404).json({ error: `Menu item ${requestedItem.name || requestedItem.id} not found` });
    }

    if (menuItem.stock < requestedItem.quantity) {
      return res.status(400).json({ 
        error: `Insufficient stock for ${menuItem.name}. Available: ${menuItem.stock}, Ordered: ${requestedItem.quantity}` 
      });
    }

    // Deduct stock
    menuItem.stock -= requestedItem.quantity;
    
    const itemTotal = menuItem.price * requestedItem.quantity;
    total += itemTotal;

    orderItems.push({
      id: menuItem.id,
      name: menuItem.name,
      price: menuItem.price,
      quantity: requestedItem.quantity,
      icon: menuItem.icon
    });
  }

  // Create order
  const orderId = 'ORD-' + Date.now().toString().slice(-6) + '-' + Math.floor(100 + Math.random() * 900);
  const newOrder = {
    id: orderId,
    customer: { name, email, phone, address },
    items: orderItems,
    total: parseFloat(total.toFixed(2)),
    status: 'Pending', // Pending -> Preparing -> Ready -> Completed
    timestamp: new Date().toISOString()
  };

  db.orders.push(newOrder);
  writeDB(db);

  res.status(201).json({ success: true, order: newOrder });
});

// 4. Get all orders (Owner only)
app.get('/api/orders', (req, res) => {
  const db = readDB();
  // Sort orders descending by timestamp
  const sortedOrders = [...db.orders].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  res.json(sortedOrders);
});

// 5. Get status of a specific order (Customer tracking)
app.get('/api/orders/:id', (req, res) => {
  const db = readDB();
  const order = db.orders.find(o => o.id === req.params.id);
  if (!order) {
    return res.status(404).json({ error: "Order not found" });
  }
  res.json(order);
});

// 6. Update order status (Owner only)
app.patch('/api/orders/:id/status', (req, res) => {
  const { status } = req.body;
  const validStatuses = ['Pending', 'Preparing', 'Ready', 'Completed'];

  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({ error: "Invalid status" });
  }

  const db = readDB();
  const order = db.orders.find(o => o.id === req.params.id);

  if (!order) {
    return res.status(404).json({ error: "Order not found" });
  }

  order.status = status;
  writeDB(db);

  res.json({ success: true, order });
});

app.listen(PORT, () => {
  console.log(`Cafe Server running on http://localhost:${PORT}`);
});
