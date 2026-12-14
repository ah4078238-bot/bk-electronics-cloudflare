document.addEventListener("DOMContentLoaded", function () {
    // ==========================================
    // 1. SUPABASE CONNECTION
    // ==========================================

    const SUPABASE_URL =
        "https://acuzlrzcotpigiixezbe.supabase.co";

    const SUPABASE_KEY =
        "sb_publishable_MBP091UKA7nTFeqCe6BavQ_VXpJLahY";

    if (!window.supabase) {
        alert("Supabase library could not be loaded.");
        return;
    }

    const supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_KEY
    );

    const STORAGE_BUCKET = "product-images";
    const MAX_GALLERY_IMAGES = 5;


    // ==========================================
    // 2. HTML ELEMENTS
    // ==========================================

    const loginSection = document.getElementById("admin-login");
    const dashboard = document.getElementById("admin-dashboard");
    const loginForm = document.getElementById("admin-login-form");
    const emailInput = document.getElementById("admin-email");
    const passwordInput = document.getElementById("admin-password");
    const loginButton = document.getElementById("login-button");
    const loginError = document.getElementById("login-error");
    const logoutButton = document.getElementById("admin-logout");

    const productForm = document.getElementById("product-form");
    const productList = document.getElementById("admin-products");

    const nameInput = document.getElementById("product-name");
    const brandInput = document.getElementById("product-brand");
    const modelInput = document.getElementById("product-model");
    const warrantyInput = document.getElementById("product-warranty");

    const categoryInput = document.getElementById("product-category");
    const mrpInput = document.getElementById("product-mrp");
    const priceInput = document.getElementById("product-price");
    const stockInput = document.getElementById("product-stock");

    const imageInput = document.getElementById("product-image");

    const galleryInput =
        document.getElementById("product-image-files");

    const galleryPreview =
        document.getElementById("product-image-previews");

    const galleryCount =
        document.getElementById("gallery-image-count");

    const gallerySizeInfo =
        document.getElementById("gallery-image-size-info");

    const descriptionInput =
        document.getElementById("product-description");

    const saveButton = document.getElementById("save-product");

    const categoryForm = document.getElementById("category-form");
    const categoryNameInput = document.getElementById("category-name");
    const parentCategoryInput = document.getElementById("parent-category");
    const categoryList = document.getElementById("admin-categories");


    // ==========================================
    // FACEBOOK ADVERTISEMENT ELEMENTS
    // ==========================================
const adProductSelect =
    document.getElementById("ad-product-select");
    
    const adProductSearchInput =
    document.getElementById("ad-product-search");

    const adPreviewImage =
        document.getElementById("ad-preview-image");

    const adPreviewTitle =
        document.getElementById("ad-preview-title");

    const adPreviewText =
        document.getElementById("ad-preview-text");

    const adPreviewPrice =
        document.getElementById("ad-preview-price");

    const adShareButton =
        document.getElementById("ad-share-button");

    const adStatus =
        document.getElementById("ad-status");

    const adGenerateButton =
        document.getElementById("ad-generate-button");

    const adGeneratedImage =
        document.getElementById("ad-generated-image");

    let generatedAdUrl = null;


// ==========================================
    // 3. APPLICATION DATA
    // ==========================================

    let currentUser = null;
    let products = [];
    let categories = [];

    let selectedGalleryFiles = [];
    let compressedGallery = [];

    let galleryPreviewUrls = [];

    let productGalleryMap = {};

    let expandedProductId = null;

    // Manage Products Search
    let productSearchText = "";

    // Facebook Advertisement Search
    let adProductSearchText = "";
    // ==========================================
    // 4. COMMON HELPERS
    // ==========================================

    function showError(message) {
        alert(message);
    }


    function setDashboardVisible(isVisible) {

        if (loginSection) {
            loginSection.hidden = isVisible;
        }

        if (dashboard) {
            dashboard.hidden = !isVisible;
        }
    }


    function makeSlug(value) {

        return String(value || "")
            .trim()
            .toLowerCase()
            .replace(/&/g, " and ")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }


    function getCategoryName(categoryId) {

        const category = categories.find(function (item) {
            return item.id === categoryId;
        });

        return category ? category.name : "Uncategorized";
    }


    function getErrorMessage(error) {

        return error && error.message
            ? error.message
            : "Something went wrong. Please try again.";
    }


    function validateImageUrl(value) {

        if (!value) return true;

        try {

            const url = new URL(value);

            return (
                url.protocol === "https:" ||
                url.protocol === "http:"
            );

        } catch (error) {

            return false;
        }
    }


    function formatFileSize(bytes) {

        if (bytes < 1024) {
            return bytes + " Bytes";
        }

        if (bytes < 1024 * 1024) {
            return (bytes / 1024).toFixed(1) + " KB";
        }

        return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    }


    function createImageInfoElement() {

        const element = document.createElement("div");

        element.style.cssText =
            "margin:10px 0;padding:12px;background:#172033;" +
            "color:#fff;border-radius:8px;font-size:13px;" +
            "line-height:1.8;white-space:pre-line;";

        element.hidden = true;

        return element;
    }


    function showImageSizeInfo(element, originalSize, compressedSize) {

        const saved = originalSize - compressedSize;

        const percentage = originalSize > 0
            ? (saved / originalSize * 100).toFixed(1)
            : "0.0";

        element.textContent =
            "Original Size: " +
            formatFileSize(originalSize) +
            "\nCompressed Size: " +
            formatFileSize(compressedSize) +
            "\nSpace Saved: " +
            (
                saved > 0
                    ? formatFileSize(saved) + " (" + percentage + "%)"
                    : "No space saved"
            );
    }


    // ==========================================
    // 5. ADMIN AUTHENTICATION
    // ==========================================

    async function verifyAdmin(user) {

        if (!user || !user.id) {
            return false;
        }

        const { data, error } = await supabaseClient
            .from("admin_users")
            .select("user_id")
            .eq("user_id", user.id)
            .maybeSingle();

        if (error) {

            console.error("Admin Verification Error:", error);

            throw error;
        }

        return !!data;
    }


    async function activateAdmin(user) {

        try {

            const isAdmin = await verifyAdmin(user);

            if (!isAdmin) {

                await supabaseClient.auth.signOut();

                currentUser = null;

                setDashboardVisible(false);

                if (loginError) {
                    loginError.textContent =
                        "You are not authorized to access this dashboard.";
                }

                return;
            }

            currentUser = user;

            if (loginError) {
                loginError.textContent = "";
            }

            setDashboardVisible(true);

            await initializeDashboard();

        } catch (error) {

            console.error(error);

            currentUser = null;

            setDashboardVisible(false);

            if (loginError) {
                loginError.textContent =
                    "Admin verification failed. Please try again.";
            }
        }
    }


    // ADMIN LOGIN

    if (loginForm) {

        loginForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const email = emailInput.value.trim();
            const password = passwordInput.value;

            if (!email || !password) return;

            loginButton.disabled = true;
            loginButton.textContent = "Signing in...";
            loginError.textContent = "";

            try {

                const { data, error } =
                    await supabaseClient.auth.signInWithPassword({
                        email: email,
                        password: password
                    });

                if (error) throw error;

                await activateAdmin(data.user);

            } catch (error) {

                console.error("Login Error:", error);

                loginError.textContent =
                    "Login failed. Please check your email and password.";

            } finally {

                loginButton.disabled = false;
                loginButton.textContent = "Login";
            }
        });
    }


    // ADMIN LOGOUT

    if (logoutButton) {

        logoutButton.addEventListener("click", async function () {

            if (!confirm("Are you sure you want to logout?")) {
                return;
            }

            logoutButton.disabled = true;

            try {

                const { error } = await supabaseClient.auth.signOut();

                if (error) throw error;

                currentUser = null;
                products = [];
                categories = [];

                clearGallerySelection();

                setDashboardVisible(false);

                if (loginForm) {
                    loginForm.reset();
                }

            } catch (error) {

                showError(getErrorMessage(error));

            } finally {

                logoutButton.disabled = false;
            }
        });
    }


    // ==========================================
    // 6. IMAGE DECODING
    // ==========================================

    async function loadImageSource(file) {

        if (typeof createImageBitmap === "function") {

            try {

                const bitmap = await createImageBitmap(file);

                return {
                    image: bitmap,
                    width: bitmap.width,
                    height: bitmap.height,
                    close: function () {
                        bitmap.close();
                    }
                };

            } catch (error) {

                console.warn(
                    "createImageBitmap failed. Trying fallback.",
                    error
                );
            }
        }

        const objectUrl = URL.createObjectURL(file);

        try {

            const image = new Image();

            image.src = objectUrl;

            await new Promise(function (resolve, reject) {

                image.onload = resolve;

                image.onerror = function () {
                    reject(new Error("Image decoding failed."));
                };
            });

            return {
                image: image,
                width: image.naturalWidth,
                height: image.naturalHeight,
                close: function () {
                    URL.revokeObjectURL(objectUrl);
                }
            };

        } catch (error) {

            URL.revokeObjectURL(objectUrl);

            throw error;
        }
    }


    // ==========================================
    // 7. IMAGE COMPRESSION
    // ==========================================

    async function compressImage(file) {

        if (!file || !file.type.startsWith("image/")) {
            throw new Error("Please select a valid image.");
        }

        if (file.size > 12 * 1024 * 1024) {
            throw new Error("Each image must be smaller than 12 MB.");
        }

        let source;

        try {

            source = await loadImageSource(file);

        } catch (error) {

            throw new Error(
                "Could not decode image: " + file.name
            );
        }

        try {

            const maxSize = 1000;

            let width = source.width;
            let height = source.height;

            if (!width || !height) {
                throw new Error("Invalid image dimensions.");
            }

            if (width > maxSize || height > maxSize) {

                const ratio = Math.min(
                    maxSize / width,
                    maxSize / height
                );

                width = Math.round(width * ratio);
                height = Math.round(height * ratio);
            }

            const canvas = document.createElement("canvas");

            canvas.width = width;
            canvas.height = height;

            const context = canvas.getContext("2d");

            if (!context) {
                throw new Error("Could not process image.");
            }

            context.fillStyle = "#ffffff";

            context.fillRect(
                0,
                0,
                width,
                height
            );

            context.drawImage(
                source.image,
                0,
                0,
                width,
                height
            );

            const blob = await new Promise(function (resolve, reject) {

                canvas.toBlob(function (result) {

                    if (result) {
                        resolve(result);
                    } else {
                        reject(new Error("Image compression failed."));
                    }

                }, "image/jpeg", 0.70);
            });

            return {
                blob: blob,
                originalSize: file.size,
                compressedSize: blob.size
            };

        } finally {

            source.close();
        }
    }


    // ==========================================
    // 8. IMAGE UPLOAD TO SUPABASE STORAGE
    // ==========================================

    async function uploadProductImage(file, compressedBlob) {

        if (!currentUser) {
            throw new Error("Please login as admin first.");
        }

        if (!compressedBlob) {

            const result = await compressImage(file);

            compressedBlob = result.blob;
        }

        const filePath =
            currentUser.id +
            "/" +
            Date.now() +
            "-" +
            Math.random().toString(36).slice(2, 10) +
            ".jpg";

        const { error } = await supabaseClient
            .storage
            .from(STORAGE_BUCKET)
            .upload(filePath, compressedBlob, {
                contentType: "image/jpeg",
                upsert: false
            });

        if (error) {
            throw error;
        }

        const { data } = supabaseClient
            .storage
            .from(STORAGE_BUCKET)
            .getPublicUrl(filePath);

       return {
            url: data.publicUrl,
            path: filePath
        };
    }


