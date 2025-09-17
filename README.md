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
- **Timed challenge**: 60-second rounds with automatic game over
- **Forehead calibration**: Place phone on forehead for 2 seconds to start countdown
- **3-second countdown**: Visual countdown before gameplay begins
- **Tilt gestures**: Tilt down = ✅ Correct, Tilt up = ❌ Pass (relative to baseline 0°)
- **Neutral reset required**: After a pass/correct, you must return to center before the next card appears. This prevents multiple cards from advancing if the phone remains tilted.
- **Visual feedback**: Card color changes instantly (blue → green/red) with scale animation
- **Smooth transitions**: Advance occurs after a brief neutral hold instead of a fixed timeout
- **Game over screen**: Shows final score with option to play again
- **Shuffled decks**: Cards are randomized each game for variety

### Home Screen & Decks
- **Decks list**: The app now opens to a home screen that lists available decks from `decks.json`.
- **Deck source**: Decks are defined in the repository root `decks.json` (bundled via `resolveJsonModule`). Each deck has a `deck_name` and `cards: { text: string }[]`.
- **Start game**: Tap a deck to launch the game with that deck’s cards.
- **Back navigation**: A Back button returns to the deck list from the game.

## 🛠 Technical Implementation

### Key Components

```typescript
// Orientation-aware pitch mapping with fixed baseline (0°)
function getOrientationAngle() { /* 0/90/180/270 */ }
function computePitch(beta: number, gamma: number, angle: number) { /* map beta/gamma by angle */ }

// Forehead detection with stability check
const isForeheadPosition = Math.abs(relativePitch) > FOREHEAD_THRESHOLD;
if (isForeheadPosition && foreheadStableStart === null) {
  setForeheadStableStart(Date.now());
} else if (isForeheadPosition && Date.now() - foreheadStableStart >= FOREHEAD_STABILITY_MS) {
  // Start countdown
  setIntroStep("countdown");
  setCountdownValue(3);
}

// In handler during gameplay
const angle = getOrientationAngle();
const pitch = computePitch(event.beta ?? 0, event.gamma ?? 0, angle);
const relativePitch = pitch - 0; // baseline is 0°
if (relativePitch > TILT_THRESHOLD) setStatus("correct"); // down = correct
else if (relativePitch < -TILT_THRESHOLD) setStatus("pass"); // up = pass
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
- **1.5 second debounce window** prevents accidental double triggers
- **Neutral zone**: ±10° around baseline; device must be within this range briefly to confirm reset
- **Neutral hold**: ~250ms in neutral required before advancing to the next card
- **Timestamp tracking** using `useRef` for performance
- **Immediate feedback** with controlled state transitions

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

### Mobile Testing
1. Open on mobile device
2. **Rotate device to landscape mode** - the game only displays in landscape orientation
3. Select a deck from the home screen
4. Tap "Click to begin" and grant motion permissions when prompted
5. **Place phone on forehead** and hold steady for 2 seconds
6. **Wait for 3-second countdown** to complete
7. **60-second timer starts** - quickly tilt down for ✅ Correct, tilt up for ❌ Pass
8. Game ends automatically at 60 seconds or when deck is completed
9. View your score and tap "Play Again" to restart
10. Install as PWA for full-screen experience

## 📱 PWA Configuration

- **Standalone display mode**
- **Landscape orientation lock**
- **Touch icon support**
- **Theme color integration**
- **Service worker ready** (can be added with `npm run build`)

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
2. **Tap "Click to begin"** and grant permissions
3. **Place phone on forehead** and hold steady for 2 seconds
4. **Wait for countdown** (3-2-1)
5. **60-second timer starts** - race against time!
6. **Tilt forward** (toward forehead) = ✅ Correct
7. **Tilt backward** (toward chin) = ❌ Pass
8. **Return to neutral** after each gesture to advance cards
9. **Game ends** at 60 seconds or when deck completes
10. **Score shown** with option to play again

## 🏗 Architecture

### State Management
- `currentIndex`: Tracks current card position
- `status`: Game state (playing/correct/pass)
- `introStep`: Game flow state (click/forehead/countdown/playing/done)
- `permissionStatus`: iOS permission state
- `isSupported`: Device capability detection
- `countdownValue`: 3-second countdown timer
- `gameStartTime`: Timestamp when 60-second timer starts
- `foreheadStableStart`: Timestamp for forehead stability detection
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

### Mobile-First Design
- **Large touch targets** for accessibility
- **High contrast colors** for visibility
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
- **Relative pitch**: ±20° from 0° baseline (tilt up/down during gameplay)
- **Forehead threshold**: ±15° from 0° baseline (detects forehead position)
- **Forehead stability**: 2000ms hold required before countdown
- **Countdown duration**: 3 seconds
- **Game duration**: 60 seconds
- **Neutral zone**: ±10° around 0° baseline
- **Neutral hold**: 250ms
- **Debounce window**: 1500ms

---

This implementation demonstrates the gold standard for accelerometer-driven PWAs with timed challenge gameplay, featuring robust cross-browser support, proper permission handling, forehead calibration, and smooth user experience that works reliably across iOS and Android devices.