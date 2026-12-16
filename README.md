# Reelbook

South Florida shore fishing guide, catch log and photo tools. This initial import runs as a static site. Deploy from main on Netlify. Each browser keeps its own records. The public source tree must never include API keys or catch photos.

## Current release

The guide includes the original 12 illustrated fish profiles and a searchable regional checklist: 617 NPS Biscayne fish records, three FWC freshwater additions, and 15 other wildlife discovery groups. Names and source records are not an exhaustive or taxonomically reconciled list of all South Florida species. Open **Guide → Explore all waterlife** to search, compare references, download the checklist or log another animal by name.

[Release scope and verification](docs/release-2026-12-16.md) · [Consolidated roadmap](docs/product-roadmap.md) · [Checklist sources and limitations](docs/waterlife-sources.md).

Local source preview: `node tools/preview.mjs`. Production build: `npm ci && npm test && npm run build`. Open `/#insights` for the two-bank shore pilot. The source preview uses a native map fallback; the production build includes the React/Leaflet map.

## Testing
Check Identify with a photo, switch imagery in Spots and reopen a saved draft. Compare any suggestion with a reliable guide before using it. Never rely on automated identification for a keep or eat decision.

## Web build

Use Node 22, npm install, npm test and npm run build. Deploy from main with the included netlify.toml. Static files, Leaflet, React and Motion compile to dist. The build also copies the private server handler into functions-generated. The field guide and 3D viewer use native browser APIs. The Netlify handler is never copied into dist.

The map offers aerial and topo tiles from USGS, Sentinel-2 imagery from EOX and OpenStreetMap streets. Tiles require coverage. Park pins are approximate. Follow local signs. The EOX layer is intended for personal noncommercial use. See https://cloudless.eox.at/#license and https://www.openstreetmap.org/copyright.

## Photo privacy

Device checks use a local outline comparison and a browser model downloaded on demand. Cloud verification is optional. In Netlify, configure a random REELBOOK_PASS of at least 12 characters for Functions only. The OpenAI SDK uses Netlify AI Gateway credentials or server-side credentials. REELBOOK_MODEL can override the default for accounts with a different supported model. Never put credentials in the repository. Rebuild after changing configuration.

GET /api/identify reports configuration readiness, not model availability. Each verification sends the selected frame and crops to the provider and can incur charges. A 5-minute signed ticket binds the review to its original image. The browser keeps the shared code for the tab session. Rotate it to revoke access. The two reads are correlated. Ratings are evidence labels, not calibrated probabilities. No automatic keep or eat decisions.