// ==========================================
// FACEBOOK LANDSCAPE POSTER UPLOAD

// ==========================================
// FACEBOOK LANDSCAPE POSTER UPLOAD
// ONE LATEST POSTER PER PRODUCT
// ==========================================

async function uploadFacebookAdvertisementPoster(productId, blob) {

    if (!currentUser) {
        throw new Error("Please login as admin first.");
    }

    if (!productId || !blob) {
        throw new Error("Facebook advertisement data is missing.");
    }

    if (blob.size > 5 * 1024 * 1024) {
        throw new Error("Facebook advertisement must be smaller than 5 MB.");
    }

    const filePath =
        "facebook-advertisement-posters/" + productId + ".png";

    const { error } = await supabaseClient
        .storage
        .from(STORAGE_BUCKET)
        .upload(filePath, blob, {
            contentType: "image/png",
            upsert: true,
            cacheControl: "3600"
        });

    if (error) {
        throw error;
    }

    const { data } = supabaseClient
        .storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(filePath);

    return {
        url: data.publicUrl,
        path: filePath
    };
}
    // ==========================================
    // 9. GALLERY PREVIEW CLEANUP
    // ==========================================

    function clearGallerySelection() {

        galleryPreviewUrls.forEach(function (url) {
            URL.revokeObjectURL(url);
        });

        galleryPreviewUrls = [];

        selectedGalleryFiles = [];

        compressedGallery = [];

        if (galleryPreview) {
            galleryPreview.innerHTML = "";
        }

        if (galleryCount) {
            galleryCount.textContent = "0 of 5 images selected";
        }

        if (gallerySizeInfo) {
            gallerySizeInfo.hidden = true;
            gallerySizeInfo.textContent = "";
        }

        if (galleryInput) {
            galleryInput.value = "";
        }
    }


    // ==========================================
    // 10. MULTIPLE IMAGE PREVIEW + COMPRESSION
    // ==========================================

    let gallerySelectionVersion = 0;

    if (galleryInput) {

        galleryInput.addEventListener("change", async function () {

            const currentVersion = ++gallerySelectionVersion;

            clearGallerySelection();

            const files = Array.from(galleryInput.files || []);

            if (files.length === 0) return;

            if (files.length > MAX_GALLERY_IMAGES) {

                showError("You can select a maximum of 5 images.");

                galleryInput.value = "";

                return;
            }

            for (const file of files) {

                if (!file.type.startsWith("image/")) {

                    showError(
                        "Invalid image file: " + file.name
                    );

                    clearGallerySelection();

                    return;
                }

                if (file.size > 12 * 1024 * 1024) {

                    showError(
                        file.name + " is larger than 12 MB."
                    );

                    clearGallerySelection();

                    return;
                }
            }

            selectedGalleryFiles = files;

            if (galleryCount) {
                galleryCount.textContent =
                    files.length + " of 5 images selected";
            }

            if (gallerySizeInfo) {
                gallerySizeInfo.hidden = false;
                gallerySizeInfo.textContent = "Compressing images...";
            }

            let totalOriginal = 0;
            let totalCompressed = 0;

            try {

                for (let i = 0; i < files.length; i++) {

                    const file = files[i];

                    const result = await compressImage(file);

                    // Stop old compression if a new selection was made.
                    if (currentVersion !== gallerySelectionVersion) {
                        return;
                    }

                    compressedGallery.push({
                        file: file,
                        blob: result.blob,
                        originalSize: result.originalSize,
                        compressedSize: result.compressedSize
                    });

                    totalOriginal += result.originalSize;
                    totalCompressed += result.compressedSize;

                    const objectUrl = URL.createObjectURL(result.blob);

                    galleryPreviewUrls.push(objectUrl);

                    const item = document.createElement("div");

                    item.className = "gallery-preview-item";

                    const image = document.createElement("img");

                    image.src = objectUrl;
                    image.alt = "Product image " + (i + 1);

                    const details = document.createElement("p");

                    details.textContent =
                        (i + 1) + ". " + file.name +
                        "\nOriginal: " + formatFileSize(result.originalSize) +
                        "\nCompressed: " + formatFileSize(result.compressedSize);

                    item.appendChild(image);
                    item.appendChild(details);

                    if (galleryPreview) {
                        galleryPreview.appendChild(item);
                    }
                }

                if (currentVersion !== gallerySelectionVersion) {
                    return;
                }

                if (gallerySizeInfo) {

                    gallerySizeInfo.textContent =
                        "Total Original Size: " +
                        formatFileSize(totalOriginal) +
                        "\nTotal Compressed Size: " +
                        formatFileSize(totalCompressed) +
                        "\nTotal Space Saved: " +
                        formatFileSize(Math.max(0, totalOriginal - totalCompressed));
                }

            } catch (error) {

                if (currentVersion !== gallerySelectionVersion) {
                    return;
                }

                console.error("Gallery Compression Error:", error);

                clearGallerySelection();

                showError(getErrorMessage(error));
            }
        });
    }


    // ==========================================
    // 11. LOAD CATEGORIES
    // ==========================================

    async function loadSupabaseCategories() {

        if (categoryList) {
            categoryList.textContent = "Loading categories...";
        }

        const { data, error } = await supabaseClient
            .from("categories")
            .select("id, name, slug, parent_id, is_active, sort_order")
            .eq("is_active", true)
            .order("sort_order", {
                ascending: true
            });

        if (error) throw error;

        categories = Array.isArray(data) ? data : [];

        renderCategoryDropdowns();

        renderCategories();
    }


    function renderCategoryDropdowns() {

        if (categoryInput) {

            categoryInput.innerHTML =
                '<option value="">Select Category</option>';

            categories.forEach(function (category) {

                const option = document.createElement("option");

                option.value = category.id;

                option.textContent = category.parent_id
                    ? "— " + category.name
                    : category.name;

                categoryInput.appendChild(option);
            });
        }

        if (parentCategoryInput) {

            parentCategoryInput.innerHTML =
                '<option value="">Main Category</option>';

            const mainCategories = categories.filter(function (category) {
                return !category.parent_id;
            });

            mainCategories.forEach(function (category) {

                const option = document.createElement("option");

                option.value = category.id;

                option.textContent = category.name;

                parentCategoryInput.appendChild(option);
            });
        }
    }


    function renderCategories() {

        if (!categoryList) return;

        categoryList.innerHTML = "";

        const mainCategories = categories.filter(function (category) {
            return !category.parent_id;
        });

        if (mainCategories.length === 0) {

            categoryList.textContent = "No active categories found.";

            return;
        }

        mainCategories.forEach(function (mainCategory) {

            const card = document.createElement("div");

            card.className = "category-card";

            card.style.cssText =
                "background:#fff;" +
                "border:1px solid #e2e8f0;" +
                "border-radius:5px;" +
                "padding:3px 6px;" +
                "margin:1px 0;" +
                "box-sizing:border-box;";

            const heading = document.createElement("h3");

            heading.textContent = mainCategory.name;

            heading.style.cssText =
                "margin:0;" +
                "padding:0;" +
                "font-size:11px;" +
                "font-weight:600;" +
                "line-height:1.2;";

            card.appendChild(heading);

            const children = categories.filter(function (category) {
                return category.parent_id === mainCategory.id;
            });

            if (children.length > 0) {

                const childContainer = document.createElement("div");

                childContainer.style.cssText =
                    "display:flex;" +
                    "flex-wrap:wrap;" +
                    "gap:2px;" +
                    "margin-top:2px;";

                children.forEach(function (child) {

                    const item = document.createElement("span");

                    item.textContent = child.name;

                    item.style.cssText =
                        "display:inline-block;" +
                        "padding:1px 4px;" +
                        "margin:0;" +
                        "background:#f1f5f9;" +
                        "border-radius:3px;" +
                        "font-size:9px;" +
                        "line-height:1.2;" +
                        "color:#334155;" +
                        "max-width:100%;" +
                        "overflow-wrap:anywhere;";

                    childContainer.appendChild(item);
                });

                card.appendChild(childContainer);
            }

            categoryList.appendChild(card);
        });
    }


    // ==========================================
    // 12. ADD CATEGORY
    // ==========================================

    if (categoryForm) {

        categoryForm.addEventListener("submit", async function (event) {

            event.preventDefault();

            const name = categoryNameInput.value.trim();

            const parentId = parentCategoryInput.value || null;

            if (!name) return;

            const slug = makeSlug(name);

            if (!slug) {

                showError("Please enter a valid category name.");

                return;
            }

            const duplicate = categories.some(function (category) {

                return (
                    category.slug === slug &&
                    category.parent_id === parentId
                );
            });

            if (duplicate) {

                showError("This category already exists.");

                return;
            }

            const button = document.getElementById("save-category");

            button.disabled = true;
            button.textContent = "Saving...";

            try {

                const { error } = await supabaseClient
                    .from("categories")
                    .insert({
                        name: name,
                        slug: slug,
                        parent_id: parentId,
                        is_active: true
                    });

                if (error) throw error;

                categoryForm.reset();

                await loadSupabaseCategories();

                alert("Category added successfully!");

            } catch (error) {

                console.error("Category Add Error:", error);

                showError(getErrorMessage(error));

            } finally {

                button.disabled = false;

                button.textContent = "Add Category";
            }
        });
    }


    // ==========================================
    // 13. LOAD PRODUCT GALLERY DATA
    // ==========================================

    async function loadProductGalleryData() {

        productGalleryMap = {};

        const { data, error } = await supabaseClient
            .from("product_images")
            .select("id, product_id, image_url, sort_order")
            .order("sort_order", {
                ascending: true
            });

        if (error) {

            console.warn(
                "Product gallery loading error:",
                error
            );

            return;
        }

        (data || []).forEach(function (image) {

            if (!productGalleryMap[image.product_id]) {

                productGalleryMap[image.product_id] = [];
            }

            productGalleryMap[image.product_id].push(image);
        });
    }


    // ==========================================
    // 14. LOAD PRODUCTS
    // ==========================================

    async function loadSupabaseProducts() {

        if (productList) {
            productList.textContent = "Loading products...";
        }

        const { data, error } = await supabaseClient
            .from("products")
            .select(`
                id,
                name,
                category_id,
                brand,
                model,
                warranty,
                mrp,
                sale_price,
                stock,
                image_url,
                description,
                is_active,
                created_at
            `)
            .order("created_at", {
                ascending: false
            });

        if (error) throw error;

        products = Array.isArray(data) ? data : [];

        await loadProductGalleryData();

        renderProducts();

        // Refresh Facebook Advertisement product list
        renderAdProductOptions();
    }


    // ==========================================
    // FACEBOOK ADVERTISEMENT - PRODUCT OPTIONS
    // ==========================================

    function renderAdProductOptions() {

    if (!adProductSelect) return;

    const previousValue = String(adProductSelect.value || "");

    const activeProducts = products.filter(function (product) {
        return product.is_active === true;
    });

    const filteredProducts = activeProducts.filter(function (product) {

        const name = String(product.name || "").toLowerCase();

        return name.includes(adProductSearchText);
    });

    adProductSelect.innerHTML =
        '<option value="">Select a product</option>';

    filteredProducts.forEach(function (product) {

        const option = document.createElement("option");

        option.value = String(product.id);

        option.textContent =
            product.name + " - ৳" +
            Number(product.sale_price || 0).toLocaleString("en-BD");

        adProductSelect.appendChild(option);
    });

    if (
        previousValue &&
        filteredProducts.some(function (product) {
            return String(product.id) === previousValue;
        })
    ) {

        adProductSelect.value = previousValue;

    } else {

        adProductSelect.value = "";
    }

    updateAdPreview();
}
    // ==========================================
    // 15. RENDER AND EDIT PRODUCTS
    // SEARCH + ONE PRODUCT DETAILS AT A TIME
    // ==========================================

    // Create search box automatically

    let productSearchInput =
        document.getElementById("admin-product-search");

    if (!productSearchInput) {

        productSearchInput = document.createElement("input");

        productSearchInput.id = "admin-product-search";

        productSearchInput.type = "search";

        productSearchInput.placeholder = "Search products by name...";

        productSearchInput.autocomplete = "off";

        productSearchInput.style.cssText =
            "width:100%;box-sizing:border-box;padding:13px;" +
            "margin:0 0 14px;border:1px solid #34445d;" +
            "border-radius:9px;background:#172033;color:#fff;" +
            "font-size:15px;";

        productList.parentNode.insertBefore(
            productSearchInput,
            productList
        );
    }


    productSearchInput.addEventListener("input", function () {

        productSearchText = this.value.trim().toLowerCase();

        expandedProductId = null;

        renderProducts();
    });


    function renderProducts() {

        if (!productList) return;

        productList.innerHTML = "";

        const filteredProducts = products.filter(function (product) {

            const name = (product.name || "").toLowerCase();

            return name.includes(productSearchText);
        });

        if (filteredProducts.length === 0) {

            const message = document.createElement("p");

            message.textContent = productSearchText
                ? "No matching products found."
                : "No products added yet.";

            productList.appendChild(message);

            return;
        }

        filteredProducts.forEach(function (product) {

            const card = document.createElement("div");

            card.className = "product-card";

            card.style.cssText =
                "margin-bottom:12px;padding:12px;" +
                "border-radius:10px;border:1px solid #34445d;";


            // PRODUCT HEADER

            const header = document.createElement("div");

            header.style.cssText =
                "display:flex;align-items:center;gap:12px;" +
                "cursor:pointer;";

            const productImage = document.createElement("img");

            productImage.src = product.image_url ||
                "https://placehold.co/100x100?text=No+Image";

            productImage.alt = product.name || "Product";

            productImage.loading = "lazy";

            productImage.style.cssText =
                "width:65px;height:65px;object-fit:cover;" +
                "border-radius:8px;background:#fff;flex-shrink:0;";

            const titleArea = document.createElement("div");

            titleArea.style.cssText =
                "flex:1;min-width:0;";

            const name = document.createElement("h3");

            name.textContent = product.name || "Unnamed Product";

            name.style.cssText =
                "margin:0;font-size:15px;color:inherit;" +
                "overflow-wrap:anywhere;";

            const shortInfo = document.createElement("p");

            shortInfo.textContent =
                "৳" + Number(product.sale_price || 0).toLocaleString("en-BD");

            shortInfo.style.cssText =
                "margin:5px 0 0;font-size:13px;opacity:0.75;";

            const arrow = document.createElement("span");

            arrow.textContent =
                expandedProductId === product.id ? "▲" : "▼";

            arrow.style.cssText =
                "font-size:16px;padding:8px;";

            titleArea.appendChild(name);
            titleArea.appendChild(shortInfo);

            header.appendChild(productImage);
            header.appendChild(titleArea);
            header.appendChild(arrow);

            card.appendChild(header);


            // CLICK TO OPEN / CLOSE DETAILS

            header.addEventListener("click", function () {

                if (expandedProductId === product.id) {

                    expandedProductId = null;

                } else {

                    expandedProductId = product.id;
                }

                renderProducts();
            });


            // HIDDEN DETAILS

            if (expandedProductId === product.id) {

                const info = document.createElement("div");

                info.className = "product-info";

                info.style.cssText =
                    "margin-top:14px;padding-top:14px;" +
                    "border-top:1px solid #34445d;";


                function addLabel(text) {

                    const label = document.createElement("label");

                    label.textContent = text;

                    label.style.display = "block";

                    label.style.marginTop = "10px";

                    info.appendChild(label);
                }


                function createInput(type, value, placeholder) {

                    const input = document.createElement("input");

                    input.type = type;

                    input.value = value ?? "";

                    input.placeholder = placeholder || "";

                    input.style.cssText =
                        "width:100%;box-sizing:border-box;" +
                        "padding:10px;margin-top:5px;" +
                        "border-radius:7px;";

                    info.appendChild(input);

                    return input;
                }


                function addText(text) {

                    const paragraph = document.createElement("p");

                    paragraph.textContent = text;

                    info.appendChild(paragraph);
                }


                // PRODUCT INFORMATION

                addText(
                    "Category: " +
                    getCategoryName(product.category_id)
                );

                addText(
                    "Status: " +
                    (product.is_active ? "Active" : "Inactive")
                );


                // GALLERY THUMBNAILS

                const galleryImages =
                    productGalleryMap[product.id] || [];

                if (galleryImages.length > 0) {

                    addText(
                        "Gallery Images: " + galleryImages.length
                    );

                    const thumbnails = document.createElement("div");

                    thumbnails.className =
                        "product-gallery-thumbnails";

                    thumbnails.style.cssText =
                        "display:flex;flex-wrap:wrap;gap:8px;";

                    galleryImages.forEach(function (galleryImage) {

                        const img = document.createElement("img");

                        img.src = galleryImage.image_url;

                        img.alt = "Product gallery image";

                        img.loading = "lazy";

                        img.style.cssText =
                            "width:65px;height:65px;" +
                            "object-fit:cover;border-radius:7px;";

                        thumbnails.appendChild(img);
                    });

                    info.appendChild(thumbnails);
                }


                // BRAND

                addLabel("Brand");

                const brand = createInput(
                    "text",
                    product.brand,
                    "Enter brand"
                );


                // MODEL

                addLabel("Model");

                const model = createInput(
                    "text",
                    product.model,
                    "Enter model"
                );


                // WARRANTY

                addLabel("Warranty");

                const warranty = createInput(
                    "text",
                    product.warranty,
                    "Example: 1 Year Warranty"
                );


                // MRP

                addLabel("MRP (Regular Price)");

                const mrp = createInput(
                    "number",
                    product.mrp,
                    "Enter MRP"
                );

                mrp.min = "1";


                // SELLING PRICE

                addLabel("Selling Price");

                const price = createInput(
                    "number",
                    product.sale_price,
                    "Enter selling price"
                );

                price.min = "1";


                // STOCK

                addLabel("Stock Quantity");

                const stock = createInput(
                    "number",
                    product.stock,
                    "Enter stock"
                );

                stock.min = "0";


                // DESCRIPTION

                addLabel("Description");

                const description = document.createElement("textarea");

                description.value = product.description || "";

                description.rows = 4;

                description.style.cssText =
                    "width:100%;box-sizing:border-box;" +
                    "padding:10px;margin-top:5px;border-radius:7px;";

                info.appendChild(description);


                // UPDATE PRODUCT

                const updateButton = document.createElement("button");

                updateButton.type = "button";

                updateButton.textContent = "Update Product";

                updateButton.addEventListener("click", async function () {

                    const newMrp = Number(mrp.value);

                    const newPrice = Number(price.value);

                    const newStock = Number(stock.value);

                    if (
                        !Number.isSafeInteger(newMrp) ||
                        newMrp < 1 ||
                        !Number.isSafeInteger(newPrice) ||
                        newPrice < 1 ||
                        newPrice > newMrp ||
                        !Number.isSafeInteger(newStock) ||
                        newStock < 0
                    ) {

                        showError(
                            "Enter valid prices and stock. Selling Price cannot exceed MRP."
                        );

                        return;
                    }

                    updateButton.disabled = true;

                    updateButton.textContent = "Updating...";

                    try {

                        const { error } = await supabaseClient
                            .from("products")
                            .update({
                                brand: brand.value.trim() || null,
                                model: model.value.trim() || null,
                                warranty: warranty.value.trim() || null,
                                mrp: newMrp,
                                sale_price: newPrice,
                                stock: newStock,
                                description: description.value.trim() || null
                            })
                            .eq("id", product.id);

                        if (error) throw error;

                        await loadSupabaseProducts();

                        alert("Product updated successfully.");

                    } catch (error) {

                        console.error(error);

                        showError(getErrorMessage(error));

                    } finally {

                        updateButton.disabled = false;

                        updateButton.textContent = "Update Product";
                    }
                });

                info.appendChild(updateButton);


                // CHANGE MAIN IMAGE

                addLabel("Change Main Product Image");

                const newImageInput = document.createElement("input");

                newImageInput.type = "file";

                newImageInput.accept = "image/jpeg,image/png,image/webp";

                info.appendChild(newImageInput);

                const changeImageInfo = createImageInfoElement();

                info.appendChild(changeImageInfo);

                let changeImageBlob = null;

                let changeImageFile = null;

                newImageInput.addEventListener("change", async function () {

                    const file = newImageInput.files[0];

                    changeImageBlob = null;

                    changeImageFile = null;

                    if (!file) {

                        changeImageInfo.hidden = true;

                        return;
                    }

                    changeImageInfo.hidden = false;

                    changeImageInfo.textContent = "Compressing image...";

                    try {

                        const result = await compressImage(file);

                        if (newImageInput.files[0] !== file) return;

                        changeImageBlob = result.blob;

                        changeImageFile = file;

                        showImageSizeInfo(
                            changeImageInfo,
                            result.originalSize,
                            result.compressedSize
                        );

                    } catch (error) {

                        changeImageInfo.textContent = error.message;

                        showError(error.message);
                    }
                });


                const changeImageButton = document.createElement("button");

                changeImageButton.type = "button";

                changeImageButton.textContent = "Update Main Image";

                changeImageButton.addEventListener("click", async function () {

                    const file = newImageInput.files[0];

                    if (!file) {

                        showError("Please choose an image first.");

                        return;
                    }

                    changeImageButton.disabled = true;

                    changeImageButton.textContent = "Uploading...";

                    try {

                        const uploaded = await uploadProductImage(
                            file,
                            changeImageFile === file ? changeImageBlob : null
                        );

                        const { error } = await supabaseClient
                            .from("products")
                            .update({
                                image_url: uploaded.url
                            })
                            .eq("id", product.id);

                        if (error) throw error;

                        await loadSupabaseProducts();

                        alert("Main product image updated successfully.");

                    } catch (error) {

                        console.error(error);

                        showError(getErrorMessage(error));

                    } finally {

                        changeImageButton.disabled = false;

                        changeImageButton.textContent = "Update Main Image";
                    }
                });

                info.appendChild(changeImageButton);


                // DELETE PRODUCT

                const deleteButton = document.createElement("button");

                deleteButton.type = "button";

                deleteButton.textContent = "Delete Product";

                deleteButton.style.cssText =
                    "background:#b91c1c;color:#fff;margin-top:15px;";

                deleteButton.addEventListener("click", async function () {

                    const confirmed = confirm(
                        "Are you sure you want to delete this product?"
                    );

                    if (!confirmed) return;

                    deleteButton.disabled = true;

                    deleteButton.textContent = "Deleting...";

                    try {

                        const { error } = await supabaseClient
                            .from("products")
                            .delete()
                            .eq("id", product.id);

                        if (error) throw error;

                        expandedProductId = null;

                        await loadSupabaseProducts();

                        alert("Product deleted successfully.");

                    } catch (error) {

                        console.error(error);

                        showError(getErrorMessage(error));

                    } finally {

                        deleteButton.disabled = false;

                        deleteButton.textContent = "Delete Product";
                    }
                });

                info.appendChild(deleteButton);

                card.appendChild(info);
            }

            productList.appendChild(card);
        });
    }

