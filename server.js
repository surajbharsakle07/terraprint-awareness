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

// In-Memory Cache and Status Flags
let recordsCache = [];
let isDirty = false;

// Middleware
app.use(express.json());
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
      // Ensure directory exists
      fs.mkdirSync(path.dirname(RECORDS_FILE), { recursive: true });
      fs.writeFileSync(RECORDS_FILE, '[]');
      return [];
    }
    const data = fs.readFileSync(RECORDS_FILE, 'utf8');
    return JSON.parse(data || '[]');
  } catch (error) {
    console.error('Error reading records file:', error);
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
  } catch (error) {
    console.error('Error writing records file to disk:', error);
    return false;
  }
}

/**
 * Periodically or on shutdown, flushes the in-memory cache back to records.json
 */
function flushCacheToDisk() {
  if (isDirty) {
    console.log('Flushing in-memory records cache to disk...');
    if (writeRecordsToDisk(recordsCache)) {
      isDirty = false;
      console.log('Cache successfully flushed.');
    }
  }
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
app.post('/api/save-profile', (req, res) => {
  try {
    const { sessionId, breakdown, totalScore, ecoLevel, badges } = req.body;

    // Validation
    if (!breakdown || typeof totalScore !== 'number' || !ecoLevel || !Array.isArray(badges)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid data payload. Missing breakdown, totalScore, ecoLevel, or badges.'
      });
    }

    const activeSessionId = sessionId || crypto.randomUUID();
    const timestamp = new Date().toISOString();
    const newRecord = {
      sessionId: activeSessionId,
      breakdown: {
        diet: Number(breakdown.diet) || 0,
        commute: Number(breakdown.commute) || 0,
        utilities: Number(breakdown.utilities) || 0
      },
      totalScore: Number(totalScore),
      ecoLevel,
      badges,
      timestamp
    };

    // Find and update existing profile in cache, or create new
    const existingIndex = recordsCache.findIndex(r => r.sessionId === activeSessionId);
    if (existingIndex !== -1) {
      recordsCache[existingIndex] = newRecord;
    } else {
      recordsCache.push(newRecord);
    }

    // Mark cache as dirty for interval batch write
    isDirty = true;

    const globalMitigated = calculateGlobalMitigation(recordsCache);

    return res.status(200).json({
      success: true,
      sessionId: activeSessionId,
      profile: newRecord,
      globalMitigated
    });
  } catch (error) {
    console.error('Error in save-profile route:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
});

/**
 * @api {get} /api/load-profile/:sessionId Load Specific User Profile
 * @apiDescription Retrieves user profile by session ID from memory cache.
 */
app.get('/api/load-profile/:sessionId', (req, res) => {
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
  } catch (error) {
    console.error('Error in load-profile route:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
});

/**
 * @api {get} /api/leaderboard Fetch Anonymized Top 10 Leaderboard
 * @apiDescription Fetches the top 10 profiles from cache.
 */
app.get('/api/leaderboard', (req, res) => {
  try {
    // Sort by lowest totalScore
    const sorted = [...recordsCache].sort((a, b) => a.totalScore - b.totalScore);

    // Take top 10 and anonymize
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
  } catch (error) {
    console.error('Error in leaderboard route:', error);
    return res.status(500).json({
      error: 'Internal Server Error',
      message: error.message
    });
  }
});

// Fallback for SPA Routing: Serve index.html for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Graceful Shutdown Handler
function handleGracefulShutdown(signal) {
  console.log(`Received signal ${signal}. Starting graceful shutdown...`);
  clearInterval(flushInterval);
  flushCacheToDisk();
  process.exit(0);
}

process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));
process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));

// Start server listening if run directly
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`TerraPrint Backend running on port ${PORT}`);
  });
}

// Export app instance for native automated testing suite
module.exports = app;
