# Store listing assets

Source graphics live in [`TwitchShield/assets/store/`](../TwitchShield/assets/store/).
The promo tile is authored as SVG so it stays crisp at any size; export to PNG at the
required dimensions before uploading.

## Exporting SVG → PNG

Any of these work:

```bash
# rsvg-convert (librsvg)
rsvg-convert -w 440 -h 280 TwitchShield/assets/store/promo-tile.svg -o promo-440x280.png

# Inkscape
inkscape TwitchShield/assets/store/promo-tile.svg -w 440 -h 280 -o promo-440x280.png
```

Or open the SVG in any browser and screenshot at the target size.

## Chrome Web Store

| Asset | Size | Notes |
| --- | --- | --- |
| Store icon | 128×128 PNG | Already generated: `TwitchShield/assets/icons/icon128.png` |
| Screenshots | 1280×800 or 640×400 PNG | 1–5 images. Show the popup on a Twitch page and the dashboard. Required. |
| Small promo tile | 440×280 PNG | Export from `promo-tile.svg`. Optional but recommended. |
| Marquee promo | 1400×560 PNG | Only for featured placement. Optional. |

## Firefox Add-ons (AMO)

| Asset | Size | Notes |
| --- | --- | --- |
| Add-on icon | 128×128 PNG | Reuse `icon128.png`. |
| Screenshots | up to 2400×1800 PNG/JPG | At least one. Same content as Chrome shots is fine. |

## Capturing screenshots

Run `npm run screenshots` to build the current Chromium extension and regenerate
`1-popup.png` and `2-dashboard.png` from the actual UI. The generator seeds synthetic local
lifecycle events and a sample whitelist entry so the screens are populated; it seeds no ad-block
signals and displays a zero counter. The sample profile keeps diagnostics, mute, and proxy disabled
to match new-install defaults.

After regeneration, visually inspect both images at full size. They should show the current
version, the "Engine Signals" label, diagnostics off-by-default wording, and the accurate
proxy failure/reload caveat before you upload them to either store.

## Checklist

- [ ] `icon128.png` present
- [ ] At least one 1280×800 screenshot (Chrome)
- [ ] At least one screenshot (Firefox)
- [ ] `promo-440x280.png` exported (optional)
- [ ] No "100%/guaranteed" claims in copy
