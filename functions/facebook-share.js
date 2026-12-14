const SUPABASE_URL = "https://acuzlrzcotpigiixezbe.supabase.co";
const SUPABASE_KEY = "sb_publishable_MBP091UKA7nTFeqCe6BavQ_VXpJLahY";
const STORAGE_BUCKET = "product-images";

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function cleanText(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
}

function money(value) {
    const number = Number(value);
    return Number.isFinite(number)
        ? number.toLocaleString("en-IN")
        : "0";
}

function isValidUUID(value) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function isValidLandscapePNG(buffer) {
    if (buffer.byteLength < 24) return false;

    const bytes = new Uint8Array(buffer);

    return (
        bytes[0] === 137 &&
        bytes[1] === 80 &&
        bytes[2] === 78 &&
        bytes[3] === 71 &&
        bytes[12] === 73 &&
        bytes[13] === 72 &&
        bytes[14] === 68 &&
        bytes[15] === 82 &&
        new DataView(buffer).getUint32(16) === 1200 &&
        new DataView(buffer).getUint32(20) === 630
    );
}

async function getSupabaseData(table, query) {
    const response = await fetch(
        `${SUPABASE_URL}/rest/v1/${table}?${query}`,
        {
            headers: {
                apikey: SUPABASE_KEY,
                Authorization: `Bearer ${SUPABASE_KEY}`
            }
        }
    );

    if (!response.ok) {
        throw new Error(`Supabase request failed: ${table}`);
    }

    return response.json();
}

function htmlResponse(html, status = 200) {
    return new Response(html, {
        status,
        headers: {
            "Content-Type": "text/html; charset=UTF-8",
            "Cache-Control": "public, max-age=60"
        }
    });
}

export async function onRequestGet(context) {
    try {
        const requestURL = new URL(context.request.url);
        const origin = requestURL.origin;
        const productId = requestURL.searchParams.get("id") || "";

        if (!isValidUUID(productId)) {
            return new Response("Invalid product ID", { status: 400 });
        }

        const products = await getSupabaseData(
            "products",
            new URLSearchParams({
                select: "id,name,category_id,image_url,sale_price,mrp,stock,is_active",
                id: `eq.${productId}`,
                is_active: "eq.true"
            }).toString()
        );

        if (!Array.isArray(products) || products.length === 0) {
            return new Response("Product not found", { status: 404 });
        }

        const product = products[0];

        let categoryName = "Electronics";

        if (product.category_id) {
            const categories = await getSupabaseData(
                "categories",
                new URLSearchParams({
                    select: "name",
                    id: `eq.${product.category_id}`
                }).toString()
            );

            if (Array.isArray(categories) && categories.length) {
                categoryName = cleanText(categories[0].name) || categoryName;
            }
        }

        const productName = cleanText(product.name) || "BK Electronics Product";
        const description = `${productName} - ${categoryName}. Available at BK Electronics.`;
        const productURL =
            `${origin}/product-details.html?id=${encodeURIComponent(product.id)}`;

        const shareURL =
            `${origin}/facebook-share?id=${encodeURIComponent(product.id)}`;

        const posterURL =
            `${SUPABASE_URL}/storage/v1/object/public/${STORAGE_BUCKET}/facebook-advertisement-posters/${product.id}.png`;

        let imageURL = "";
        let isPoster = false;

        try {
            const posterResponse = await fetch(posterURL, {
                headers: { Accept: "image/png" }
            });

            if (
                posterResponse.ok &&
                (posterResponse.headers.get("content-type") || "")
                    .toLowerCase().includes("image/png")
            ) {
                const posterBuffer = await posterResponse.arrayBuffer();

                if (isValidLandscapePNG(posterBuffer)) {
                    imageURL = posterURL;
                    isPoster = true;
                }
            }
        } catch (error) {
            // Use original product image if poster is unavailable.
        }

        if (!imageURL && product.image_url) {
            try {
                const originalImage = new URL(product.image_url);

                if (originalImage.protocol === "https:") {
                    imageURL = originalImage.href;
                }
            } catch (error) {
                imageURL = "";
            }
        }

        if (!imageURL) {
            return new Response("Product image not available", {
                status: 404
            });
        }

        if (isPoster) {
            imageURL += `?v=${encodeURIComponent(product.id)}`;
        }

        const title = `${productName} | BK Electronics`;
        const safeTitle = escapeHTML(title);
        const safeDescription = escapeHTML(description);
        const safeProductURL = escapeHTML(productURL);
        const safeShareURL = escapeHTML(shareURL);
        const safeImageURL = escapeHTML(imageURL);
        const safePrice = escapeHTML(money(product.sale_price));

        const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">

<title>${safeTitle}</title>

<meta name="description" content="${safeDescription}">

<link rel="canonical" href="${safeShareURL}">

<meta property="og:type" content="product">
<meta property="og:site_name" content="BK Electronics">
<meta property="og:title" content="${safeTitle}">
<meta property="og:description" content="${safeDescription}">
<meta property="og:url" content="${safeShareURL}">
<meta property="og:image" content="${safeImageURL}">
<meta property="og:image:secure_url" content="${safeImageURL}">
<meta property="og:image:type" content="${isPoster ? "image/png" : "image/jpeg"}">
${isPoster ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : ""}

<meta property="product:price:amount" content="${safePrice}">
<meta property="product:price:currency" content="BDT">

<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${safeTitle}">
<meta name="twitter:description" content="${safeDescription}">
<meta name="twitter:image" content="${safeImageURL}">

<meta http-equiv="refresh" content="0;url=${safeProductURL}">
</head>
<body>
<p>Opening ${safeTitle}...</p>
<p><a href="${safeProductURL}">View Product</a></p>
<script>
window.location.replace(${JSON.stringify(productURL)});
</script>
</body>
</html>`;

        const userAgent = context.request.headers.get("user-agent") || "";

        const isCrawler =
            /facebookexternalhit|facebot|twitterbot|linkedinbot|whatsapp|telegrambot/i
                .test(userAgent);

        if (isCrawler) {
            return htmlResponse(html);
        }

        return Response.redirect(productURL, 302);

    } catch (error) {
        return new Response("Unable to load product share preview.", {
            status: 500,
            headers: {
                "Content-Type": "text/plain; charset=UTF-8"
            }
        });
    }
}

export async function onRequestHead(context) {
    return onRequestGet(context);
}