// ==========================================
// 16. ADD NEW PRODUCT WITH GALLERY
// AUTOMATIC FACEBOOK POSTER GENERATION
// ==========================================

productForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const name = nameInput.value.trim();
    const brand = brandInput.value.trim();
    const model = modelInput.value.trim();
    const warranty = warrantyInput.value.trim();
    const categoryId = categoryInput.value;

    const selectedCategory = categories.find(function (category) {
        return category.id === categoryId;
    });

    const mrp = Number(mrpInput.value);
    const price = Number(priceInput.value);
    const stock = Number(stockInput.value);

    const imageUrl = imageInput.value.trim();
    const description = descriptionInput.value.trim();

    if (
        !name ||
        !selectedCategory ||
        !Number.isSafeInteger(mrp) ||
        mrp < 1 ||
        !Number.isSafeInteger(price) ||
        price < 1 ||
        price > mrp ||
        !Number.isSafeInteger(stock) ||
        stock < 0
    ) {
        showError(
            "Enter valid product information. Selling Price cannot exceed MRP."
        );
        return;
    }

    if (!validateImageUrl(imageUrl)) {
        showError("Please enter a valid image URL.");
        return;
    }

    const files = selectedGalleryFiles.slice();

    if (files.length > MAX_GALLERY_IMAGES) {
        showError("Maximum 5 images are allowed.");
        return;
    }

    if (files.length !== compressedGallery.length) {
        showError(
            "Please wait until all images are compressed."
        );
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    let uploadedImages = [];
    let productSaved = false;
    let gallerySaveWarning = "";
    let savedProduct = null;

    try {

        // STEP 1: UPLOAD SELECTED IMAGES

        for (let i = 0; i < files.length; i++) {

            const uploaded = await uploadProductImage(
                files[i],
                compressedGallery[i].blob
            );

            uploadedImages.push({
                image_url: uploaded.url,
                sort_order: i + 1
            });
        }

        // STEP 2: FIRST IMAGE IS MAIN IMAGE

        const finalImage = uploadedImages.length > 0
            ? uploadedImages[0].image_url
            : (imageUrl || null);

        // STEP 3: INSERT PRODUCT

        const newProduct = {
            name: name,
            brand: brand || null,
            model: model || null,
            warranty: warranty || null,
            category_id: selectedCategory.id,
            mrp: mrp,
            sale_price: price,
            stock: stock,
            image_url: finalImage,
            description: description || null,
            is_active: true
        };

        const { data: insertedProduct, error: productError } =
            await supabaseClient
                .from("products")
                .insert(newProduct)
                .select("id")
                .single();

        if (productError) {
            throw productError;
        }

        // Product is now safely saved.
        productSaved = true;

        savedProduct = Object.assign(
            {},
            newProduct,
            { id: insertedProduct.id }
        );

        // STEP 4: SAVE GALLERY RECORDS
        // Gallery failure must NOT cancel product saving
        // or automatic advertisement generation.

        if (uploadedImages.length > 0) {

            const galleryRows = uploadedImages.map(function (image) {

                return {
                    product_id: insertedProduct.id,
                    image_url: image.image_url,
                    sort_order: image.sort_order
                };
            });

            const { error: galleryError } = await supabaseClient
                .from("product_images")
                .insert(galleryRows);

            if (galleryError) {

                console.error(
                    "Gallery Database Error:",
                    galleryError
                );

                gallerySaveWarning =
                    "Gallery images uploaded, but their database records could not be saved. " +
                    "Please check product_images permissions.";
            }
        }

        // STEP 5: RESET FORM

        productForm.reset();
        clearGallerySelection();

        // STEP 6: RELOAD PRODUCTS

        try {

            await loadSupabaseProducts();

            const refreshedProduct = products.find(function (item) {
                return item.id === insertedProduct.id;
            });

            if (refreshedProduct) {
                savedProduct = refreshedProduct;
            }

        } catch (reloadError) {

            console.error(
                "Product Reload Error:",
                reloadError
            );

            // Keep the saved product available locally.
            products = products.filter(function (item) {
                return item.id !== insertedProduct.id;
            });

            products.unshift(savedProduct);

            renderProducts();
            renderAdProductOptions();
        }

        // STEP 7: SELECT THE NEW PRODUCT

        if (adProductSelect) {

            let optionExists = Array.from(
                adProductSelect.options
            ).some(function (option) {
                return option.value === savedProduct.id;
            });

            if (!optionExists) {

                const option = document.createElement("option");

                option.value = savedProduct.id;
                option.textContent =
                    savedProduct.name + " - ৳" +
                    Number(savedProduct.sale_price || 0)
                        .toLocaleString("en-BD");

                adProductSelect.appendChild(option);
            }

            adProductSelect.value = savedProduct.id;

            // Clear previous poster preview before generating.
            updateAdPreview();
        }

        // STEP 8: AUTOMATIC POSTER GENERATION

        let posterGenerated = false;

        if (savedProduct && savedProduct.id) {

            posterGenerated = await generateAdvertisement(
                savedProduct,
                { automatic: true }
            );
        }

        // STEP 9: FINAL RESULT

        let message = "Product saved successfully!";

        if (posterGenerated) {

            message +=
                "\n\nFacebook advertisement poster generated and uploaded successfully.";

        } else {

            message +=
                "\n\nPoster generation failed. You can retry using Generate Advertisement.";

        }

        if (gallerySaveWarning) {
            message += "\n\nGallery Warning: " + gallerySaveWarning;
        }

        alert(message);

    } catch (error) {

        console.error("Product Save Error:", error);

        if (productSaved) {

            showError(
                "Product was already saved successfully. " +
                "Do not add it again.\n\n" +
                getErrorMessage(error)
            );

        } else {

            showError(getErrorMessage(error));
        }

    } finally {

        saveButton.disabled = false;
        saveButton.textContent = "Save Product";
    }
});

    // ==========================================
    // 17. INITIALIZE DASHBOARD
    // ==========================================

    async function initializeDashboard() {

        productList.textContent = "Loading products...";

        categoryList.textContent = "Loading categories...";

        try {

            await loadSupabaseCategories();

            await loadSupabaseProducts();

            console.log("BK Electronics Admin Ready!");

        } catch (error) {

            console.error("Dashboard Load Error:", error);

            showError(
                "Could not load dashboard data: " +
                getErrorMessage(error)
            );
        }
    }


    // ==========================================
    // 18. CHECK EXISTING LOGIN SESSION
    // ==========================================

    async function checkExistingSession() {

        setDashboardVisible(false);

        const { data, error } =
            await supabaseClient.auth.getSession();

        if (error) {

            console.error("Session Error:", error);

            loginError.textContent =
                "Could not verify login session.";

            return;
        }

        if (!data.session) {

            setDashboardVisible(false);

            return;
        }

        await activateAdmin(data.session.user);
    }


    // ==========================================
    // 19. AUTH STATE LISTENER
    // ==========================================

    supabaseClient.auth.onAuthStateChange(
        function (event, session) {

            if (event === "SIGNED_OUT") {

                currentUser = null;

                setDashboardVisible(false);
            }
        }
    );


