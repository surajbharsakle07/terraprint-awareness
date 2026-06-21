/**
 * @file server.js
 * @description Node.js & Express server for TerraPrint Carbon Footprint Awareness Platform.
 * Highly optimized with in-memory caching and batch disk flushes (every 60s or on shutdown)
 * to eliminate disk I/O bottlenecks.
 */

const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const RECORDS_FILE = path.join(__dirname, 'data', 'records.json');

const CSP_VALUE = "default-src 'self'; " +
  "script-src 'self' https://cdnjs.cloudflare.com https://www.gstatic.com https://www.googleapis.com https://accounts.google.com https://www.google.com https://www.google-analytics.com https://www.googletagmanager.com https://www.gstatic.com/charts/ 'unsafe-inline'; " +
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
  "font-src 'self' https://fonts.gstatic.com; " +
  "img-src 'self' data: https:; " +
  "connect-src 'self'; " +
  "frame-src 'none'; " +
  "object-src 'none'; " +
  "base-uri 'self'; " +
  "form-action 'self'; " +
  "frame-ancestors 'none';";

const FORBIDDEN_POLLUTION_KEYS = new Set(['__proto__', 'prototype', 'constructor']);


// In-Memory Cache and Status Flags
let recordsCache = [];
let isDirty = false;

// Middleware
app.use(express.json({
  strict: true,
  // If request body is invalid JSON, we want it to be handled uniformly
}));

app.use((req, res, next) => {
  res.setHeader('Content-Security-Policy', CSP_VALUE);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

app.use(express.static(path.join(__dirname, 'public')));


// Simple CORS configuration
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  next();
});

/**
 * Helper function to read records safely from JSON file database
 * @returns {Array<Object>} List of user profiles
 */
function readRecordsFromDisk() {
  try {
    if (!fs.existsSync(RECORDS_FILE)) {
      fs.mkdirSync(path.dirname(RECORDS_FILE), { recursive: true });
      fs.writeFileSync(RECORDS_FILE, '[]');
      return [];
    }
    const data = fs.readFileSync(RECORDS_FILE, 'utf8');
    return JSON.parse(data || '[]');
  } catch {
    return [];
  }
}


/**
 * Helper function to write records safely to JSON file database
 * @param {Array<Object>} records - List of user profiles to write
 * @returns {boolean} Success status
 */
function writeRecordsToDisk(records) {
  try {
    fs.mkdirSync(path.dirname(RECORDS_FILE), { recursive: true });
    fs.writeFileSync(RECORDS_FILE, JSON.stringify(records, null, 2), 'utf8');
    return true;
  } catch {
    return false;
  }
}


/**
 * Periodically or on shutdown, flushes the in-memory cache back to records.json
 */
function flushCacheToDisk() {
  if (!isDirty) return;
  if (writeRecordsToDisk(recordsCache)) {
    isDirty = false;
  }
}

/**
 * Recursively removes prototype pollution keys from an input object.
 * Creates a safe clone to avoid mutating request payload references.
 * @param {any} value
 * @returns {any}
 */
function stripPrototypePollution(value) {
  if (Array.isArray(value)) {
    return value.map(stripPrototypePollution);
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (FORBIDDEN_POLLUTION_KEYS.has(k)) continue;
      out[k] = stripPrototypePollution(v);
    }
    return out;
  }
  return value;
}


// Initialize In-Memory Cache on Server Startup
recordsCache = readRecordsFromDisk();

// Set up 60-second batch write interval
const flushInterval = setInterval(flushCacheToDisk, 60000);

/**
 * Helper function to calculate community-wide CO2 mitigation
 * Formula: Sum of (450 - totalScore) for all entries with totalScore < 450
 * @param {Array<Object>} records - List of user profiles
 * @returns {number} Sum of mitigated CO2 in kg
 */
function calculateGlobalMitigation(records) {
  return records.reduce((sum, record) => {
    const score = Number(record.totalScore) || 0;
    const mitigated = 450 - score;
    return sum + (mitigated > 0 ? mitigated : 0);
  }, 0);
}

/**
 * @api {post} /api/save-profile Save or Update User Profile
 * @apiDescription Saves a snapshot of user profile data in memory.
 */
