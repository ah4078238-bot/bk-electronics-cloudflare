document.addEventListener("DOMContentLoaded", async function () {

    // ==========================================
    // BK ELECTRONICS - PRODUCT DETAILS
    // Supabase + Session Cart
    // ==========================================

    const db = window.bkSupabase;
    const container = document.getElementById("product-details-container");
    const CART_SESSION_KEY = "bkElectronicsCartSession";

    let currentProduct = null;

    if (!db) {
        container.innerHTML =
            '<div class="details-error">Database connection failed. Please refresh the page.</div>';
        return;
    }

    // ==========================================
    // RELATED PRODUCTS STYLES
    // ==========================================

    const relatedStyles = document.createElement("style");

    relatedStyles.textContent = `
        .details-related-section {
            margin-top: 22px;
            padding: 20px;
            background: #fff;
            border-radius: 12px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.04);
        }

        .details-related-section h2 {
            margin: 0 0 16px;
            padding-bottom: 12px;
            color: #182333;
            font-size: 18px;
            border-bottom: 1px solid #eee;
        }

        .details-related-grid {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 14px;
        }

        .details-related-card {
            display: block;
            min-width: 0;
            padding: 10px;
            color: inherit;
            text-decoration: none;
            background: #fff;
            border: 1px solid #eee;
            border-radius: 9px;
            transition: box-shadow 0.2s;
        }

        .details-related-card:hover {
            box-shadow: 0 3px 12px rgba(0,0,0,0.10);
        }

        .details-related-image {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 100%;
            height: 125px;
            margin-bottom: 9px;
            background: #f7f8fa;
            border-radius: 7px;
            overflow: hidden;
        }

        .details-related-image img {
            width: 100%;
            height: 100%;
            object-fit: contain;
        }

        .details-related-no-image {
            color: #999;
            font-size: 12px;
        }

        .details-related-name {
            min-height: 38px;
            margin: 0 0 7px;
            color: #182333;
            font-size: 13px;
            font-weight: 600;
            line-height: 1.45;
            overflow-wrap: anywhere;
        }

        .details-related-price {
            color: #e66b13;
            font-size: 15px;
            font-weight: 800;
        }

        .details-related-old-price {
            margin-left: 5px;
            color: #888;
            font-size: 11px;
            text-decoration: line-through;
        }

        @media (max-width: 700px) {
            .details-related-section {
                padding: 14px;
            }

            .details-related-grid {
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 10px;
            }

            .details-related-image {
                height: 120px;
            }
        }
    `;

    document.head.appendChild(relatedStyles);

    // ==========================================
    // SAFE HTML
    // ==========================================

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            }[char];
        });
    }

    // ==========================================
    // DESCRIPTION FORMATTER
    // ==========================================

    function formatDescription(value) {

        const text = String(value ?? "").trim();

        if (!text) {
            return "No description available.";
        }

        const containsAllowedMarkup =
            /<(\/?)(p|br|ul|ol|li|strong|b|em|i)\b[^>]*>/i.test(text);

        if (!containsAllowedMarkup) {
            return escapeHTML(text)
                .replace(/\r\n?/g, "\n")
                .replace(/\n/g, "<br>");
        }

        const template = document.createElement("template");
        template.innerHTML = text;

        const allowedTags = new Set([
            "P", "BR", "UL", "OL", "LI",
            "STRONG", "B", "EM", "I"
        ]);

        function cleanNode(node) {

            if (node.nodeType === Node.TEXT_NODE) {
                return document.createTextNode(node.textContent);
            }

            if (node.nodeType !== Node.ELEMENT_NODE) {
                return document.createDocumentFragment();
            }

            const tag = node.tagName;

            if (!allowedTags.has(tag)) {
                const fragment = document.createDocumentFragment();

                Array.from(node.childNodes).forEach(function (child) {
                    fragment.appendChild(cleanNode(child));
                });

                return fragment;
            }

            const cleanElement = document.createElement(tag.toLowerCase());

            Array.from(node.childNodes).forEach(function (child) {
                cleanElement.appendChild(cleanNode(child));
            });

            return cleanElement;
        }

        const result = document.createDocumentFragment();

        Array.from(template.content.childNodes).forEach(function (node) {
            result.appendChild(cleanNode(node));
        });

        const output = document.createElement("div");
        output.appendChild(result);

        return output.innerHTML;
    }

    // ==========================================
    // SESSION CART
    // ==========================================

    function loadSessionCart() {
        try {
            const saved = sessionStorage.getItem(CART_SESSION_KEY);
            const cart = saved ? JSON.parse(saved) : [];

            return Array.isArray(cart) ? cart : [];
        } catch (error) {
            console.error("Cart loading error:", error);
            return [];
        }
    }

    function saveSessionCart(cart) {
        try {
            sessionStorage.setItem(
                CART_SESSION_KEY,
                JSON.stringify(cart)
            );
            return true;
        } catch (error) {
            console.error("Cart saving error:", error);
            alert("Unable to save cart. Please try again.");
            return false;
        }
    }

    // ==========================================
    // PRICE FORMAT
    // ==========================================

    function formatPrice(price) {
        return "৳" + Number(price || 0).toLocaleString("en-IN");
    }

    // ==========================================
    // LOAD PRODUCT
    // ==========================================

    async function loadProduct() {

        const params = new URLSearchParams(window.location.search);
        const productId = params.get("id");

        if (!productId) {
            container.innerHTML =
                '<div class="details-error">Product ID is missing.</div>';
            return;
        }

        try {

            const { data: item, error } = await db
                .from("products")
                .select(`
                    id,
                    name,
                    category_id,
                    brand,
                    model,
                    mrp,
                    sale_price,
                    stock,
                    image_url,
                    description,
                    warranty,
                    is_active
                `)
                .eq("id", productId)
                .eq("is_active", true)
                .maybeSingle();

            if (error) {
                throw error;
            }

            if (!item) {
                container.innerHTML =
                    '<div class="details-error">Product not found or currently unavailable.</div>';
                return;
            }

            let categoryName = "Uncategorized";

            if (item.category_id) {
                const { data: category, error: categoryError } = await db
                    .from("categories")
                    .select("name")
                    .eq("id", item.category_id)
                    .maybeSingle();

                if (categoryError) {
                    console.warn("Category loading error:", categoryError);
                }

                if (category && category.name) {
                    categoryName = category.name;
                }
            }

            currentProduct = {
                id: item.id,
                name: item.name || "",
                category_id: item.category_id,
                category: categoryName,
                brand: item.brand || "",
                model: item.model || "",
                price: Number(item.sale_price || 0),
                mrp: Number(item.mrp || 0),
                stock: Number(item.stock || 0),
                image: item.image_url || "",
                description: item.description || "",
                warranty: item.warranty || ""
            };

            renderProduct();

            // Load other products from the same category.
            await loadRelatedProducts();

        } catch (error) {

            console.error("Product loading error:", error);

            container.innerHTML =
                '<div class="details-error">Unable to load product. Please refresh and try again.</div>';
        }
    }

    // ==========================================
    // RENDER PRODUCT
    // ==========================================

    function renderProduct() {

        const p = currentProduct;

        if (!p) return;

        const discount = p.mrp > p.price && p.mrp > 0
            ? Math.round(((p.mrp - p.price) / p.mrp) * 100)
            : 0;

        const available = p.stock > 0;

        const imageHTML = p.image
            ? `<img class="details-image" src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" onerror="this.style.display='none';">`
            : '<div style="color:#999;text-align:center;">No Image Available</div>';

        container.innerHTML = `

            <div class="details-card">

                <div class="details-image-area">
                    ${imageHTML}
                </div>

                <div class="details-info">

                    <p class="details-category">
                        ${escapeHTML(p.category)}
                    </p>

                    <h1>${escapeHTML(p.name)}</h1>

                    <div class="details-price-box">

                        <div>
                            <span class="details-price">
                                ${formatPrice(p.price)}
                            </span>

                            ${
                                p.mrp > p.price
                                ? `<span class="details-old-price">${formatPrice(p.mrp)}</span>`
                                : ""
                            }
                        </div>

                        ${
                            discount > 0
                            ? `<div class="details-discount">${discount}% OFF</div>`
                            : ""
                        }

                    </div>

                    <div class="details-specifications">

                        ${
                            p.brand
                            ? `
                                <div class="details-spec-row">
                                    <span class="details-spec-label">Brand</span>
                                    <span class="details-spec-value">${escapeHTML(p.brand)}</span>
                                </div>
                            `
                            : ""
                        }

                        ${
                            p.model
                            ? `
                                <div class="details-spec-row">
                                    <span class="details-spec-label">Model</span>
                                    <span class="details-spec-value">${escapeHTML(p.model)}</span>
                                </div>
                            `
                            : ""
                        }

                        ${
                            p.warranty
                            ? `
                                <div class="details-spec-row">
                                    <span class="details-spec-label">Warranty</span>
                                    <span class="details-spec-value">${escapeHTML(p.warranty)}</span>
                                </div>
                            `
                            : ""
                        }

                    </div>

                    <p class="details-stock ${available ? "available" : "unavailable"}">
                        ${available ? "In Stock: " + p.stock + " available" : "Out of Stock"}
                    </p>

                    <div class="details-actions">

                        <button
                            type="button"
                            class="details-add-button"
                            id="details-add-cart"
                            ${!available ? "disabled" : ""}
                        >
                            Add to Cart
                        </button>

                        <button
                            type="button"
                            class="details-buy-button"
                            id="details-buy-now"
                            ${!available ? "disabled" : ""}
                        >
                            Buy Now
                        </button>

                    </div>

                </div>

            </div>

            <div class="details-description-box">

                <h2>Product Description</h2>

                <div class="details-description">
                    ${formatDescription(p.description)}
                </div>

            </div>

            <div id="details-related-products"></div>

        `;

        document
            .getElementById("details-add-cart")
            .addEventListener("click", addToCart);

        document
            .getElementById("details-buy-now")
            .addEventListener("click", buyNow);
    }

    // ==========================================
    // SAME CATEGORY PRODUCTS
    // ==========================================

    async function loadRelatedProducts() {

        const relatedContainer =
            document.getElementById("details-related-products");

        if (!relatedContainer || !currentProduct) return;

        // Without a category, do not show unrelated products.
        if (!currentProduct.category_id) {
            relatedContainer.innerHTML = "";
            return;
        }

        try {

            const { data: products, error } = await db
                .from("products")
                .select(`
                    id,
                    name,
                    category_id,
                    sale_price,
                    mrp,
                    image_url,
                    is_active
                `)
                .eq("category_id", currentProduct.category_id)
                .eq("is_active", true)
                .neq("id", currentProduct.id)
                .limit(4);

            if (error) {
                throw error;
            }

            if (!products || products.length === 0) {
                relatedContainer.innerHTML = "";
                return;
            }

            const productCards = products.map(function (product) {

                const name = escapeHTML(product.name || "Product");
                const image = product.image_url || "";
                const price = Number(product.sale_price || 0);
                const mrp = Number(product.mrp || 0);

                const imageContent = image
                    ? `
                        <img
                            src="${escapeHTML(image)}"
                            alt="${name}"
                            loading="lazy"
                            onerror="this.style.display='none';"
                        >
                    `
                    : '<span class="details-related-no-image">No Image</span>';

                return `
                    <a
                        class="details-related-card"
                        href="product-details.html?id=${encodeURIComponent(product.id)}"
                    >

                        <div class="details-related-image">
                            ${imageContent}
                        </div>

                        <p class="details-related-name">
                            ${name}
                        </p>

                        <div>
                            <span class="details-related-price">
                                ${formatPrice(price)}
                            </span>

                            ${
                                mrp > price
                                ? `<span class="details-related-old-price">${formatPrice(mrp)}</span>`
                                : ""
                            }
                        </div>

                    </a>
                `;
            }).join("");

            relatedContainer.innerHTML = `

                <section class="details-related-section">

                    <h2>More Products in This Category</h2>

                    <div class="details-related-grid">
                        ${productCards}
                    </div>

                </section>

            `;

        } catch (error) {

            console.error("Related products loading error:", error);

            // Related products are optional.
            // Main product details must remain usable.
            relatedContainer.innerHTML = "";
        }
    }

    // ==========================================
    // ADD TO CART
    // ==========================================

    function addToCart() {

        if (!currentProduct || currentProduct.stock <= 0) {
            alert("This product is currently out of stock.");
            return;
        }

        const cart = loadSessionCart();

        const existing = cart.find(function (item) {
            return String(item.id) === String(currentProduct.id);
        });

        if (existing) {

            if (Number(existing.quantity || 0) >= currentProduct.stock) {
                alert("Maximum available stock reached.");
                return;
            }

            existing.quantity = Number(existing.quantity || 0) + 1;

        } else {

            cart.push({
                ...currentProduct,
                quantity: 1
            });
        }

        if (!saveSessionCart(cart)) return;

        alert("Product added to cart successfully!");
    }

    // ==========================================
    // BUY NOW
    // ==========================================

    function buyNow() {

        if (!currentProduct || currentProduct.stock <= 0) {
            alert("This product is currently out of stock.");
            return;
        }

        const cart = loadSessionCart();

        const existing = cart.find(function (item) {
            return String(item.id) === String(currentProduct.id);
        });

        if (existing) {

            if (Number(existing.quantity || 0) >= currentProduct.stock) {
                alert("Maximum available stock reached.");
                return;
            }

            existing.quantity = Number(existing.quantity || 0) + 1;

        } else {

            cart.push({
                ...currentProduct,
                quantity: 1
            });
        }

        if (!saveSessionCart(cart)) return;

        window.location.href = "index.html?openCheckout=1";
    }

    // ==========================================
    // START
    // ==========================================

    await loadProduct();

});