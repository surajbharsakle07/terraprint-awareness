/**
 * @file server.js
 * @description Node.js & Express server for TerraPrint Carbon Footprint Awareness Platform.
 * Features state preservation, global mitigation tracking, and leaderboard aggregation.
 */

const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;
const RECORDS_FILE = path.join(__dirname, 'data', 'records.json');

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
function readRecords() {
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
function writeRecords(records) {
  try {
    // Ensure directory exists
    fs.mkdirSync(path.dirname(RECORDS_FILE), { recursive: true });
    fs.writeFileSync(RECORDS_FILE, JSON.stringify(records, null, 2), 'utf8');
    return true;
  } catch (error) {
    console.error('Error writing records file:', error);
    return false;
  }
}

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
 * @apiDescription Saves a snapshot of user profile data and calculates global community mitigation.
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

    const records = readRecords();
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

    // Find and update existing profile, or create new
    const existingIndex = records.findIndex(r => r.sessionId === activeSessionId);
    if (existingIndex !== -1) {
      records[existingIndex] = newRecord;
    } else {
      records.push(newRecord);
    }

    if (!writeRecords(records)) {
      return res.status(500).json({
        error: 'Internal Server Error',
        message: 'Could not save profile to storage.'
      });
    }

    const globalMitigated = calculateGlobalMitigation(records);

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
 * @apiDescription Retrieves user profile by session ID.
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

    const records = readRecords();
    const profile = records.find(r => r.sessionId === sessionId);

    if (!profile) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Profile not found.'
      });
    }

    const globalMitigated = calculateGlobalMitigation(records);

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
 * @apiDescription Fetches the top 10 profiles with the lowest scores and community-wide mitigation tracker.
 */
app.get('/api/leaderboard', (req, res) => {
  try {
    const records = readRecords();

    // Sort by lowest totalScore
    const sorted = [...records].sort((a, b) => a.totalScore - b.totalScore);

    // Take top 10 and anonymize
    const leaderboard = sorted.slice(0, 10).map((record, index) => {
      // Create a friendly anonymous identifier like EcoExplorer#123 or Guardian#abc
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

    const globalMitigated = calculateGlobalMitigation(records);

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

// Start server
app.listen(PORT, () => {
  console.log(`TerraPrint Backend running on port ${PORT}`);
});
