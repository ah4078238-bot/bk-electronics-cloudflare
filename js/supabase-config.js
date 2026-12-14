// ==========================================
// BK ELECTRONICS - SUPABASE CONFIGURATION
// ==========================================

const SUPABASE_URL =
    "https://acuzlrzcotpigiixezbe.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_MBP091UKA7nTFeqCe6BavQ_VXpJLahY";

// Create shared Supabase client
window.bkSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

console.log("BK Electronics Supabase Connected!");