// ==========================================
    // 20. FACEBOOK ADVERTISEMENT PREVIEW
    // LANDSCAPE ONLY
    // ==========================================

    function updateAdPreview() {

        if (
            !adProductSelect ||
            !adPreviewImage ||
            !adPreviewTitle ||
            !adPreviewText ||
            !adPreviewPrice ||
            !adShareButton
        ) {
            return;
        }

        if (generatedAdUrl) {
            URL.revokeObjectURL(generatedAdUrl);
            generatedAdUrl = null;
        }

        if (adGeneratedImage) {
            adGeneratedImage.removeAttribute("src");
            adGeneratedImage.hidden = true;
        }

        if (adGenerateButton) {
            adGenerateButton.disabled = true;
        }

        adShareButton.disabled = true;

        if (adStatus) {
            adStatus.textContent = "";
        }

        const product = products.find(function (item) {
            return (
                item.id === adProductSelect.value &&
                item.is_active === true
            );
        });

        if (!product) {

            adPreviewImage.removeAttribute("src");
            adPreviewImage.hidden = true;

            adPreviewTitle.textContent = "Select a product";
            adPreviewText.textContent =
                "Product information will appear here.";
            adPreviewPrice.textContent =
                "Price will appear here";

            return;
        }

        const mrp = Number(product.mrp || 0);
        const salePrice = Number(product.sale_price || 0);
        const stock = Number(product.stock || 0);

        const discount = Math.max(0, mrp - salePrice);

        const discountPercent = mrp > 0
            ? Math.round((discount / mrp) * 100)
            : 0;

        const money = function (value) {
            return Number(value).toLocaleString("en-BD");
        };

        if (product.image_url) {
            adPreviewImage.crossOrigin = "anonymous";
            adPreviewImage.src = product.image_url;
            adPreviewImage.hidden = false;
        } else {
            adPreviewImage.removeAttribute("src");
            adPreviewImage.hidden = true;
        }

        adPreviewTitle.textContent =
            product.name || "BK Electronics Product";

        adPreviewText.textContent =
            "Category: " + getCategoryName(product.category_id) +
            "\nStock: " + stock;

        let priceText =
            "Selling Price: ৳" + money(salePrice);

        if (discount > 0) {
            priceText +=
                "\nMRP: ৳" + money(mrp) +
                "\nYou Save: ৳" + money(discount) +
                "\n" + discountPercent + "% OFF";
        }

        adPreviewPrice.textContent = priceText;

        if (adGenerateButton) {
            adGenerateButton.disabled = false;
        }
    }
