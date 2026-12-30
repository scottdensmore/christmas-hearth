<div align="center">

# Winter Cabin Hearth

### A cozy, painterly holiday fireplace where gravity is optional.

Pull up a chair beside a crackling river-stone hearth, watch snow drift past moonlit alpine pines, and turn the antigravity dial to float the firewood into an ember orbit—or lift the winter snow back into the night sky.

**[Experience It Live](https://antigravity-hearth-933835009553.us-west2.run.app)** · **[Quick Start](#run-locally-in-10-seconds)** · **[Gravity Modes](#dial-in-your-gravity)** · **[Deploy Your Own](#deploy-to-google-cloud-run)**

<br />

<a href="https://antigravity-hearth-933835009553.us-west2.run.app">
  <img src="docs/hero.webp" alt="Winter Cabin Hearth — painterly stone-and-timber holiday fireplace crackling at 1.00g with a snowy moonlit mountain window" width="100%" />
</a>

</div>

---

## Crafted for Instant Warmth

Most digital fireplaces are static video loops. **Winter Cabin Hearth** is a living, tactile room you can play with—opening straight into the fire with zero logins, zero popups, and zero external dependencies.

- **Painterly Storybook Art (~376 KB total)** — Crisp, lightweight WebP layers with transparent cutouts for the stone firebox arch and 9-pane cabin window, plus three separate oak, silver birch, and charred pine log sprites.
- **Tactile Antigravity Physics** — Smoothly dial gravity anywhere from `1.00g` down to `-0.30g`, or click and tap inside the firebox to nudge logs, spin glowing timber, and shower sparks across the hearthstones.
- **100% Procedural Web Audio** — Zero `.mp3` or `.wav` files. Every chimney rumble, resin hiss, resonant wood pop, zero-g harmonic shimmer, and winter window breeze is synthesized live in your browser.
- **Cinema-First, Auto-Hiding Controls** — The smoked-oak & brass dock softly fades away after a few seconds of stillness so the fireplace fills your screen cleanly, and wakes the instant you move your pointer or press a key.
- **Zero Dependencies, Instant Setup** — Pure HTML5 Canvas, vanilla CSS/JS, and a 75-line built-in Node.js static server. Clone and run in seconds—even completely offline.

---

## Dial In Your Gravity

Slide continuously between **`1.00g`** and **`-0.30g`** or jump straight to four signature moods:

| Mode | Gravity | What Happens Inside the Cabin |
| :--- | :---: | :--- |
| **Classic Hearth** | `1.00g` | Stacked oak, birch, and pine logs crackle over glowing coals while gentle snow falls outside the moonlit pines. |
| **Lunar Embers** | `0.16g` | Flames stretch tall and languid, sparks drift in lazy arcs, and a tap lifts the firewood in dreamy slow motion. |
| **Ember Orbit** | `0.00g` | Firewood lifts off the grate and floats in a serene orbital dance around a feathered spherical flame core with warm harmonic resonance. |
| **Rising Snow** | `-0.30g` | Gravity gently inverts—logs hover beneath the stone arch with curling embers while snowflakes lift off the drifts into a faint frosty aurora. |

<br />

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/mode-orbit.webp" alt="0.00g Ember Orbit mode with floating birch and pine logs orbiting a glowing flame orb" width="100%" />
      <br />
      <strong>0.00g · Ember Orbit</strong> — Weightless logs orbiting a radiant flame core
    </td>
    <td width="50%" align="center">
      <img src="docs/mode-rising.webp" alt="-0.30g Rising Snow mode with inverted flames and rising winter snow outside" width="100%" />
      <br />
      <strong>-0.30g · Rising Snow</strong> — Inverted hearth physics &amp; ascending winter snow
    </td>
  </tr>
</table>

> **Hidden touches:** Click or tap inside the firebox to stoke the logs and trigger a stereo wood-knock & spark shower. Tap the winter window panes to swirl the falling snow outside, and watch the painted mantel candles flicker and cocoa steam curl gently into the rafters.

---

## Run Locally in 10 Seconds

Requires **Node.js 22+** (no `npm install` or build step needed).

```bash
git clone https://github.com/scottdensmore/christmas-hearth.git
cd christmas-hearth
npm start
```

Open **[http://localhost:8080](http://localhost:8080)** in your browser and step into the cabin.

### Optional Configuration

- **Custom port:** `PORT=3000 npm start`
- **Syntax check:** `npm run check`
- **Health endpoint:** `GET /healthz` returns `200 ok`

---

## Controls & Shortcuts

| Input | Action |
| :--- | :--- |
| **Click / Tap Firebox** | Nudge logs, burst sparks, and flare the fire |
| **Click / Tap Window** | Swirl snowflakes outside the glass |
| **`1` · `2` · `3` · `4`** | Switch between `1.0g Classic`, `0.16g Lunar`, `0.0g Orbit`, and `-0.3g Rising` |
| **`Space`** | Stoke the logs and send up a shower of sparks |
| **`M`** | Toggle synthesized Web Audio hearth sound |
| **`F`** | Toggle fullscreen cinema view |

Respects `prefers-reduced-motion` automatically for a calmer, gentler glow when enabled in your OS.

---

## Project Structure

```text
christmas-hearth/
├── server.js               # Zero-dependency Node.js static server & /healthz endpoint
├── package.json            # Scripts and Node >=22 metadata
├── public/
│   ├── index.html          # Full-bleed canvas stage & accessible auto-hiding dock
│   ├── styles.css          # Warm smoked-oak glassmorphic UI & responsive layout
│   ├── app.js              # 4-layer Canvas renderer, antigravity physics & Web Audio synth
│   └── assets/
│       ├── hearth.webp     # Painterly cabin hearth with transparent firebox & window cutouts
│       ├── window-sky.webp # Moonlit snowy pine mountain backdrop
│       ├── log-oak.webp    # Split oak firewood sprite
│       ├── log-birch.webp  # Silver birch firewood sprite
│       └── log-pine.webp   # Charred glowing pine log sprite
└── docs/                   # Hero & mode preview imagery for this README
```

### How the Composite Works

All four visual layers share a single responsive `cover` coordinate space derived from `hearth.webp` (`1344 × 756`), keeping the firebox cutouts and 9-pane window muntins pixel-aligned on every viewport from widescreen monitors to phones:

1. **Winter Window Layer** — Moonlit alpine backdrop, twinkling stars, subtle negative-gravity aurora tint, and 3 parallax depth layers of gravity-driven snowflakes.
2. **Firebox Layer** — Dynamically lit firebrick backwall, glowing coal bed, back flames, physics-driven WebP firewood sprites, front flames/zero-g orb, and streaking embers.
3. **Cabin Foreground** — Painterly river-stone hearth, evergreen mantel garland, knit stockings, and dark oak window mullions drawn cleanly over the active simulations.
4. **Room Atmosphere** — Real-time additive firelight cast across the stones and cabin walls, pulsing candle halos, rising cocoa steam, and escaped foreground sparks.

---

## Deploy to Google Cloud Run

Because the app has zero external dependencies and listens on `$PORT`, you can deploy directly from source without a Dockerfile:

```bash
gcloud alpha run deploy antigravity-hearth \
  --project="YOUR_PROJECT_ID" \
  --source . \
  --no-build \
  --base-image=nodejs22 \
  --run-upload \
  --region=us-west2 \
  --allow-unauthenticated
```

---

## License

Released under the [MIT License](LICENSE). Pull up a chair, fork the hearth, and make it yours.
