document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // BK ELECTRONICS - SUPABASE SHOP
    // ==========================================

    const db = window.bkSupabase;

    const container = document.getElementById("products-container");
    const searchInput = document.getElementById("product-search");
    const searchButton = document.getElementById("search-button");
    const cartCount = document.getElementById("cart-count");
    const noProducts = document.getElementById("no-products");
    const categoriesContainer = document.getElementById("categories-container");

    const cartButton = document.getElementById("cart-button");
    const cartPanel = document.getElementById("cart-panel");
    const cartItems = document.getElementById("cart-items");
    const cartTotal = document.getElementById("cart-total");
    const closeCart = document.getElementById("close-cart");

    const checkoutButton = document.getElementById("checkout-button");
    const checkoutPanel = document.getElementById("checkout-panel");
    const checkoutForm = document.getElementById("checkout-form");
    const checkoutTotal = document.getElementById("checkout-total");
    const backToCart = document.getElementById("back-to-cart");

    const CART_SESSION_KEY = "bkElectronicsCartSession";

    if (!db) {
        console.error("Supabase client not found.");
        container.textContent = "Unable to connect to the store.";
        return;
    }

    let products = [];
    let categories = [];
    let cart = [];
    let selectedCategory = "";

    // Facebook advertisement landing product
    let featuredProductId = "";

    cartPanel.hidden = true;
    checkoutPanel.hidden = true;

    // ==========================================
    // HELPERS
    // ==========================================

    function money(value) {
        return Number(value || 0).toLocaleString("en-BD");
    }

    function getStock(product) {
        if (
            product.stock === null ||
            product.stock === undefined ||
            product.stock === ""
        ) {
            return null;
        }

        const value = Number(product.stock);
        return Number.isFinite(value) ? value : null;
    }

    function getProductDetailsLink(product) {
        return "product-details.html?id=" +
            encodeURIComponent(String(product.id));
    }

    function getCategoryIcon(category) {
        const name = String(category || "").toLowerCase();

        if (name.includes("mobile") || name.includes("phone")) return "📱";
        if (name.includes("accessor")) return "🎧";
        if (name.includes("tv") || name.includes("television")) return "📺";
        if (name.includes("appliance")) return "🏠";
        if (name.includes("computer") || name.includes("laptop")) return "💻";
        if (name.includes("audio") || name.includes("speaker")) return "🔊";
        if (name.includes("lighting") || name.includes("light")) return "💡";
        if (name.includes("kitchen")) return "🍳";

        return "🛍️";
    }

    // ==========================================
    // FACEBOOK CATEGORY LANDING
    // ==========================================

    function applyFacebookLanding() {

        const params = new URLSearchParams(window.location.search);

        const categoryId = params.get("category_id") || "";
        const productId = params.get("product_id") || "";

        if (!categoryId) {
            return;
        }

        // Confirm category exists in active categories
        const categoryExists = categories.some(function (category) {
            return String(category.id) === String(categoryId);
        });

        if (!categoryExists) {
            console.warn("Facebook landing category not found.");
            return;
        }

        selectedCategory = String(categoryId);

        // Only prioritize the advertised product
        // if it is active and belongs to this category.
        const featuredProduct = products.find(function (product) {
            return (
                String(product.id) === String(productId) &&
                String(product.category_id) === String(categoryId)
            );
        });

        featuredProductId = featuredProduct
            ? String(featuredProduct.id)
            : "";

        searchInput.value = "";

        filterProducts();

        // Scroll to product list after loading
        setTimeout(function () {
            document.getElementById("products-section")
                .scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
        }, 300);
    }

    // ==========================================
    // SESSION CART
    // ==========================================

    function loadSessionCart() {
        try {
            const saved = sessionStorage.getItem(CART_SESSION_KEY);

            if (!saved) return [];

            const parsed = JSON.parse(saved);

            if (!Array.isArray(parsed)) return [];

            return parsed.filter(function (item) {
                return (
                    item &&
                    item.id !== undefined &&
                    item.name &&
                    Number.isFinite(Number(item.price)) &&
                    Number.isInteger(Number(item.quantity)) &&
                    Number(item.quantity) > 0
                );
            }).map(function (item) {
                return {
                    ...item,
                    price: Number(item.price),
                    quantity: Number(item.quantity)
                };
            });

        } catch (error) {
            console.error("Cart loading error:", error);
            return [];
        }
    }

    function saveSessionCart() {
        try {
            sessionStorage.setItem(
                CART_SESSION_KEY,
                JSON.stringify(cart)
            );
        } catch (error) {
            console.error("Cart saving error:", error);
            alert("Could not save your cart in this browser tab.");
        }
    }

    cart = loadSessionCart();

    // ==========================================
    // LOAD SUPABASE DATA
    // ==========================================

    async function loadStoreData() {

        container.textContent = "Loading products...";
        categoriesContainer.textContent = "Loading categories...";

        try {

            const categoryResult = await db
                .from("categories")
                .select("id, name, parent_id, sort_order")
                .eq("is_active", true)
                .order("sort_order");

            if (categoryResult.error) {
                throw categoryResult.error;
            }

            categories = categoryResult.data || [];

            const productResult = await db
                .from("products")
                .select(
                    "id, name, category_id, brand, model, mrp, sale_price, stock, image_url, description"
                )
                .eq("is_active", true)
                .order("created_at", { ascending: false });

            if (productResult.error) {
                throw productResult.error;
            }

            const categoryMap = new Map();

            categories.forEach(function (category) {
                categoryMap.set(String(category.id), category.name);
            });

            products = (productResult.data || []).map(function (item) {

                return {
                    id: item.id,
                    name: item.name,
                    category_id: item.category_id,
                    category: categoryMap.get(String(item.category_id)) || "General",
                    brand: item.brand || "",
                    model: item.model || "",
                    price: Number(item.sale_price || 0),
                    mrp: Number(item.mrp || item.sale_price || 0),
                    stock: item.stock,
                    image: item.image_url || "",
                    description: item.description || ""
                };

            });

            showCategories();

            // Apply Facebook category and featured product
            applyFacebookLanding();

            // Normal homepage if no valid Facebook category
            if (!selectedCategory) {
                filterProducts();
            }

            console.log("Supabase products loaded:", products.length);
            console.log("Supabase categories loaded:", categories.length);

        } catch (error) {

            console.error("Store loading error:", error);

            container.textContent =
                "Could not load products. Please try again later.";

            categoriesContainer.textContent =
                "Could not load categories.";

        }
    }

    // ==========================================
    // CATEGORIES
    // ==========================================

    function showCategories() {

        categoriesContainer.innerHTML = "";

        categories.forEach(function (category) {

            const button = document.createElement("button");
            button.type = "button";
            button.className = "category-card";

            const icon = document.createElement("span");
            icon.className = "category-icon";
            icon.textContent = getCategoryIcon(category.name);

            const label = document.createElement("span");
            label.textContent = category.name;

            button.appendChild(icon);
            button.appendChild(label);

            button.addEventListener("click", function () {

                selectedCategory = String(category.id);

                // Manual category selection cancels ad priority
                featuredProductId = "";

                searchInput.value = "";

                filterProducts();

                document.getElementById("products-section")
                    .scrollIntoView({
                        behavior: "smooth",
                        block: "start"
                    });
            });

            categoriesContainer.appendChild(button);
        });
    }

    // ==========================================
    // PRODUCT DISPLAY
    // ==========================================

    function showProducts(list) {

        container.innerHTML = "";
        noProducts.hidden = list.length !== 0;

        list.forEach(function (product) {

            const card = document.createElement("div");
            card.className = "product-card";

            const detailsLink = getProductDetailsLink(product);

            const imageLink = document.createElement("a");
            imageLink.href = detailsLink;
            imageLink.style.display = "block";
            imageLink.style.textDecoration = "none";

            const image = document.createElement("img");
            image.className = "product-image";
            image.src = product.image ||
                "https://placehold.co/400x300?text=Product";
            image.alt = product.name;
            image.loading = "lazy";

            imageLink.appendChild(image);

            const info = document.createElement("div");
            info.className = "product-info";

            const nameLink = document.createElement("a");
            nameLink.href = detailsLink;
            nameLink.style.textDecoration = "none";
            nameLink.style.color = "inherit";

            const name = document.createElement("h3");
            name.className = "product-name";
            name.textContent = product.name;

            nameLink.appendChild(name);

            const category = document.createElement("p");
            category.className = "product-category";
            category.textContent = product.category;

            info.appendChild(nameLink);
            info.appendChild(category);

            const mrp = Number(product.mrp);
            const priceValue = Number(product.price);

            if (mrp > priceValue) {

                const discount = Math.round(
                    ((mrp - priceValue) / mrp) * 100
                );

                const discountBadge = document.createElement("span");
                discountBadge.className = "product-discount";
                discountBadge.textContent = discount + "% OFF";

                const oldPrice = document.createElement("span");
                oldPrice.className = "product-old-price";
                oldPrice.textContent = "৳" + money(mrp);

                info.appendChild(discountBadge);
                info.appendChild(oldPrice);
            }

            const price = document.createElement("p");
            price.className = "product-price";
            price.textContent = "৳" + money(priceValue);

            info.appendChild(price);

            const stockValue = getStock(product);

            if (stockValue !== null) {
                const stock = document.createElement("p");
                stock.textContent = stockValue > 0
                    ? "Stock: " + stockValue
                    : "Out of Stock";

                info.appendChild(stock);
            }

            const actions = document.createElement("div");
            actions.className = "product-actions";

            const addButton = document.createElement("button");
            addButton.type = "button";
            addButton.className = "add-cart-button";
            addButton.textContent = "Add to Cart";

            addButton.addEventListener("click", function () {

                if (addToCart(product)) {

                    addButton.textContent = "Added";

                    setTimeout(function () {
                        addButton.textContent = "Add to Cart";
                    }, 1000);
                }
            });

            const buyButton = document.createElement("button");
            buyButton.type = "button";
            buyButton.className = "buy-now-button";
            buyButton.textContent = "Buy Now";

            buyButton.addEventListener("click", function () {

                if (addToCart(product)) {
                    openCheckout();
                }
            });

            if (stockValue !== null && stockValue <= 0) {
                addButton.disabled = true;
                buyButton.disabled = true;
                addButton.textContent = "Out of Stock";
                buyButton.textContent = "Out of Stock";
            }

            actions.appendChild(addButton);
            actions.appendChild(buyButton);

            info.appendChild(actions);

            card.appendChild(imageLink);
            card.appendChild(info);

            container.appendChild(card);
        });
    }

    // ==========================================
    // SEARCH AND CATEGORY FILTER
    // ==========================================

    function filterProducts() {

        const keyword = searchInput.value.trim().toLowerCase();

        let filtered = products.filter(function (product) {

            const searchableText = [
                product.name,
                product.category,
                product.brand,
                product.model
            ].join(" ").toLowerCase();

            const matchesSearch = searchableText.includes(keyword);

            const matchesCategory =
                !selectedCategory ||
                String(product.category_id) === selectedCategory;

            return matchesSearch && matchesCategory;
        });

        // Put the advertised product first
        if (featuredProductId) {

            filtered.sort(function (a, b) {

                if (String(a.id) === featuredProductId) return -1;
                if (String(b.id) === featuredProductId) return 1;

                return 0;
            });
        }

        showProducts(filtered);
    }

    function searchProducts() {

        // Search works across all categories
        selectedCategory = "";
        featuredProductId = "";

        filterProducts();
    }

    // ==========================================
    // CART
    // ==========================================

    function getCartTotal() {
        return cart.reduce(function (total, item) {
            return total + item.price * item.quantity;
        }, 0);
    }

    function addToCart(product) {

        const stock = getStock(product);

        if (stock !== null && stock <= 0) {
            alert("This product is currently out of stock.");
            return false;
        }

        const existing = cart.find(function (item) {
            return String(item.id) === String(product.id);
        });

        if (existing) {

            if (stock !== null && existing.quantity >= stock) {
                alert("Available stock limit reached.");
                return false;
            }

            existing.quantity++;

        } else {

            cart.push({
                ...product,
                quantity: 1
            });
        }

        renderCart();
        return true;
    }

    function renderCart() {

    cartItems.innerHTML = "";

    let total = 0;
    let count = 0;

    cart.forEach(function (item) {

        const itemPrice = Number(item.price || 0);
        const itemQuantity = Number(item.quantity || 1);
        const subtotal = itemPrice * itemQuantity;

        total += subtotal;
        count += itemQuantity;

        const row = document.createElement("div");
        row.className = "cart-item";

        row.style.display = "flex";
        row.style.alignItems = "center";
        row.style.gap = "12px";

        // PRODUCT IMAGE
        const image = document.createElement("img");

        const imageUrl = item.image_url || item.image || "";

        if (imageUrl) {
            image.src = imageUrl;
        } else {
            image.style.display = "none";
        }

        image.alt = item.name || "Product";
        image.style.width = "75px";
        image.style.height = "75px";
        image.style.objectFit = "contain";
        image.style.background = "#ffffff";
        image.style.borderRadius = "10px";
        image.style.border = "1px solid #e8edf3";
        image.style.flexShrink = "0";

        image.onerror = function () {
            image.style.display = "none";
        };

        // PRODUCT DETAILS
        const details = document.createElement("div");

        details.style.flex = "1";
        details.style.minWidth = "0";

        const name = document.createElement("div");
        name.className = "cart-item-name";
        name.textContent = item.name || "Product";

        const price = document.createElement("div");
        price.textContent = "Price: ৳" + money(itemPrice);
        price.style.fontSize = "12px";
        price.style.color = "#68778a";
        price.style.marginTop = "5px";

        const subtotalText = document.createElement("div");
        subtotalText.textContent = "Subtotal: ৳" + money(subtotal);
        subtotalText.style.fontSize = "13px";
        subtotalText.style.fontWeight = "800";
        subtotalText.style.color = "#174b83";
        subtotalText.style.marginTop = "5px";

        // QUANTITY CONTROLS
        const controls = document.createElement("div");

        controls.style.display = "flex";
        controls.style.alignItems = "center";
        controls.style.gap = "5px";
        controls.style.marginTop = "8px";

        const minus = document.createElement("button");
        minus.type = "button";
        minus.textContent = "−";

        minus.addEventListener("click", function () {

            item.quantity--;

            if (item.quantity <= 0) {
                cart = cart.filter(function (product) {
                    return String(product.id) !== String(item.id);
                });
            }

            renderCart();
        });

        const quantity = document.createElement("span");
        quantity.textContent = itemQuantity;

        const plus = document.createElement("button");
        plus.type = "button";
        plus.textContent = "+";

        plus.addEventListener("click", function () {

            const stock = getStock(item);

            if (stock !== null && item.quantity >= stock) {
                alert("Available stock limit reached.");
                return;
            }

            item.quantity++;
            renderCart();
        });

        controls.appendChild(minus);
        controls.appendChild(quantity);
        controls.appendChild(plus);

        details.appendChild(name);
        details.appendChild(price);
        details.appendChild(subtotalText);
        details.appendChild(controls);

        row.appendChild(image);
        row.appendChild(details);

        cartItems.appendChild(row);
    });

    if (cart.length === 0) {
        cartItems.textContent = "Your cart is empty.";
    }

    cartCount.textContent = count;
    cartTotal.textContent = money(total);

    saveSessionCart();
}

    // ==========================================
    // CHECKOUT
    // Existing WhatsApp flow retained temporarily
    // ==========================================

    function openCheckout() {

        if (cart.length === 0) {
            alert("Your cart is empty.");
            return;
        }

        checkoutTotal.textContent = money(getCartTotal());

        cartPanel.hidden = true;
        checkoutPanel.hidden = false;
    }

    checkoutForm.addEventListener("submit", function (event) {

        event.preventDefault();

        if (cart.length === 0) {
            alert("Your cart is empty.");
            checkoutPanel.hidden = true;
            cartPanel.hidden = false;
            return;
        }

        const customerName =
            document.getElementById("customer-name").value.trim();

        const customerPhone =
            document.getElementById("customer-phone").value.trim();

        const customerAddress =
            document.getElementById("customer-address").value.trim();

        const paymentMethod =
            document.getElementById("payment-method").value;

        if (
            !customerName ||
            !customerPhone ||
            !customerAddress ||
            !paymentMethod
        ) {
            alert("Please complete all fields.");
            return;
        }

        const orderTotal = getCartTotal();

        const orderSummary = cart.map(function (item, index) {

            const subtotal = item.price * item.quantity;

            return (
                (index + 1) + ". " + item.name + "\n" +
                "Price: ৳" + money(item.price) + "\n" +
                "Quantity: " + item.quantity + "\n" +
                "Subtotal: ৳" + money(subtotal)
            );

        }).join("\n\n");

        const message =
            "NEW ORDER - BK ELECTRONICS\n\n" +
            "Customer Information\n" +
            "Name: " + customerName + "\n" +
            "Phone: " + customerPhone + "\n" +
            "Address: " + customerAddress + "\n\n" +
            "Order Details\n" + orderSummary + "\n\n" +
            "Total Amount: ৳" + money(orderTotal) + "\n" +
            "Payment Method: " + paymentMethod + "\n\n" +
            "Please confirm this order.";

        const whatsappNumber = "8801610878764";

        const whatsappURL =
            "https://wa.me/" +
            whatsappNumber +
            "?text=" +
            encodeURIComponent(message);

        const whatsappWindow = window.open(whatsappURL, "_blank");

        if (!whatsappWindow) {
            window.location.href = whatsappURL;
        }
    });

    // ==========================================
    // EVENT LISTENERS
    // ==========================================

