document.addEventListener('DOMContentLoaded', () => {
  // Application State
  let menuItems = [];
  let cart = []; // Array of { id, quantity, name, price, icon }
  let activeCategory = 'all';
  let trackingOrderId = null;
  let trackingInterval = null;

  // Cache DOM Elements
  const mainHeader = document.getElementById('main-header');
  const menuGrid = document.getElementById('menu-grid');
  const categoryTabs = document.querySelectorAll('.category-tab');
  const cartDrawer = document.getElementById('cart-drawer');
  const openCartBtn = document.getElementById('open-cart-btn');
  const closeCartBtn = document.getElementById('close-cart-btn');
  const cartBadgeCount = document.getElementById('cart-badge-count');
  const cartItemsContainer = document.getElementById('cart-items-container');
  const cartTotalDisplay = document.getElementById('cart-total-display');
  const confirmOrderBtn = document.getElementById('confirm-order-btn');
  
  // Checkout Modal Elements
  const checkoutModal = document.getElementById('checkout-modal');
  const closeCheckoutBtn = document.getElementById('close-checkout-btn');
  const checkoutForm = document.getElementById('checkout-form');
  
  // Tracking Modal Elements
  const trackingModal = document.getElementById('tracking-modal');
  const closeTrackingBtn = document.getElementById('close-tracking-btn');
  const trackingOrderIdLabel = document.getElementById('tracking-order-id-label');

  // Welcome Screen Scroll Indicator
  const scrollIndicator = document.getElementById('scroll-indicator');
  if (scrollIndicator) {
    scrollIndicator.addEventListener('click', () => {
      document.getElementById('menu').scrollIntoView({ behavior: 'smooth' });
    });
  }

  // 1. Header scroll effect
  window.addEventListener('scroll', () => {
    if (window.scrollY > 50) {
      mainHeader.classList.add('scrolled');
    } else {
      mainHeader.classList.remove('scrolled');
    }
  });

  // 2. Fetch Menu Items
  async function fetchMenu() {
    try {
      const response = await fetch('/api/menu');
      if (!response.ok) throw new Error('Failed to fetch menu');
      menuItems = await response.json();
      renderMenu();
    } catch (err) {
      console.error(err);
      menuGrid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; color: var(--danger); padding: 4rem;">
          <i class="fa-solid fa-circle-exclamation fa-2xl" style="margin-bottom: 1rem;"></i>
          <p>Failed to load menu. Please make sure the server is running.</p>
        </div>
      `;
    }
  }

  // Helper to render items in grid
  function renderMenu() {
    menuGrid.innerHTML = '';
    
    const filteredItems = activeCategory === 'all' 
      ? menuItems 
      : menuItems.filter(item => item.category === activeCategory);

    if (filteredItems.length === 0) {
      menuGrid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 4rem;">
          <p>No items available in this category.</p>
        </div>
      `;
      return;
    }

    filteredItems.forEach(item => {
      const isOutOfStock = item.stock <= 0;
      const isLowStock = item.stock > 0 && item.stock <= 5;
      
      const card = document.createElement('div');
      card.className = 'food-card';
      card.setAttribute('data-id', item.id);
      
      card.innerHTML = `
        <div class="food-header">
          <div class="food-icon">${item.icon}</div>
          <span class="food-price">$${item.price.toFixed(2)}</span>
        </div>
        <h3 class="food-title">${item.name}</h3>
        <p class="food-desc">${item.description}</p>
        
        <span class="food-stock-badge ${isOutOfStock ? 'stock-low' : (isLowStock ? 'stock-low' : 'stock-in')}">
          ${isOutOfStock ? 'Out of Stock' : (isLowStock ? `Only ${item.stock} left` : 'In Stock')}
        </span>

        <div class="food-footer">
          <div class="quantity-control">
            <button class="qty-btn qty-minus-btn" ${isOutOfStock ? 'disabled' : ''}>-</button>
            <span class="qty-val">1</span>
            <button class="qty-btn qty-plus-btn" ${isOutOfStock ? 'disabled' : ''}>+</button>
          </div>
          <button class="add-cart-btn" ${isOutOfStock ? 'disabled' : ''}>
            Add to Cart <i class="fa-solid fa-cart-plus"></i>
          </button>
        </div>
      `;

      // Event Listeners for + / - inside food card
      const minusBtn = card.querySelector('.qty-minus-btn');
      const plusBtn = card.querySelector('.qty-plus-btn');
      const qtyValEl = card.querySelector('.qty-val');
      const addCartBtn = card.querySelector('.add-cart-btn');

      let localQty = 1;

      minusBtn.addEventListener('click', () => {
        if (localQty > 1) {
          localQty--;
          qtyValEl.textContent = localQty;
        }
      });

      plusBtn.addEventListener('click', () => {
        if (localQty < item.stock) {
          localQty++;
          qtyValEl.textContent = localQty;
        } else {
          alert(`Only ${item.stock} items available in stock.`);
        }
      });

      addCartBtn.addEventListener('click', () => {
        addToCart(item.id, localQty);
        // Reset quantity display on card to 1
        localQty = 1;
        qtyValEl.textContent = 1;
      });

      menuGrid.appendChild(card);
    });
  }

  // 3. Category Filter Tabs Action
  categoryTabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
      document.querySelector('.category-tab.active').classList.remove('active');
      tab.classList.add('active');
      activeCategory = tab.getAttribute('data-category');
      renderMenu();
    });
  });

  // 4. Cart Operations
  function addToCart(itemId, quantity) {
    const menuItem = menuItems.find(m => m.id === itemId);
    if (!menuItem) return;

    // Check if item already exists in cart
    const cartItem = cart.find(c => c.id === itemId);
    if (cartItem) {
      // Check stock limit
      if (cartItem.quantity + quantity <= menuItem.stock) {
        cartItem.quantity += quantity;
      } else {
        cartItem.quantity = menuItem.stock;
        alert(`Limit reached. Maximum stock available for ${menuItem.name} is ${menuItem.stock}.`);
      }
    } else {
      cart.push({
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        icon: menuItem.icon,
        quantity: quantity
      });
    }

    updateCartUI();
    openCart();
  }

  function removeFromCart(itemId) {
    cart = cart.filter(c => c.id !== itemId);
    updateCartUI();
  }

  function updateCartUI() {
    // Total count of items
    const totalCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    cartBadgeCount.textContent = totalCount;

    // Display subtotal
    const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    cartTotalDisplay.textContent = `$${totalPrice.toFixed(2)}`;

    // Toggle confirm button
    confirmOrderBtn.disabled = cart.length === 0;

    // Render Cart list items
    if (cart.length === 0) {
      cartItemsContainer.innerHTML = `
        <div class="cart-empty-message">
          <i class="fa-solid fa-basket-shopping fa-3x" style="opacity: 0.2; margin-bottom: 1rem;"></i>
          <p>Your basket is currently empty.</p>
        </div>
      `;
      return;
    }

    cartItemsContainer.innerHTML = '';
    cart.forEach(item => {
      const itemEl = document.createElement('div');
      itemEl.className = 'cart-item';
      itemEl.innerHTML = `
        <span class="cart-item-icon">${item.icon}</span>
        <div class="cart-item-info">
          <div class="cart-item-title">${item.name}</div>
          <div class="cart-item-price">$${item.price.toFixed(2)} x ${item.quantity}</div>
        </div>
        <div style="font-weight:700; color:var(--text-main); font-size:0.95rem;">
          $${(item.price * item.quantity).toFixed(2)}
        </div>
        <button class="cart-item-remove" data-id="${item.id}" aria-label="Remove item">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      `;

      itemEl.querySelector('.cart-item-remove').addEventListener('click', () => {
        removeFromCart(item.id);
      });

      cartItemsContainer.appendChild(itemEl);
    });
  }

  // Cart Drawer open/close
  function openCart() {
    cartDrawer.classList.add('open');
  }

  function closeCart() {
    cartDrawer.classList.remove('open');
  }

  openCartBtn.addEventListener('click', openCart);
  closeCartBtn.addEventListener('click', closeCart);

  // 5. Checkout Confirmation Modal Actions
  confirmOrderBtn.addEventListener('click', () => {
    closeCart();
    checkoutModal.classList.add('active');
  });

  closeCheckoutBtn.addEventListener('click', () => {
    checkoutModal.classList.remove('active');
  });

  // Handle checkout form submission
  checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('cust-name').value.trim();
    const email = document.getElementById('cust-email').value.trim();
    const phone = document.getElementById('cust-phone').value.trim();
    const address = document.getElementById('cust-address').value.trim();

    const orderData = {
      name,
      email,
      phone,
      address,
      items: cart.map(item => ({
        id: item.id,
        name: item.name,
        quantity: item.quantity
      }))
    };

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed to place order');
      }

      // Order placed successfully
      alert(`Order placed successfully! Reference ID: ${result.order.id}`);
      
      // Reset cart and UI
      cart = [];
      updateCartUI();
      checkoutForm.reset();
      checkoutModal.classList.remove('active');
      
      // Update local menu states (since stock changed)
      await fetchMenu();

      // Launch Real-time order status tracking modal
      startOrderTracking(result.order.id);

    } catch (err) {
      alert(`Error: ${err.message}`);
    }
  });

  // 6. Real-time Order Tracking Polling
  function startOrderTracking(orderId) {
    trackingOrderId = orderId;
    trackingOrderIdLabel.textContent = `Order Ref: ${orderId}`;
    
    // Reset stepper UI
    updateTrackingUI('Pending');
    
    // Open tracking modal
    trackingModal.classList.add('active');
    
    // Start polling status
    if (trackingInterval) clearInterval(trackingInterval);
    
    trackingInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/orders/${trackingOrderId}`);
        if (!response.ok) throw new Error('Order lookup failed');
        const order = await response.json();
        
        updateTrackingUI(order.status);
        
        // Stop polling if completed
        if (order.status === 'Completed') {
          clearInterval(trackingInterval);
          trackingInterval = null;
        }
      } catch (err) {
        console.error('Error tracking order status:', err);
      }
    }, 3000);
  }

  function updateTrackingUI(status) {
    const steps = ['Pending', 'Preparing', 'Ready', 'Completed'];
    const currentIdx = steps.indexOf(status);

    steps.forEach((stepName, idx) => {
      const stepEl = document.getElementById(`step-${stepName.toLowerCase()}`);
      if (!stepEl) return;

      // Clear old classes
      stepEl.classList.remove('step-completed', 'step-active');

      if (idx < currentIdx) {
        stepEl.classList.add('step-completed');
      } else if (idx === currentIdx) {
        stepEl.classList.add('step-active');
      }
    });
  }

  closeTrackingBtn.addEventListener('click', () => {
    trackingModal.classList.remove('active');
    if (trackingInterval) {
      clearInterval(trackingInterval);
      trackingInterval = null;
    }
  });

  // Initialize
  fetchMenu();
});
