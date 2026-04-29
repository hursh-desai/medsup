# Heads Up Game - Accelerometer PWA

A React-based Progressive Web App (PWA) that demonstrates accelerometer-driven user experience using the DeviceOrientationEvent API. This is a mobile-first game where users tilt their phone to make decisions, similar to the popular "Heads Up" party game with a timed challenge mode.

## 🎯 Core Features

### Accelerometer Integration
- **Cross-browser compatibility**: Works on both iOS Safari and Android Chrome
- **iOS permission handling**: Properly requests DeviceMotionEvent permissions on iOS
- **Graceful fallbacks**: Handles unsupported devices and denied permissions
- **Smart debouncing**: Prevents multiple triggers during single tilt gestures

### Game Mechanics
- **Landscape play**: Hold phone sideways (landscape) to play
- **Forehead calibration**: Place phone on forehead for ~1 second to start countdown
- **3-second countdown**: Visual countdown before gameplay begins
- **Tilt gestures**: **Chin down** = ✅ Correct / got it, **Chin up** = ❌ Pass (simple absolute-γ rule)
- **Neutral card styling**: During play the card stays a single neutral look (black panel with a subtle border; no green/red full-card flashes). ✅ / ❌ indicate how you scored the last gesture.
- **Larger collaborative card**: The play card uses most of the viewport (`clamp` + ~93vmin width, up to ~760px) so the disease name is easier to read in landscape. The disease name stays on **one line** (scroll horizontally if it is very long).
- **Shuffled decks**: Cards are shuffled when you choose a deck and a mode, and again each time you tap **Play Again** on the score screen (same as re-entering the mode after a refresh)

### Two modes (after you pick a deck)

**Collaborative Med’s Up** (`src/HeadsUpGame.tsx`)

- **Timed challenge**: **60-second** rounds (or until the deck is finished). Remaining time appears below the card in large monospace text.
- **Mode screen**: The Collaborative option on the deck’s mode picker includes **tilt down for yes, up for no** alongside the usual description.
- **Card front**: Disease name (say it; your group scores with tilts).
- **Neutral reset**: After a pass/correct, return the phone to the forehead pose (|γ| ≥ ~86°) before the next card appears.
- **End of round**: Game over shows score. Optional **Review flashcard backs** lists every card you touched this round with high-yield **signs/symptoms, etiology, diagnostics, and treatment** (plus a note if the round ended before you scored the current card). On the flashcard back, clue text is color-coded: **red** symptoms, **blue** etiology, **purple** diagnostics, **green** treatment (`src/components/FlashcardBack.tsx`).

**Individual** (`src/IndividualGame.tsx` + `src/components/IndividualGameTextMode.tsx`)

- **Timed challenge**: **3-minute** rounds (or until the deck is finished).
- **No accelerometer**: Works on desktop and mobile; no motion permission or device tilt.
- **Card content**: Shows the **back** of the flashcard (clues: signs/symptoms, etiology, diagnostics, treatment) with the same color coding as round review.
- **Answer flow**: Type your guess in the search-style field under the clues and tap **Check answer**. The app uses **case-insensitive regex** with **flexible spacing** against the official disease name (`src/utils/answerMatch.ts`). Wrong guesses show a hint; you can **Skip** to reveal the answer and count as a pass.
- **After the answer is shown**: The official disease name is shown on **one line** (horizontal scroll if needed). Tap **Next card** to continue (the round no longer auto-advances on a timer after each card).
- **End of round**: Same score + optional review of flashcard backs as in collaborative mode.

### Home Screen & Decks
- **Flow**: Choose a deck → choose **Collaborative** or **Individual** → play.
- **Decks list**: Home screen lists decks from `decks.json`.
- **Deck source**: `decks.json` at the repo root (bundled via `resolveJsonModule`). Decks are generated from `Meds_Up_Filled.xlsx` (one sheet per specialty). Each deck has `deck_name`, `num_cards`, and `cards` with structured fields:
  - `text` — disease name (front / answer)
  - `symptoms`, `etiology`, `diagnostics`, `treatment` — high-yield back content
- **Regenerating decks**: After editing the spreadsheet, run `npm run build:decks` (see `scripts/build-decks.mjs`) and commit the updated `decks.json`.
- **Back navigation**: Back returns from the game or mode screen to the previous step.

## 🛠 Technical Implementation

### Key Components