app.post('/api/save-profile', (req, res, next) => {
  try {
    const safeBody = stripPrototypePollution(req.body);

    // If forbidden keys were present, treat as a bad request to harden further.
    const raw = req.body;
    const hasForbidden = (obj) => {
      if (Array.isArray(obj)) return obj.some(hasForbidden);
      if (!obj || typeof obj !== 'object') return false;
      for (const key of Object.keys(obj)) {
        if (FORBIDDEN_POLLUTION_KEYS.has(key)) return true;
      }
      return Object.values(obj).some(hasForbidden);
    };

    if (hasForbidden(raw)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid data payload.'
      });
    }

    const { sessionId, breakdown, totalScore, ecoLevel, badges } = safeBody;


    if (!breakdown || typeof totalScore !== 'number' || !ecoLevel || !Array.isArray(badges)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid data payload. Missing breakdown, totalScore, ecoLevel, or badges.'
      });
    }

    const activeSessionId = typeof sessionId === 'string' && sessionId ? sessionId : crypto.randomUUID();
    const timestamp = new Date().toISOString();

    const newRecord = {
      sessionId: activeSessionId,
      breakdown: {
        diet: Number(breakdown.diet) || 0,
        commute: Number(breakdown.commute) || 0,
        utilities: Number(breakdown.utilities) || 0
      },
      totalScore: Number(totalScore),
      ecoLevel: String(ecoLevel),
      badges: badges.map(b => String(b)),
      timestamp
    };

    const existingIndex = recordsCache.findIndex(r => r.sessionId === activeSessionId);
    if (existingIndex !== -1) recordsCache[existingIndex] = newRecord;
    else recordsCache.push(newRecord);

    isDirty = true;

    const globalMitigated = calculateGlobalMitigation(recordsCache);

    return res.status(200).json({
      success: true,
      sessionId: activeSessionId,
      profile: newRecord,
      globalMitigated
    });
  } catch (err) {
    return next(err);
  }
});


/**
 * @api {get} /api/load-profile/:sessionId Load Specific User Profile
 * @apiDescription Retrieves user profile by session ID from memory cache.
 */
app.get('/api/load-profile/:sessionId', (req, res, next) => {
  try {
    const sessionId = req.params.sessionId;
    if (!sessionId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Session ID is required.'
      });
    }

    const profile = recordsCache.find(r => r.sessionId === sessionId);

    if (!profile) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Profile not found.'
      });
    }

    const globalMitigated = calculateGlobalMitigation(recordsCache);

    return res.status(200).json({
      success: true,
      profile,
      globalMitigated
    });
  } catch (err) {
    return next(err);
  }
});


/**
 * @api {get} /api/leaderboard Fetch Anonymized Top 10 Leaderboard
 * @apiDescription Fetches the top 10 profiles from cache.
 */
app.get('/api/leaderboard', (req, res, next) => {
  try {
    const sorted = [...recordsCache].sort((a, b) => a.totalScore - b.totalScore);

    const leaderboard = sorted.slice(0, 10).map((record, index) => {
      const hash = crypto.createHash('md5').update(record.sessionId).digest('hex').substring(0, 4);
      return {
        rank: index + 1,
        username: `EcoHero#${hash.toUpperCase()}`,
        totalScore: record.totalScore,
        ecoLevel: record.ecoLevel,
        badgesCount: record.badges.length,
        timestamp: record.timestamp
      };
    });

    const globalMitigated = calculateGlobalMitigation(recordsCache);

    return res.status(200).json({
      success: true,
      leaderboard,
      globalMitigated
    });
  } catch (err) {
    return next(err);
  }
});


// Fallback for SPA Routing: Serve index.html for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Centralized error handler (must come last)
app.use((err, req, res, next) => {
  const status = Number.isInteger(err.status) ? err.status : 500;
  const isBadRequest = status === 400;

  if (isBadRequest) {
    return res.status(400).json({
      error: 'Bad Request',
      message: 'Invalid data payload.'
    });
  }

  return res.status(500).json({
    error: 'Internal Server Error',
    message: isBadRequest ? 'Invalid data payload.' : 'Unexpected server error.'
  });
});

// Graceful Shutdown Handler
function handleGracefulShutdown(signal) {
  clearInterval(flushInterval);
  flushCacheToDisk();
  process.exit(0);
}

process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));
process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`TerraPrint Backend running on port ${PORT}`);
  });
}

module.exports = app;