// ==========================================
    // MAIN WEBSITE SEARCH
    // ==========================================

    if (searchButton && searchInput) {

        function openSearchResults() {

            const keyword = searchInput.value.trim();

            if (!keyword) {
                searchInput.focus();
                return;
            }

            window.location.href =
                "search-results.html?q=" + encodeURIComponent(keyword);
        }

        searchButton.addEventListener("click", function (event) {
            event.preventDefault();
            openSearchResults();
        });

        searchInput.addEventListener("keydown", function (event) {

            if (event.key === "Enter") {
                event.preventDefault();
                openSearchResults();
            }

        });
    }
// ==========================================
    // CART AND CHECKOUT EVENT LISTENERS
    // ==========================================

    cartButton.addEventListener("click", function () {
        cartPanel.hidden = false;
        checkoutPanel.hidden = true;
        renderCart();
    });

    closeCart.addEventListener("click", function () {
        cartPanel.hidden = true;
    });

    checkoutButton.addEventListener("click", openCheckout);

    backToCart.addEventListener("click", function () {
        checkoutPanel.hidden = true;
        cartPanel.hidden = false;
        renderCart();
    });
    // ==========================================
    // START
    // ==========================================

    renderCart();

    loadStoreData().then(function () {

        const params = new URLSearchParams(window.location.search);

        if (params.get("openCheckout") === "1" && cart.length > 0) {
            openCheckout();
        }
    });

    console.log("BK Electronics App Started!");

});