```typescript
// Orientation helpers and thresholds are now inlined in `src/HeadsUpGame.tsx`.
// Use γ (gamma) around ±90° for nods when sideways (gamma-only logic), with
// wrap-safe math and a neutral band + hysteresis to avoid flicker.

// Refs
const foreheadSinceRef = useRef<number|null>(null);
const filtTiltRef = useRef(0);
const dirRef = useRef<'neutral'|'forward'|'backward'>('neutral');

// Forehead detection with stability check (|beta| small; |gamma| ~ 90°)
// Constants are inlined within `HeadsUpGame.tsx`.

if (introStep === 'forehead') {
  const onForeheadPose =
    Math.abs(beta) <= FOREHEAD_BETA_ABS &&
    Math.abs(gamma) >= FOREHEAD_GAMMA_MIN &&
    Math.abs(gamma) <= FOREHEAD_GAMMA_MAX;
  if (onForeheadPose) {
    if (foreheadSinceRef.current == null) foreheadSinceRef.current = now;
    if (now - foreheadSinceRef.current >= FOREHEAD_STABILITY_MS) {
      setIntroStep('countdown'); setCountdownValue(3);
      foreheadSinceRef.current = null;
    }
  } else {
    foreheadSinceRef.current = null;
  }
}

// During gameplay: simple absolute-γ trigger with hysteresis
// Trigger when |γ| < 78°; re-arm when |γ| ≥ 86° (near ±90°)
const sideways = Math.abs(gamma) >= 60 && Math.abs(gamma) <= 120;
if (!sideways) return;
if (now - lastTriggerRef.current < DEBOUNCE_MS) return;
const inAction = Math.abs(gamma) < 78;
if (inAction) {
  const isPositive = gamma >= 0;
  if (isPositive) recordCorrect(); else recordPass();
  pendingAdvanceRef.current = true; // wait for |γ| ≥ 86° to advance
  lastTriggerRef.current = now;
}
```

### iOS Permission Flow
```typescript
// Must be called inside a user gesture (e.g., button click)
async function enableMotion() {
  if (typeof (DeviceMotionEvent as any)?.requestPermission === 'function') {
    const state = await (DeviceMotionEvent as any).requestPermission();
    if (state !== 'granted') throw new Error('Motion denied');
  } else if (typeof (DeviceOrientationEvent as any)?.requestPermission === 'function') {
    const state = await (DeviceOrientationEvent as any).requestPermission();
    if (state !== 'granted') throw new Error('Motion denied');
  }
  // Attach listeners after grant
  window.addEventListener('deviceorientation', handleMotion, { passive: true });
}
```

### Debouncing & Neutral Strategy
- **700ms debounce window** prevents accidental double triggers
- **Action band (γ)**: trigger when |γ| < 78° (toward the center/face)
- **Re-arm band (γ)**: require |γ| ≥ 86° (back near ±90° forehead pose)
- **Neutral hold**: ~220ms at |γ| ≥ 86° before advancing to next card
- **Timestamp tracking** using refs for performance

## 🚀 Getting Started

### Prerequisites
- Node.js (v14 or higher)
- Mobile device with accelerometer support
- Modern browser (Safari, Chrome, Firefox)

### Installation
```bash
npm install
npm run dev
```

### Regenerate `decks.json` from the spreadsheet
```bash
npm run build:decks
```

### Mobile Testing
1. Open on mobile device using **https://** (e.g. the ngrok URL). Opening **`http://` + your computer’s LAN IP** is *not* a [secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts), so motion APIs will not work and the app will tell you to use HTTPS instead of showing the iOS permission prompt.
2. **Rotate device to landscape mode** — the game is intended for landscape play
3. Select a deck, then **Collaborative** or **Individual**
4. Tap "Click to begin" and grant motion/orientation permission when prompted (iOS)
5. **Place phone on forehead** and hold steady for ~1 second
6. **Wait for 3-second countdown** to complete
7. Play until the timer ends or the deck completes; optionally open **Review flashcard backs** after the round
8. Install as PWA for full-screen experience

## 📱 PWA Configuration

- **Standalone display mode**
- **Landscape orientation lock**
- **Touch icon support**
- **Theme color integration**
- **Service worker**: Enabled in production builds only. Disabled during `vite` dev to avoid stale caches and white screens. Dev auto-unregisters any existing SW.

## 🔧 Browser Compatibility

### ✅ Supported
- **iOS Safari** (with permission request)
- **Android Chrome**
- **Desktop Chrome** (for testing)

### ❌ Not Supported
- **iOS Chrome** (redirects to Safari)
- **Older mobile browsers**
- **Desktop Safari** (limited accelerometer access)

## 🎮 Game Rules

1. **Hold phone in landscape** mode
2. Choose a **deck**, then a **mode** (Collaborative or Individual)
3. **Collaborative**: **Tap "Click to begin"** and grant motion permissions · **Individual**: **Start** (no sensors)
4. **Collaborative only**: **Place phone on forehead** and hold steady (~1 second)
5. **Wait for countdown** (3-2-1)
6. **Timer starts** — 60s (collaborative) or 3 minutes (individual), unless the deck finishes first
7. **Collaborative**: **Chin down** = ✅ got it / correct · **Chin up** = ❌ pass · **Individual**: type the answer (**Check answer** / **Skip**), then **Next card** after the answer appears
8. **Collaborative**: return to forehead neutral after each tilt before the next card
9. **Game over** shows score; use **Review flashcard backs** to study the round

