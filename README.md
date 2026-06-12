# TerraPrint: Next-Generation Carbon Footprint Awareness System

```text
               ,-''''-.
             ,'   __   `.
            /   /    \   \
           |   |  👣  |   |
           |    \ __ /    |
            \            /
             `.        ,'
               `-....-'
          T E R R A P R I N T
```

## 1. Project Deployment URL
Live Platform Access: **[https://terraprint-awareness.vercel.app](https://terraprint-awareness.vercel.app)** *(Placeholder)*

---

## 2. Core Problem Definition
TerraPrint was designed to address the **Hack2Skill PromptWars Challenge 3** prompt parameters. Standard carbon calculators are dry, numeric, and static, failing to trigger emotional responses or motivate lifestyle changes. 

TerraPrint reframes individual carbon metrics into understandable, behavior-shifting visual insights. By linking sliders to real-time full-screen environmental transformations and instant micro-comparisons, the platform translates abstract numbers into clear, visceral consequences, encouraging users to make better climate decisions.

---

## 3. Architectural Philosophy: Awareness Over Static Tracking
Unlike legacy trackers that plot numbers on static graphs, TerraPrint operates on the paradigm of **Ecological Empathy**:

*   **Dynamic Climate Canvas**: A transparent Three.js layer is superimposed over full-screen climate state videos. When a user drags a carbon calculator slider, the background dynamically morphs:
    *   **Healthy State (Score 0-400)**: Tranquil green sunlit forests, with 600 mint-green particles drifting gently.
    *   **Warning State (Score 400-800)**: Overcast, rain-swept woodlands, with amber-colored particles drifting at higher velocities.
    *   **Critical State (Score 800+)**: Desolated, gloomy post-destruction forest, with crimson-red particles moving erratically as the central wireframe Earth mesh pulses turbulently.
*   **The Simplex Noise Metaphor**: The central icosahedron represents the Earth. Using a 3D Simplex Noise generator, vertex coordinates are displaced in real-time. In higher carbon states, the displacement amplitude and noise frequencies increase, symbolizing ecological chaos.
*   **Collective Action**: The **Global Mitigation Ticker** links user footprints to community-wide metrics. By tracking how much carbon users collectively save compared to the national average (450 kg/mo), the app turns carbon reduction into a cooperative global mission.

---

## 4. Endpoints Specifications

All API endpoints are validated for CORS safety, support JSON payload parsing, and implement robust error-handling states.

| Method | Endpoint | Payload Constraints | Success Output (200 OK) | Error States |
| :--- | :--- | :--- | :--- | :--- |
| **POST** | `/api/save-profile` | `{ sessionId?, breakdown: { diet, commute, utilities }, totalScore, ecoLevel, badges }` | Returns `{ success: true, sessionId, profile: Object, globalMitigated: Number }` | **400**: Missing/malformed fields.<br>**500**: Database write error. |
| **GET** | `/api/load-profile/:sessionId` | None (Request params) | Returns `{ success: true, profile: Object, globalMitigated: Number }` | **404**: Session ID not found.<br>**500**: Storage lookup error. |
| **GET** | `/api/leaderboard` | None | Returns `{ success: true, leaderboard: Array, globalMitigated: Number }` | **500**: Server/aggregation error. |

---

## 5. System Feature Matrix

The platform is structured into **six viewport-height snapping segments**:

```mermaid
graph TD
    A[1. HERO: Entrance Stagger & Logo] --> B[2. CALCULATOR: Sliders & 300ms Debounce]
    B --> C[3. SIMULATOR: Selection Nudge Engine]
    C --> D[4. LIVE DASHBOARD: Google Charts & Ticker]
    D --> E[5. GAMIFICATION: Tiers & 4 Badges]
    E --> F[6. PROFILE HUB: UUID Sync & Leaderboard]
