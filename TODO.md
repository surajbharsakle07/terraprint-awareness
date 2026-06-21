- [ ] Update server.js: add CSP middleware
- [ ] Update server.js: add prototype-pollution-safe sanitization for POST /api/save-profile
- [ ] Update server.js: refactor routes to use centralized error handling middleware (remove inline route error logging)
- [ ] Update public/script.js: remove innerHTML usage in updateNudges (prevent XSS)
- [ ] Update test/server.test.js: add explicit malicious/malformed payload test for POST /api/save-profile expecting strict 400
- [x] Run `npm run test` and verify it passes


- [ ] Run quick sanity check for lint/style issues (const/let, no dead code in touched sections)