## 🏗 Architecture

### State Management
- `currentIndex`: Tracks current card position
- `status`: Game state (playing/correct/pass)
- `introStep`: Game flow state (click/forehead/countdown/playing/done)
- `permissionStatus`: iOS permission state
- `isSupported`: Device capability detection
- `countdownValue`: 3-second countdown timer
- `gameStartTime`: Timestamp when 60-second timer starts
- Forehead stability tracked via refs; no beta baseline required (gamma-only)
- `correctCount/passCount/totalCardsPlayed`: Score tracking

### Event Handling
- **DeviceOrientationEvent**: Core accelerometer data
- **Permission API**: iOS-specific permission requests
- **Debounce logic**: Prevents gesture spam
- **Fallback UI**: Graceful degradation

## 🧪 Testing Strategy

### Development Mode
- Debug information shown in development
- Permission status indicators
- Console logging for troubleshooting

### Diagnostics Overlay
Removed for production to provide a clean gameplay UI.

### Timer Placement
- During the `playing` phase, the countdown timer is shown directly under the card in large white text for better visibility.
- The card uses a responsive wrapper with reserved space so that, even with orientation lock enabled (portrait), the rotated card does not overlap the timer. The timer will remain immediately below the card across orientations and screen sizes.

### Visual orientation (iPhone vs. iPad)
- The card and timer apply a 90° rotation when the **viewport is taller than wide** (`window.innerHeight > window.innerWidth`), not when `screen.orientation.angle` reports portrait.
- This is intentional: on iPad, the OS treats landscape as the "natural" orientation and `screen.orientation.angle` reports `0` even when the device is held in landscape, which previously caused the card to render rotated 90° on iPad while the gesture sensors (which read raw `gamma`/`beta`) kept working correctly.
- The component listens to `resize` and `orientationchange` to update this on the fly.

### Scrolling Behavior
- The deck list screen is scrollable.
- During active play, the game screen sets `document.body` overflow to **hidden** to avoid accidental swipes and keep focus on the card.
- **Round Review** restores normal page scrolling so you can scroll through every card in the list. In review, each flashcard back expands with the page (no nested max-height scroll); individual play still uses a compact scrollable clues panel when space is tight.

### Production Mode
- Clean UI without debug information
- Optimized bundle size
- PWA installation prompts

## 📓 Testing over ngrok (mobile sensors)

- Serve with Vite on port 5173 and expose via ngrok:
  - `npm run dev`
  - `ngrok http 5173`
- Make sure you open the `https://` ngrok URL on your phone.
- On first load, tap the in-app "Enable Motion" button to trigger the iOS system prompt.
- If you previously denied permission on iOS, clear the website data for your ngrok subdomain (Settings → Safari → Advanced → Website Data) and try again.
- Dev server sends `Permissions-Policy: accelerometer=(self), gyroscope=(self)` to allow sensors.

## 🎨 UI/UX Considerations

### Visual theme
- **Black-first game UI**: Collaborative and individual play use black backgrounds and bordered black panels; round review uses black with zinc-bordered list rows.
- **Collaborative play**: The round timer appears above the game card in smaller type; the prompt text wraps within the card bounds (with scroll if very long on small screens).

### Mobile-First Design
- **Large touch targets** for accessibility
- **High contrast colors** for visibility (including color-coded flashcard sections on dark backgrounds)
- **Responsive typography** scales with screen size
- **Smooth animations** enhance user feedback

### Performance Optimization
- **Efficient event listeners** with proper cleanup
- **Minimal re-renders** using React best practices
- **Debounced input** prevents performance issues
- **Lazy loading** ready for expansion

## 🔒 Security & Privacy

- **Permission-based access** to motion sensors
- **No data collection** from accelerometer
- **Local-only game state**
- **No external dependencies** for core functionality

## 🚀 Future Enhancements

- **Custom card decks** with local storage
- **Score tracking** and leaderboards
- **Multiplayer support** via WebRTC
- **Voice feedback** integration
- **Haptic feedback** for better UX

## 📝 API Reference

### DeviceOrientationEvent Properties
- `alpha`: Compass direction (0° to 360°)
- `beta`: Front-to-back tilt (-180° to 180°)
- `gamma`: Left-to-right tilt (-90° to 90°)

### Thresholds
- Threshold values (neutral band, hysteresis, timing) are inlined inside `src/HeadsUpGame.tsx` for simplicity.

---

This implementation demonstrates the gold standard for accelerometer-driven PWAs with timed challenge gameplay, featuring robust cross-browser support, proper permission handling, forehead calibration, and smooth user experience that works reliably across iOS and Android devices.