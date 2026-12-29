const crypto = require('crypto');

/**
 * ─── In-Memory LRU Cache for Profile Pictures ────────────────────────────────
 *
 * System Design:
 *   - Bounded LRU (Least Recently Used) eviction policy
 *   - TTL-based expiry per entry (stale entries are lazily evicted on access)
 *   - ETag generation from content hash for HTTP 304 responses
 *   - Explicit invalidation API for cache busting on upload/remove
 *
 * Memory bounds:
 *   Max 200 entries × 500 KB max image = ~100 MB worst case.
 *   In practice much less since most avatars are 20–80 KB.
 *
 * Why a Map?
 *   JS Map maintains insertion order, so we can implement LRU by
 *   deleting and re-inserting on every access (most-recent goes to end,
 *   least-recent stays at front for eviction).
 */

const MAX_ENTRIES = 200;
const TTL_MS = 10 * 60 * 1000; // 10 minutes

/** @type {Map<string, {buffer: Buffer, contentType: string, etag: string, expiresAt: number}>} */
const cache = new Map();

/**
 * Generate a strong ETag from image buffer content.
 * Uses MD5 — fast enough for cache validation, not used for security.
 */
function generateETag(buffer) {
    const hash = crypto.createHash('md5').update(buffer).digest('hex');
    return `"${hash}"`;
}

/**
 * Retrieve a cached profile picture entry.
 * Returns null on miss or if the entry has expired (lazy TTL eviction).
 * Promotes the entry to most-recently-used on hit.
 *
 * @param {string} userId
 * @returns {{ buffer: Buffer, contentType: string, etag: string } | null}
 */
function get(userId) {
    const entry = cache.get(userId);
    if (!entry) return null;

    // Lazy TTL eviction: if expired, delete and treat as miss
    if (Date.now() > entry.expiresAt) {
        cache.delete(userId);
        return null;
    }

    // LRU promotion: delete + re-insert moves entry to end (most recent)
    cache.delete(userId);
    cache.set(userId, entry);

    return {
        buffer: entry.buffer,
        contentType: entry.contentType,
        etag: entry.etag
    };
}

/**
 * Insert or update a profile picture in the cache.
 * Evicts the least-recently-used entry if the cache is full.
 *
 * @param {string} userId
 * @param {Buffer} buffer
 * @param {string} contentType
 * @returns {string} The generated ETag for HTTP response headers
 */
function set(userId, buffer, contentType) {
    // If this user already has an entry, delete it first (will be re-inserted at end)
    if (cache.has(userId)) {
        cache.delete(userId);
    }

    // LRU eviction: if at capacity, remove the oldest entry (first key in Map)
    if (cache.size >= MAX_ENTRIES) {
        const oldestKey = cache.keys().next().value;
        cache.delete(oldestKey);
    }

    const etag = generateETag(buffer);

    cache.set(userId, {
        buffer,
        contentType,
        etag,
        expiresAt: Date.now() + TTL_MS
    });

    return etag;
}

/**
 * Invalidate (evict) a user's cached profile picture.
 * Called when a user uploads a new picture or removes their picture.
 * Next request for this user will be a cache miss → fresh DB read.
 *
 * @param {string} userId
 */
function invalidate(userId) {
    cache.delete(userId);
}

/**
 * Get current cache stats (useful for debugging/monitoring).
 * @returns {{ size: number, maxSize: number }}
 */
function stats() {
    return { size: cache.size, maxSize: MAX_ENTRIES };
}

module.exports = { get, set, invalidate, stats };
