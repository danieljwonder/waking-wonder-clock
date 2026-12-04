# Waking Wonder Clock

A quiet, browser-based OK-to-wake light. Red means night, yellow means nearly morning, green means morning.

Open the settings cog to choose night time, morning time and timezone, or turn the simulated sunrise effect off. Preferences stay in the current browser, not in a shared link.

## Defaults

- Timezone: `Australia/Sydney` (including daylight saving)
- Night starts: **20:00**, cutting straight to red
- Morning starts: **07:00**, fully green
- Sunrise effect: **on**

With sunrise enabled, the light fades from red to yellow starting 15 minutes before morning, reaches yellow after five minutes, holds until two minutes before morning, then fades to green. With sunrise disabled, it switches directly from red to green at morning time.

Every new browser starts with these defaults. Changing a setting only changes that browser.

## Run or host

Serve `public/index.html` from any static HTTPS host. No account, database, API key or server-side application is needed. The page continues working after it loads if the connection drops; a fresh load still needs the host to be reachable.

For a local preview:

```sh
python3 -m http.server 8080 --directory public
```

Then open `http://localhost:8080`. Geolocation and screen wake lock require a secure context such as HTTPS or localhost; opening a local file is not a full test of those features.

## Tablet setup

- In Safari, use **Share → Add to Home Screen** for a standalone display.
- Set the device's Auto-Lock to **Never**, or configure the Guided Access display timeout appropriately. Screen wake lock is best-effort, not a guarantee.
- Keep the tablet connected to power and choose a comfortable brightness.
- Guided Access can prevent leaving the app. It does not hide Safari's controls; use the Home Screen shortcut for that.
- If touch is disabled in Guided Access, exit that session before opening settings.

## Privacy and location

Preferences are saved locally in the browser. Location permission is requested only after pressing **Use my location**. The coordinate-to-timezone lookup runs in the page; coordinates are not sent to a lookup service or stored by the application. The browser/operating system may use its own location services to obtain the position.

Location sets a timezone, not continuous tracking. Use it again after travelling, or select the device timezone or a timezone manually. Denied permission does not stop the clock.

The application has no analytics or application-side location backend. Your hosting provider can still receive normal web-request metadata. Browser storage can be cleared, unavailable, or separate between Safari and a Home Screen app. The UI reports when settings cannot be saved persistently.

## Test

Requires Node.js (no test packages):

```sh
node verify.cjs
```

Preview a fixed Sydney time using `?t=06:54`. Preview mode starts with clean defaults, does not read or save preferences, and does not request location or screen wake lock. It does not advance with real time, so remove the query before overnight use.

The bundled coordinate lookup is `tzlookup@1.4.0`, adapted into a compact, self-contained grid. Its historical boundaries and 0.1° resolution are approximate: always confirm the timezone before saving. Current daylight-saving rules come from the browser's timezone database, not this boundary map. `scripts/bundle-timezone.cjs` documents how to reproduce the embedded bundle.

The sunrise setting controls a simulated colour fade. It does **not** calculate astronomical sunrise. This is a visual cue, not a safety-critical alarm; it depends on the device clock and an awake browser.

## Licence

MIT. Bundled timezone lookup code retains its own licence and attribution in the source and third-party notices.