// ==========================================
// FACEBOOK ADVERTISEMENT PRODUCT SEARCH
// ENTER SELECTS FIRST MATCHING PRODUCT
// ==========================================

if (adProductSearchInput) {

    adProductSearchInput.addEventListener("input", function () {

        adProductSearchText = this.value
            .trim()
            .toLowerCase();

        renderAdProductOptions();
    });

    adProductSearchInput.addEventListener("keydown", function (event) {

        if (event.key === "Enter") {

            event.preventDefault();

            const searchText = this.value
                .trim()
                .toLowerCase();

            if (!searchText) {
                return;
            }

            const matchingProduct = products.find(function (product) {

                const name = String(product.name || "").toLowerCase();

                return (
                    product.is_active === true &&
                    name.includes(searchText)
                );
            });

            if (!matchingProduct) {

                if (adStatus) {
                    adStatus.textContent =
                        "No matching product found.";
                }

                return;
            }

            adProductSelect.value = String(matchingProduct.id);

            updateAdPreview();

            adProductSelect.dispatchEvent(
                new Event("change", { bubbles: true })
            );
        }
    });
}

    // ==========================================
    // 21. FACEBOOK ADVERTISEMENT EVENTS
    // ==========================================

    if (adProductSelect) {
        adProductSelect.addEventListener(
            "change",
            updateAdPreview
        );
    }


    // ==========================================
    // 22. FACEBOOK SHARE BUTTON
    // LANDSCAPE POSTER VIA NETLIFY FUNCTION
    // ==========================================

    if (adShareButton) {

        adShareButton.addEventListener("click", function () {

            const product = products.find(function (item) {
                return (
                    String(item.id) === String(adProductSelect.value) &&
                    item.is_active === true
                );
            });

            if (!product) {
                adStatus.textContent = "Please select a product.";
                return;
            }

            if (!generatedAdUrl) {
                adStatus.textContent =
                    "Please generate and upload the advertisement first.";
                return;
            }

            const SITE_URL =
    "https://bk-electronics-shopbd.netlify.app";

            const shareURL =
                SITE_URL +
                "/.netlify/functions/facebook-share?id=" +
                encodeURIComponent(product.id);

            const dialogURL =
                "https://www.facebook.com/sharer/sharer.php?u=" +
                encodeURIComponent(shareURL);

            window.open(
                dialogURL,
                "_blank",
                "noopener,noreferrer"
            );

            adStatus.textContent =
                "Facebook sharing window opened.";
        });
    }


