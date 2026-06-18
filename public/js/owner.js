document.addEventListener('DOMContentLoaded', () => {
  // Passcode authentication
  const DEFAULT_PASSCODE = 'admin123';
  let isAuthorized = sessionStorage.getItem('owner_authenticated') === 'true';
  let pollInterval = null;

  // Cache elements
  const loginContainer = document.getElementById('login-container');
  const dashboardContent = document.getElementById('dashboard-content');
  const loginForm = document.getElementById('login-form');
  const ownerPasswordInput = document.getElementById('owner-password');
  const logoutBtn = document.getElementById('logout-btn');

  // Stats elements
  const statTotalOrders = document.getElementById('stat-total-orders');
  const statActiveOrders = document.getElementById('stat-active-orders');
  const statTotalRevenue = document.getElementById('stat-total-revenue');

  // Tabs
  const tabOrdersBtn = document.getElementById('tab-orders');
  const tabStockBtn = document.getElementById('tab-stock');
  const panelOrders = document.getElementById('panel-orders');
  const panelStock = document.getElementById('panel-stock');

  // Lists containers
  const ordersListContainer = document.getElementById('orders-list-container');
  const stockGridContainer = document.getElementById('stock-grid-container');

  // Initialize Auth view
  if (isAuthorized) {
    showDashboard();
  }

  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const inputPass = ownerPasswordInput.value;

    if (inputPass === DEFAULT_PASSCODE) {
      sessionStorage.setItem('owner_authenticated', 'true');
      isAuthorized = true;
      showDashboard();
    } else {
      alert('Incorrect Passcode. Access Denied.');
      ownerPasswordInput.value = '';
    }
  });

  logoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem('owner_authenticated');
    isAuthorized = false;
    location.reload();
  });

  function showDashboard() {
    loginContainer.style.display = 'none';
    dashboardContent.style.display = 'block';
    logoutBtn.style.display = 'block';
    
    // Initial fetch
    fetchDashboardData();
    
    // Poll data every 4 seconds for real-time changes
    pollInterval = setInterval(fetchDashboardData, 4000);
  }

  // Tabs Navigation
  tabOrdersBtn.addEventListener('click', () => {
    tabOrdersBtn.classList.add('active');
    tabStockBtn.classList.remove('active');
    panelOrders.classList.add('active');
    panelStock.style.display = 'block';
    panelStock.classList.remove('active');
    panelStock.style.display = ''; // revert to CSS default
  });

  tabStockBtn.addEventListener('click', () => {
    tabStockBtn.classList.add('active');
    tabOrdersBtn.classList.remove('active');
    panelStock.classList.add('active');
    panelOrders.classList.remove('active');
  });

  // Fetch orders and menu data
  async function fetchDashboardData() {
    if (!isAuthorized) return;
    
    try {
      const [ordersRes, menuRes] = await Promise.all([
        fetch('/api/orders'),
        fetch('/api/menu')
      ]);

      if (!ordersRes.ok || !menuRes.ok) throw new Error('Data sync failed');

      const orders = await ordersRes.json();
      const menu = await menuRes.json();

      updateStatistics(orders);
      renderOrdersList(orders);
      renderStockManager(menu);
    } catch (err) {
      console.error('Error fetching admin data:', err);
    }
  }

  // Update Stats Cards
  function updateStatistics(orders) {
    statTotalOrders.textContent = orders.length;

    // Active orders (anything not Completed)
    const activeCount = orders.filter(o => o.status !== 'Completed').length;
    statActiveOrders.textContent = activeCount;

    // Total revenue (sum of completed orders total or all orders)
    // Let's sum all orders placed
    const revenue = orders.reduce((sum, o) => sum + o.total, 0);
    statTotalRevenue.textContent = `$${revenue.toFixed(2)}`;
  }

  // Render list of placed orders
  function renderOrdersList(orders) {
    if (orders.length === 0) {
      ordersListContainer.innerHTML = `
        <div style="text-align: center; color: var(--text-muted); padding: 4rem;">
          <i class="fa-solid fa-folder-open fa-3x" style="opacity:0.2; margin-bottom:1rem;"></i>
          <p>No orders have been placed yet.</p>
        </div>
      `;
      return;
    }

    // Keep active statuses at top, then completed
    ordersListContainer.innerHTML = '';
    orders.forEach(order => {
      const orderCard = document.createElement('div');
      orderCard.className = 'order-card';

      // Items list formatting
      const itemsListItems = order.items.map(item => `
        <li>
          <span>${item.icon} ${item.name} <strong>x${item.quantity}</strong></span>
          <span>$${(item.price * item.quantity).toFixed(2)}</span>
        </li>
      `).join('');

      // Formatted date
      const date = new Date(order.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      orderCard.innerHTML = `
        <!-- Order details summary -->
        <div class="order-summary">
          <div class="order-id-row">
            <span class="order-id">${order.id}</span>
            <span class="status-badge status-${order.status.toLowerCase()}">${order.status}</span>
          </div>
          <div class="order-details-text">Time Placed: <strong>${date}</strong></div>
          <div class="order-details-text">Subtotal Paid: <strong style="color:var(--accent);">$${order.total.toFixed(2)}</strong></div>
          <div class="order-items">
            <ul>${itemsListItems}</ul>
          </div>
        </div>

        <!-- Customer information -->
        <div class="order-customer">
          <span class="customer-name"><i class="fa-solid fa-user" style="color:var(--accent); font-size:0.9rem; margin-right:0.4rem;"></i> ${order.customer.name}</span>
          <span class="order-details-text"><i class="fa-solid fa-phone" style="font-size:0.8rem; margin-right:0.4rem;"></i> ${order.customer.phone}</span>
          <span class="order-details-text"><i class="fa-solid fa-envelope" style="font-size:0.8rem; margin-right:0.4rem;"></i> ${order.customer.email}</span>
          <span class="order-details-text" style="margin-top:0.3rem;"><i class="fa-solid fa-location-dot" style="font-size:0.8rem; margin-right:0.4rem;"></i> ${order.customer.address}</span>
        </div>

        <!-- Order actions (dropdown status update) -->
        <div class="order-actions">
          <label class="form-label" style="font-size:0.75rem;">Modify Status</label>
          <select class="status-select" data-id="${order.id}">
            <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Pending Review</option>
            <option value="Preparing" ${order.status === 'Preparing' ? 'selected' : ''}>Preparing in Kitchen</option>
            <option value="Ready" ${order.status === 'Ready' ? 'selected' : ''}>Ready for Collection</option>
            <option value="Completed" ${order.status === 'Completed' ? 'selected' : ''}>Order Completed</option>
          </select>
        </div>
      `;

      // Status change listener
      const statusSelect = orderCard.querySelector('.status-select');
      statusSelect.addEventListener('change', async (e) => {
        const newStatus = e.target.value;
        await updateOrderStatus(order.id, newStatus);
      });

      ordersListContainer.appendChild(orderCard);
    });
  }

  // PATCH Order Status
  async function updateOrderStatus(orderId, newStatus) {
    try {
      const response = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });

      if (!response.ok) throw new Error('Failed to update status');
      
      // Refresh statistics locally
      fetchDashboardData();
    } catch (err) {
      alert(`Error updating status: ${err.message}`);
    }
  }

  // Render list of stock items
  function renderStockManager(menu) {
    stockGridContainer.innerHTML = '';
    
    menu.forEach(item => {
      const isLowStock = item.stock <= 5;
      
      const stockCard = document.createElement('div');
      stockCard.className = 'stock-card';
      
      stockCard.innerHTML = `
        <div class="stock-card-icon">${item.icon}</div>
        <div class="stock-card-details">
          <div class="stock-card-title">${item.name}</div>
          <div class="stock-card-current">
            Stock: <span style="color: ${isLowStock ? 'var(--danger)' : 'var(--success)'};">${item.stock}</span> units
          </div>
          <div class="stock-actions">
            <input type="number" class="stock-input" min="1" value="10" data-id="${item.id}">
            <button class="stock-add-btn" data-id="${item.id}">Add Stock</button>
          </div>
        </div>
      `;

      const addBtn = stockCard.querySelector('.stock-add-btn');
      const inputVal = stockCard.querySelector('.stock-input');

      addBtn.addEventListener('click', async () => {
        const qty = parseInt(inputVal.value);
        if (isNaN(qty) || qty <= 0) {
          alert('Please input a valid positive quantity.');
          return;
        }
        await addStockToItem(item.id, qty);
        inputVal.value = 10; // Reset input field to default
      });

      stockGridContainer.appendChild(stockCard);
    });
  }

  // POST Add stock quantity
  async function addStockToItem(itemId, quantity) {
    try {
      const response = await fetch('/api/menu/stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId, quantityToAdd: quantity })
      });

      if (!response.ok) throw new Error('Failed to update stock');
      const result = await response.json();
      
      alert(`Successfully added ${quantity} units to ${result.item.name}. New total: ${result.item.stock}`);
      fetchDashboardData(); // Refresh UI
    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  }
});
