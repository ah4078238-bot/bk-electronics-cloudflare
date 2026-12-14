document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // 1. ELEMENTS AND SUPABASE
    // ==========================================

    const db = window.bkSupabase;

    const resultsContainer = document.getElementById("search-results-container");
    const keywordText = document.getElementById("search-keyword");
    const noProducts = document.getElementById("search-no-products");

    const searchInput = document.getElementById("result-search-input");
    const searchButton = document.getElementById("result-search-button");

    let allProducts = [];
    let allCategories = [];

    // ==========================================
    // 2. SAFE HTML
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
    // 3. PRICE FORMAT
    // ==========================================

    function formatPrice(value) {
        return "৳" + Number(value || 0).toLocaleString("en-BD");
    }

    // ==========================================
    // 4. LOAD PRODUCTS AND CATEGORIES
    // ==========================================

    async function loadSearchData() {

        resultsContainer.innerHTML = "<p>Loading products...</p>";
        noProducts.hidden = true;

        if (!db) {
            resultsContainer.innerHTML =
                "<p>Unable to connect to the database. Please try again.</p>";
            return;
        }

        try {

            const categoryResult = await db
                .from("categories")
                .select("id, name, parent_id, sort_order")
                .eq("is_active", true)
                .order("sort_order");

            if (categoryResult.error) {
                throw categoryResult.error;
            }

            allCategories = categoryResult.data || [];

            const productResult = await db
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
                    description
                `)
                .eq("is_active", true)
                .order("created_at", { ascending: false });

            if (productResult.error) {
                throw productResult.error;
            }

            const categoryMap = new Map(
                allCategories.map(category => [
                    String(category.id),
                    category.name
                ])
            );

            allProducts = (productResult.data || []).map(product => ({
                ...product,
                category_name:
                    categoryMap.get(String(product.category_id)) || "Uncategorized"
            }));

            const params = new URLSearchParams(window.location.search);
            const keyword = params.get("q") || "";

            searchInput.value = keyword;

            displaySearchResults(keyword);

        } catch (error) {

    console.error("Search loading error:", error);

    resultsContainer.innerHTML =
        "<p>Database Error: " +
        escapeHTML(error.message || "Unknown error") +
        "</p>";

    noProducts.hidden = true;
}
    }

    // ==========================================
    // 5. FIND MATCHING CATEGORY AND SUBCATEGORIES
    // ==========================================

    function getMatchingCategoryIds(keyword) {

        const matchingIds = new Set();

        const matchingCategories = allCategories.filter(category =>
            String(category.name || "")
                .toLowerCase()
                .includes(keyword)
        );

        matchingCategories.forEach(category => {

            matchingIds.add(String(category.id));

            // Include child categories
            let changed = true;

            while (changed) {

                changed = false;

                allCategories.forEach(child => {

                    if (
                        child.parent_id !== null &&
                        matchingIds.has(String(child.parent_id)) &&
                        !matchingIds.has(String(child.id))
                    ) {
                        matchingIds.add(String(child.id));
                        changed = true;
                    }

                });
            }
        });

        return matchingIds;
    }

    // ==========================================
    // 6. SEARCH PRODUCTS
    // ==========================================

    function displaySearchResults(searchKeyword) {

        const keyword = String(searchKeyword || "")
            .trim()
            .toLowerCase();

        resultsContainer.innerHTML = "";
        noProducts.hidden = true;

        if (keywordText) {
            keywordText.textContent = keyword
                ? `Search results for: ${searchKeyword}`
                : "Please enter a search keyword.";
        }

        if (!keyword) {
            noProducts.hidden = false;
            noProducts.textContent = "Enter a product name, category or brand.";
            return;
        }

        const matchingCategoryIds = getMatchingCategoryIds(keyword);

        const matchedProducts = allProducts.filter(product => {

            const name = String(product.name || "").toLowerCase();
            const category = String(product.category_name || "").toLowerCase();
            const brand = String(product.brand || "").toLowerCase();
            const model = String(product.model || "").toLowerCase();

            const categoryMatched =
                matchingCategoryIds.has(String(product.category_id));

            return (
                categoryMatched ||
                name.includes(keyword) ||
                category.includes(keyword) ||
                brand.includes(keyword) ||
                model.includes(keyword)
            );
        });

        if (matchedProducts.length === 0) {
            noProducts.hidden = false;
            noProducts.textContent = "No products found.";
            return;
        }

        matchedProducts.forEach(product => {

            const image = product.image_url ||
                "https://placehold.co/400x400?text=No+Image";

            const price = Number(product.sale_price || 0);
            const mrp = Number(product.mrp || 0);

            const card = document.createElement("article");

            card.className = "product-card";

            card.innerHTML = `
                <a href="product-details.html?id=${encodeURIComponent(product.id)}"
                   class="product-image-link">

                    <img
                        src="${escapeHTML(image)}"
                        alt="${escapeHTML(product.name)}"
                        class="product-image"
                        loading="lazy"
                    >

                </a>

                <div class="product-info">

                    <h3>
                        ${escapeHTML(product.name)}
                    </h3>

                    <p class="product-category">
                        ${escapeHTML(product.category_name)}
                    </p>

                    <p class="product-price">
                        ${formatPrice(price)}
                    </p>

                    ${
                        mrp > price
                        ? `<p class="product-mrp">
                            <del>${formatPrice(mrp)}</del>
                           </p>`
                        : ""
                    }

                    <div class="product-actions">

                        <button
                            type="button"
                            class="add-search-cart"
                            data-product-id="${escapeHTML(product.id)}"
                        >
                            Add to Cart
                        </button>

                        <button
                            type="button"
                            class="buy-search-product"
                            data-product-id="${escapeHTML(product.id)}"
                        >
                            Buy Now
                        </button>

                    </div>

                    <p class="search-cart-message" aria-live="polite"></p>

                </div>
            `;

            resultsContainer.appendChild(card);
        });
    }

    // ==========================================
    // 7. SEARCH BUTTON AND ENTER KEY
    // ==========================================

    function runSearch() {

        const keyword = searchInput.value.trim();

        if (!keyword) {
            searchInput.focus();
            return;
        }

        window.location.href =
            "search-results.html?q=" + encodeURIComponent(keyword);
    }

    searchButton.addEventListener("click", runSearch);

    searchInput.addEventListener("keydown", function (event) {

        if (event.key === "Enter") {
            event.preventDefault();
            runSearch();
        }

    });

    // ==========================================
    // 8. ADD TO CART
    // ==========================================

    resultsContainer.addEventListener("click", function (event) {

        const addButton = event.target.closest(".add-search-cart");
        const buyButton = event.target.closest(".buy-search-product");

       if (addButton) {

    const productId = addButton.dataset.productId;

    const product = allProducts.find(item =>
        String(item.id) === String(productId)
    );

    if (!product) return;

    try {

        let cart = JSON.parse(
            sessionStorage.getItem("bkElectronicsCartSession") || "[]"
        );

        if (!Array.isArray(cart)) {
            cart = [];
        }

        const stock = product.stock === null ||
            product.stock === undefined ||
            product.stock === ""
            ? null
            : Number(product.stock);

        if (stock !== null && stock <= 0) {
            alert("This product is currently out of stock.");
            return;
        }

        const existingItem = cart.find(item =>
            String(item.id) === String(product.id)
        );

        if (existingItem) {

            if (
                stock !== null &&
                Number(existingItem.quantity || 1) >= stock
            ) {
                alert("Available stock limit reached.");
                return;
            }

            existingItem.quantity =
                Number(existingItem.quantity || 1) + 1;

            // Repair old cart items missing price
            if (existingItem.price === undefined) {
                existingItem.price =
                    Number(existingItem.sale_price || 0);
            }

        } else {

            cart.push({
                ...product,
                price: Number(product.sale_price || 0),
                quantity: 1
            });
        }

        sessionStorage.setItem(
            "bkElectronicsCartSession",
            JSON.stringify(cart)
        );

        const message = addButton
            .closest(".product-info")
            .querySelector(".search-cart-message");

        message.textContent = "Added to cart successfully.";

    } catch (error) {

        console.error("Cart error:", error);
        alert("Unable to add this product to cart.");

    }
}
        // ======================================
        // 9. BUY NOW
        // ======================================

        if (buyButton) {

            const productId = buyButton.dataset.productId;

            window.location.href =
                "product-details.html?id=" + encodeURIComponent(productId);
        }

    });

    // ==========================================
    // 10. START
    // ==========================================

    loadSearchData();

});