// ==========================================
    // 22A. ADVERTISEMENT DRAWING HELPERS
    // ==========================================

    function createAdRoundedPath(ctx, x, y, width, height, radius) {
        const r = Math.min(radius, width / 2, height / 2);

        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + width - r, y);
        ctx.arcTo(x + width, y, x + width, y + r, r);
        ctx.lineTo(x + width, y + height - r);
        ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
        ctx.lineTo(x + r, y + height);
        ctx.arcTo(x, y + height, x, y + height - r, r);
        ctx.lineTo(x, y + r);
        ctx.arcTo(x, y, x + r, y, r);
        ctx.closePath();
    }

    function drawAdRoundRect(ctx, x, y, width, height, radius, color) {
        createAdRoundedPath(ctx, x, y, width, height, radius);
        ctx.fillStyle = color;
        ctx.fill();
    }

    function loadAdvertisementImage(url) {
        return new Promise(function (resolve, reject) {
            if (!url) {
                reject(new Error("This product has no image."));
                return;
            }

            const image = new Image();
            image.crossOrigin = "anonymous";

            image.onload = function () {
                resolve(image);
            };

            image.onerror = function () {
                reject(new Error("Product image could not be loaded."));
            };

            image.src = url;
        });
    }

    // FULL PRODUCT IMAGE - NO CROPPING

    function drawAdvertisementImage(ctx, image, x, y, width, height) {
        const ratio = Math.min(
            width / image.width,
            height / image.height
        );

        const drawWidth = image.width * ratio;
        const drawHeight = image.height * ratio;

        ctx.drawImage(
            image,
            x + (width - drawWidth) / 2,
            y + (height - drawHeight) / 2,
            drawWidth,
            drawHeight
        );
    }

    // FIT TEXT TO AVAILABLE WIDTH

    function fitAdvertisementText(ctx, text, maxWidth, fontSize, minSize) {
        let size = fontSize;

        while (size > minSize) {
            ctx.font = "bold " + size + "px Arial";

            if (ctx.measureText(text).width <= maxWidth) {
                break;
            }

            size -= 2;
        }

        return size;
    }

    // PRODUCT NAME - MAXIMUM TWO LINES

    function drawFittedProductName(ctx, text, x, y, maxWidth, maxLines) {
        const words = String(text || "Electronics Product")
            .trim()
            .split(/\s+/);

        let fontSize = 43;
        let lines = [];

        while (fontSize >= 25) {
            ctx.font = "bold " + fontSize + "px Arial";
            lines = [];

            let line = "";

            for (const word of words) {
                const test = line ? line + " " + word : word;

                if (ctx.measureText(test).width > maxWidth && line) {
                    lines.push(line);
                    line = word;
                } else {
                    line = test;
                }
            }

            if (line) lines.push(line);

            if (
                lines.length <= maxLines &&
                lines.every(item => ctx.measureText(item).width <= maxWidth)
            ) {
                break;
            }

            fontSize -= 2;
        }

        ctx.font = "bold " + fontSize + "px Arial";
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "left";

        lines.slice(0, maxLines).forEach(function (line, index) {
            ctx.fillText(line, x, y + index * 46);
        });

        return y + Math.min(lines.length, maxLines) * 46;
    }

    // ==========================================
    // 22B. PREMIUM LANDSCAPE POSTER
    // SIZE: 1200 x 630
    // CLEAR, BOLD AND READABLE TEXT
    // ==========================================

    async function createFacebookLandscapePoster(product, productImage) {
        const canvas = document.createElement("canvas");
        canvas.width = 1200;
        canvas.height = 630;

        const ctx = canvas.getContext("2d");

        if (!ctx) {
            throw new Error("Landscape canvas is not supported.");
        }

        // BACKGROUND

        const background = ctx.createLinearGradient(0, 0, 1200, 630);
        background.addColorStop(0, "#07182f");
        background.addColorStop(0.55, "#174c82");
        background.addColorStop(1, "#07182f");

        ctx.fillStyle = background;
        ctx.fillRect(0, 0, 1200, 630);

        // DECORATION

        ctx.fillStyle = "#ff6b00";
        ctx.beginPath();
        ctx.arc(1190, 20, 120, 0, Math.PI * 2);
        ctx.fill();

        // HEADER

        ctx.textAlign = "center";
        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 39px Arial";
        ctx.fillText("BK ELECTRONICS", 600, 46);

        ctx.fillStyle = "#e7f0ff";
        ctx.font = "bold 17px Arial";
        ctx.fillText("YOUR TRUSTED ELECTRONICS STORE", 600, 75);

        drawAdRoundRect(ctx, 490, 89, 220, 5, 2, "#ff7200");

        // PRODUCT IMAGE PANEL

        drawAdRoundRect(ctx, 35, 112, 500, 475, 22, "#ffffff");

        ctx.save();

        createAdRoundedPath(ctx, 50, 127, 470, 445, 16);
        ctx.clip();

        drawAdvertisementImage(
            ctx,
            productImage,
            65,
            140,
            440,
            420
        );

        ctx.restore();

        // PRODUCT INFORMATION

        const mrp = Number(product.mrp || 0);
        const price = Number(product.sale_price || 0);
        const stock = Number(product.stock || 0);

        const discount = Math.max(0, mrp - price);

        const discountPercent = mrp > 0
            ? Math.round((discount / mrp) * 100)
            : 0;

        const money = function (value) {
            return Number(value).toLocaleString("en-BD");
        };

        ctx.textAlign = "left";

        // PRODUCT NAME

        drawFittedProductName(
            ctx,
            product.name || "Electronics Product",
            585,
            170,
            550,
            2
        );

        // CATEGORY

        ctx.fillStyle = "#e5efff";
        ctx.font = "bold 22px Arial";

        ctx.fillText(
            String(getCategoryName(product.category_id) || ""),
            585,
            276
        );

        // PRICE LABEL

        ctx.fillStyle = "#ffd0a8";
        ctx.font = "bold 23px Arial";

        ctx.fillText("SPECIAL PRICE", 585, 330);

        // SALE PRICE

        const saleText = "৳" + money(price);

        const saleFontSize = fitAdvertisementText(
            ctx,
            saleText,
            550,
            70,
            42
        );

        ctx.fillStyle = "#ff8a00";
        ctx.font = "bold " + saleFontSize + "px Arial";

        ctx.fillText(saleText, 585, 405);

        // MRP AND DISCOUNT

        if (discount > 0) {
            const mrpText = "MRP: ৳" + money(mrp);

            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 36px Arial";

            ctx.fillText(mrpText, 585, 444);

            const mrpWidth = ctx.measureText(mrpText).width;

            ctx.strokeStyle = "#ff7777";
            ctx.lineWidth = 4;

            ctx.beginPath();
            ctx.moveTo(585, 437);
            ctx.lineTo(585 + mrpWidth, 437);
            ctx.stroke();

            // DISCOUNT BADGE

            drawAdRoundRect(
                ctx,
                585,
                460,
                350,
                47,
                12,
                "#fff0e5"
            );

            const discountText =
                "SAVE ৳" + money(discount) +
                " (" + discountPercent + "% OFF)";

            const discountFontSize = fitAdvertisementText(
                ctx,
                discountText,
                320,
                21,
                15
            );

            ctx.fillStyle = "#c94300";
            ctx.font = "bold " + discountFontSize + "px Arial";

            ctx.fillText(discountText, 600, 490);

        } else {
            ctx.fillStyle = "#ffffff";
            ctx.font = "bold 30px Arial";

            ctx.fillText(
                "Best Price at BK Electronics",
                585,
                460
            );
        }

        // STOCK

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 30px Arial";

        ctx.fillText(
            stock > 0
                ? "Stock Available: " + stock
                : "Currently Out of Stock",
            585,
            535
        );

        // WARRANTY

        if (product.warranty) {
            const warrantyText =
                "Warranty: " + String(product.warranty).slice(0, 45);

            const warrantyFontSize = fitAdvertisementText(
                ctx,
                warrantyText,
                550,
                18,
                13
            );

            ctx.fillStyle = "#e5efff";
           
ctx.font = "bold " + warrantyFontSize + "px Arial";

            ctx.fillText(warrantyText, 585, 563);
        }

        // FOOTER

        ctx.fillStyle = "#ffb16f";
        ctx.font = "bold 17px Arial";
        ctx.textAlign = "center";

        ctx.fillText(
            "bk-electronics-shop.netlify.app",
            600,
            612
        );

        // PNG OUTPUT - NO JPEG COMPRESSION

        return await new Promise(function (resolve, reject) {
            canvas.toBlob(function (blob) {
                if (blob) {
                    resolve(blob);
                } else {
                    reject(new Error("Could not create Facebook poster."));
                }
            }, "image/png");
        });
    }
    // ==========================================
    // 22C. GENERATE LANDSCAPE ADVERTISEMENT
    // AUTOMATIC + MANUAL
    // ==========================================

    async function generateAdvertisement(
        productOverride, options
    ) {

        options = options || {};

        const automatic = options.automatic === true;

        if (
            !adProductSelect ||
            !adGenerateButton ||
            !adGeneratedImage ||
            !adStatus ||
            !adShareButton
        ) {
            console.error(
                "Advertisement HTML elements are missing."
            );

            return false;
        }

        const product = productOverride || products.find(
            function (item) {
                return (
                    item.id === adProductSelect.value &&
                    item.is_active === true
                );
            }
        );

        if (!product || product.is_active !== true) {
            adStatus.textContent = "Please select a product.";
            return false;
        }

        const selectedProductId = product.id;

        const mrp = Number(product.mrp || 0);
        const salePrice = Number(product.sale_price || 0);

        if (
            !Number.isFinite(mrp) ||
            !Number.isFinite(salePrice) ||
            mrp <= 0 ||
            salePrice <= 0 ||
            salePrice > mrp
        ) {
            adStatus.textContent =
                "Product price information is invalid.";

            return false;
        }

        if (!product.image_url) {
            adStatus.textContent =
                "This product has no product image.";

            return false;
        }

        adGenerateButton.disabled = true;
        adShareButton.disabled = true;

        adGenerateButton.textContent = "Generating...";

        if (generatedAdUrl) {
            URL.revokeObjectURL(generatedAdUrl);
            generatedAdUrl = null;
        }

        adGeneratedImage.removeAttribute("src");
        adGeneratedImage.hidden = true;

        adStatus.textContent = "Loading product image...";

        try {

            const productImage =
                await loadAdvertisementImage(product.image_url);

            if (
                !automatic &&
                adProductSelect.value !== selectedProductId
            ) {
                throw new Error(
                    "Product selection changed. Generate again."
                );
            }

            // CREATE 1200 x 630 LANDSCAPE

            adStatus.textContent =
                "Creating 1200 × 630 landscape advertisement...";

            const landscapeBlob =
                await createFacebookLandscapePoster(
                    product,
                    productImage
                );

            if (!landscapeBlob) {
                throw new Error(
                    "Landscape poster creation failed."
                );
            }

            if (landscapeBlob.size > 5 * 1024 * 1024) {
                throw new Error(
                    "Advertisement image must be smaller than 5 MB."
                );
            }

            if (
                !automatic &&
                adProductSelect.value !== selectedProductId
            ) {
                throw new Error(
                    "Product selection changed. Generate again."
                );
            }

            // UPLOAD TO SAME STORAGE PATH
            // OLD LANDSCAPE POSTER WILL BE REPLACED

            adStatus.textContent =
                "Uploading landscape advertisement to Supabase...";

            const uploaded =
                await uploadFacebookAdvertisementPoster(
                    product.id,
                    landscapeBlob
                );

            if (!uploaded || !uploaded.url) {
                throw new Error(
                    "Landscape poster upload failed."
                );
            }

            console.log(
                "Landscape Poster uploaded:",
                uploaded.url
            );

            if (
                !automatic &&
                adProductSelect.value !== selectedProductId
            ) {
                throw new Error(
                    "Poster uploaded. Select the product again to preview it."
                );
            }

            // LANDSCAPE PREVIEW ONLY

            generatedAdUrl =
                URL.createObjectURL(landscapeBlob);

            adGeneratedImage.src = generatedAdUrl;
            adGeneratedImage.hidden = false;

            adGeneratedImage.style.width = "100%";
            adGeneratedImage.style.maxWidth = "100%";
            adGeneratedImage.style.height = "auto";
            adGeneratedImage.style.aspectRatio = "1200 / 630";
            adGeneratedImage.style.objectFit = "contain";

            adShareButton.disabled = false;

            adStatus.textContent =
                "Landscape advertisement generated and uploaded successfully.";

            return true;

        } catch (error) {

            console.error(
                "Advertisement Generation Error:",
                error
            );

            adStatus.textContent =
                "Advertisement generation failed: " +
                getErrorMessage(error);

            adShareButton.disabled = true;

            return false;

        } finally {

            adGenerateButton.disabled = false;

            adGenerateButton.textContent =
                "Generate Advertisement";
        }
    }


    // ==========================================
    // 22D. GENERATE BUTTON EVENT
    // ==========================================

    if (adGenerateButton) {

        adGenerateButton.addEventListener(
            "click",
            function () {
                generateAdvertisement();
            }
        );
    }


    // ==========================================
    // NO DOWNLOAD BUTTON OR DOWNLOAD LISTENER
    // ==========================================

// ==========================================
// 23. START APPLICATION
// ==========================================

checkExistingSession();

});