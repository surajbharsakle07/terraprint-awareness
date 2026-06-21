/**
 * @file server.test.js
 * @description Native integration test suite for TerraPrint Express APIs.
 * Uses Node's built-in test runner (node:test) and assert library.
 */

const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const app = require('../server.js');

let server;
let port;
let baseUrl;

test.before(() => {
  return new Promise((resolve) => {
    // Listen on dynamic ephemeral port 0 to prevent conflicts
    server = app.listen(0, () => {
      port = server.address().port;
      baseUrl = `http://localhost:${port}`;
      console.log(`Test server initialized on port ${port}`);
      resolve();
    });
  });
});

test.after(() => {
  return new Promise((resolve) => {
    server.close(() => {
      console.log('Test server shut down cleanly.');
      resolve();
    });
  });
});

/**
 * Helper function to execute HTTP request inside tests
 * @param {string} method - HTTP method
 * @param {string} path - Request endpoint path
 * @param {Object} [body] - Post request body
 * @returns {Promise<{status: number, data: Object}>} Res body
 */
function makeTestRequest(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : '';
    const options = {
      hostname: 'localhost',
      port: port,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });

    req.on('error', (e) => reject(e));

    if (body) {
      req.write(payload);
    }
    req.end();
  });
}

test('API Endpoint Tests Group', async (t) => {
  
  await t.test('GET /api/leaderboard returns 200 and a leaderboard array structure', async () => {
    const response = await makeTestRequest('GET', '/api/leaderboard');
    
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.data.success, true);
    assert.ok(Array.isArray(response.data.leaderboard), 'Leaderboard field should represent a list array');
    assert.ok(typeof response.data.globalMitigated === 'number', 'Global mitigation should be a valid number');
  });

  await t.test('POST /api/save-profile stores profile details and returns 200 with session UUID', async () => {
    const payload = {
      breakdown: { diet: 130, commute: 280, utilities: 110 },
      totalScore: 520,
      ecoLevel: 'Eco Warrior',
      badges: ['solar-vanguard']
    };
    
    const response = await makeTestRequest('POST', '/api/save-profile', payload);
    
    assert.strictEqual(response.status, 200);
    assert.strictEqual(response.data.success, true);
    assert.ok(response.data.sessionId, 'Server should output a valid UUID sessionId');
    assert.strictEqual(response.data.profile.totalScore, 520);
    assert.strictEqual(response.data.profile.ecoLevel, 'Eco Warrior');
  });

  await t.test('POST /api/save-profile handles invalid payload input parameters by routing 400 Bad Request', async () => {
    const payload = {
      breakdown: { diet: 100 }
      // Missing required properties totalScore, ecoLevel, badges
    };

    const response = await makeTestRequest('POST', '/api/save-profile', payload);

    assert.strictEqual(response.status, 400);
    assert.strictEqual(response.data.error, 'Bad Request');
  });

  await t.test('POST /api/save-profile rejects malicious prototype-pollution payload with strict 400', async () => {
    const payload = {
      sessionId: 'attacker-session',
      breakdown: {
        diet: 100,
        commute: 50,
        utilities: 25,
        __proto__: { polluted: true }
      },
      totalScore: 520,
      ecoLevel: 'Eco Warrior',
      badges: ['solar-vanguard'],
      constructor: { prototype: { polluted: true } }
    };

    const response = await makeTestRequest('POST', '/api/save-profile', payload);

    assert.strictEqual(response.status, 400);
    assert.strictEqual(response.data.error, 'Bad Request');
  });


  await t.test('GET /api/load-profile/:sessionId returns 404 for an unregistered token', async () => {
    const dummyId = '00000000-0000-0000-0000-000000000000';
    const response = await makeTestRequest('GET', `/api/load-profile/${dummyId}`);

    assert.strictEqual(response.status, 404);
    assert.strictEqual(response.data.error, 'Not Found');
  });
});