```

1.  **HERO**: A high-impact opening fold. Displays the inline footprint SVG nested in Earth latitudinal lines. The brand title "TERRAPRINT" enters using a staggered, letter-by-letter keyframe animation.
2.  **CARBON CALCULATOR**: Interactive sliders for Diet, Commute, and Utilities. Features a **300ms debounce controller** to throttle 3D renders and chart updates while slider labels update instantly.
3.  **DECISION SIMULATOR**: The real-time behavioral nudge engine. Selecting different options instantly shows comparison cards highlighting how much carbon is saved compared to less sustainable choices.
4.  **LIVE DASHBOARD**: Draws custom-themed Google Charts (a Donut breakdown and a Bar chart comparison against the national 450 kg/mo average). Renders the active Global Mitigation Ticker and computes a dynamic letter grade (A+ to F).
5.  **GAMIFICATION**: Visualizes progression tiers (from *Dormant Seedling* to *Forest Guardian*) with an animated percentage progress track and 4 unlockable badges.
6.  **PROFILE HUB**: Manages data persistence. Saves current metrics using a unique session UUID stored in `sessionStorage` and displays the community top 10 leaderboard.

---

## 6. Development Stack Layout

### Frontend Core
*   **Semantic HTML5**: Native elements (`<main>`, `<section>`, `<header>`, `<table>`) with semantic landmarks.
*   **Modular CSS3**: Layouts designed using Flexbox and Grid, CSS scroll snapping, custom theme properties, glassmorphism filters, and animations.
*   **Vanilla ES6 JavaScript**: Native event handling and data binding without heavy client framework overhead.

### Visualization & Graphics
*   **Three.js (r128)**: Hosts the transparent WebGL context, particle geometry animations, and material shading.
*   **Google Charts API**: Renders SVG-based data visualizations dynamically.

### Backend Infrastructure
*   **Node.js & Express**: Simple, lightweight web server.
*   **File Database**: Parses and persists records locally to `data/records.json`.

---

## 7. Prompt Architecture Matrix

| Phase | Prompt Technique | Input Context / Constraints | Outputs Generated |
| :--- | :--- | :--- | :--- |
| **Build** | *Explicit System Persona* | Single-page framework, Three.js requirement | Core file structure, style system, ThreeJS canvas logic. |
| **QA** | *Assertion & Boundary Auditing* | Edge cases, API load errors, malformed payloads | Custom Express validator middleware, 404 handler, XSS string escaping. |
| **Git** | *Structural Tracking & Lock* | Ignore local writes to database, commit template | `.gitignore` rules combined with `git update-index --skip-worktree`. |
| **Readme** | *Structured Dossier Layout* | 10-point dossier instructions | Markdown-optimized `README.md` file. |
| **Deployment** | *SPA Routing Fallbacks* | Static routing catches | `app.get('*')` catch-all route mapping. |

---

## 8. Local Ecosystem Setup Guide

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) (version 18 or higher) and npm installed.

### Installation & Run
1.  Clone the repository and navigate to the project root:
    ```bash
    cd terraprint-awareness
    ```
2.  Install the required dependencies:
    ```bash
    npm install
    ```
3.  Start the Express server:
    ```bash
    npm start
    ```
4.  Open your browser and navigate to the local server address:
    ```text
    http://localhost:3000
    ```

---

## 9. System Access & Security Implementations

*   **WCAG AA Compliance**:
    *   **Contrast**: Text elements use high-contrast combinations (e.g. `#cbd5e1` text on dark `#030712` background) exceeding the **4.5:1** contrast ratio.
    *   **Focus Ring**: Custom outline styling (`*:focus-visible`) provides high contrast indicators for keyboard navigators.
    *   **Keyboard Navigation**: Interactive sliders and inputs use proper label associations, semantic tags, and ARIA attributes (`aria-labelledby`).
    *   **Motion Control**: The system checks the `prefers-reduced-motion` media query to disable scroll snapping, video overlays, and Three.js physics animations for users sensitive to motion.
*   **Security & XSS Protection**:
    *   Input fields and imported user session tokens are sanitized using an escaping function to neutralize script injections:
    ```javascript
    function sanitize(rawString) {
      return rawString.replace(/[&<>"'/]/g, m => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;',
        '"': '&quot;', "'": '&#x27;', '/': '&#x2F;'
      })[m]);
    }
    ```
