# Vastukala

Vastukala is an interactive archive of Indian architectural heritage built with **React, Node.js, Express, and PostgreSQL**. It covers **150 monuments at 123 sites across 35 states and union territories**, with 280 credited photographs, 160 reviewed photograph hotspots, and 162 sourced historical events.

Explore [the 50-monument expansion and Empires implementation](docs/india-150.md). The Empires directory connects 57 historical profiles to 120 cited monument relationships.

## Explore the archive

| Feature | What you can do |
| --- | --- |
| Visitor accounts | Log in, edit a private profile, and save monuments across devices. Browsing requires sign-in. |
| Display theme | Use light or dark mode. The site follows your device preference until you choose a theme. |
| Catalogue | Search names and aliases. Filter by state, site, type, material, and architectural element. |
| Monument profiles | Read historical descriptions and follow citations for dates, styles, and documented features. |
| Empires | Explore historical profiles, filter connected monuments, and inspect the source for each patronage or historical-context claim. |
| Heritage Claim Checker | Review location and date claims from a caption, check for copies of approved archive photographs, and copy a result with references. |
| Comparison | Select two monuments and inspect their shared and distinct features with supporting evidence. |
| Photograph study | Zoom and pan, open images in full screen, compare photographs, and inspect annotated architectural features. |
| Maps and timelines | Search clustered site markers by map area. Explore approximate construction ranges, BCE dates, and separately sourced historical events. |
| Heritage Change Detection | Align two dated photos, inspect a shared detail, review visual differences and print a field record. |
| Vanished India | Compare Delhi’s clock tower, Chennai’s Moore Market and Kolkata’s old pontoon bridge with 1914 city plans. Toggle inferred details in the illustrated reconstructions. |
| India’s Living Memory | Explore five linked interviews by location, contribute an oral history with permission, and read reviewed translations. |
| Traditional Construction Lab | Try four interactive models of ventilation, earthquake response, water harvesting and arch thrust. Compare settings and inspect each model’s assumptions. |
| Administration | Manage monument records, references, prepared photographs, hotspots, and events. Review publication status. |
| DBMS Lab | Run guided SQL, explore the live schema, and practise transactions, constraint failures, and indexing with temporary tables. |

### Show a working example

Use **Show demo** on a visitor page or DBMS Lab exercise. On Discover, the button pauses the gallery at Vitthala Temple. In **The collection**, look beside the filters. Six selections narrow the results to Badami Cave 3. Use Reset to clear them.

**Ask Vastukala** fills an editable question. Choose **Ask the guide** to send it. **Claim checker** loads an approved Hampi photograph and a caption with a location error. Choose **Check against the archive** to run both checks. **Heritage Change Detection** loads two dated minaret photographs and calculates a change map. Demo actions do not publish contributions or send chat messages.

### Check a heritage caption or photograph

Open **Claim checker** in the navigation. Paste a caption, review the suggested monument, location, and date, then check the claims. You can also enter the claims directly. The checker compares the fields you confirm with the public catalogue. Date verdicts compare the claim with recorded periods. Use the cited references to see which phases those dates describe.

Photo comparison looks for resized or recompressed copies of approved archive photographs. It runs in the browser. The API receives only the confirmed claim fields and candidate archive identifiers. The image and pasted caption are never uploaded. To refresh the checked-in comparison index after updating the approved photo manifest, prepare the catalogue media and run `npm run media:index-claims`.

## Run locally

**Ask Vastukala** adds a separate architecture chatbot at `/ask`, powered by Groq. It combines relevant public catalogue excerpts and references with general architectural explanations. To connect it, set the server-only `GROQ_API_KEY` in your ignored `.env` and restart the API. Free-plan quotas apply. See [chat setup, evidence and privacy](docs/architecture-chat.md).

Use Node.js 22.12 or newer. From the repository root, install dependencies, fetch the catalogue photographs, and start the application.

```sh
npm ci
npm run media:fetch
npm run dev
```

Open [Vastukala](http://127.0.0.1:5173). The API listens on port 3001. The development command starts or reuses a project-local PostgreSQL instance on port 55432, applies migrations, imports missing records, and creates the first administrator. Seed imports preserve existing administrator edits.

The first photograph download can take time. The media command retries interrupted downloads and reuses completed files. The application serves prepared catalogue photographs and the Natural Earth basemap locally. See [Setup and troubleshooting](docs/setup-and-troubleshooting.md).

### Administration

Open **Administrator** in the footer and sign in with the initial credentials saved in `.local/admin-credentials.txt`. A record needs at least one citation and an approved, prepared cover image before publication. The editor manages metadata for prepared images.

To use an existing PostgreSQL server, copy `.env.example` to `.env` and set `DATABASE_URL` and a random `SESSION_SECRET` of at least 32 characters. Set `ADMIN_EMAIL` and an `ADMIN_PASSWORD` of at least 12 characters before creating the first administrator.

### Visitor sign-in and profiles

Use **Log in → Create an account** for email and password. Registration treats the email as a login name and does not verify mailbox ownership. Open **Profile → Get a recovery code** and keep it somewhere safe. **Forgot password?** requires that code. Generating another code, using the code or changing the password retires the old one. Password changes and resets sign out other sessions. The site sends no reset emails or SMS.

On an existing deployment, run `npm run db:migrate` against the intended database, or sign in through **Administrator → Activate visitor accounts** to apply migration 011 only. Sign out of administration before testing visitor login. The visitor DBMS Lab excludes both private tables. Treat backups as sensitive because they include private profiles, saved monuments and credential hashes.

For optional Google sign-in, create a **Web application** client in [Google Auth Platform](https://console.cloud.google.com/auth/clients). Configure the consent screen and add each exact site origin under **Authorized JavaScript origins**, such as `https://vastukala.vercel.app` or `http://127.0.0.1:5173` for development. Add test users if Google is in testing mode. Set the public client ID in the server environment as `GOOGLE_CLIENT_ID` and redeploy. No client secret is used. The Google button appears on login and registration only when configured. Google accounts are identified by their signed subject and never auto-linked to an email/password account.

### Living Memory

The map uses heritage locations from the catalogue. The five Sahapedia interviews stay on the publisher’s website. Community contributions start empty.

On an existing installation apply `npm run db:migrate` or sign in as an administrator and select **Living Memory → Activate Living Memory**. This button applies only migration 009 to the connected database. Check which database the deployment uses first. The interview directory works before activation.

At `/living-memory`, add the original transcript, up to three translations and an optional voice clip of up to 40 seconds. Recording requires HTTPS or localhost. Some browsers support on-device translation drafts for specific language pairs. Contributors and reviewers can always enter translations manually. Review consent, personal information and translations in **Administrator → Living Memory** before publishing.

Keep the private withdrawal code returned after submission. Withdrawal deletes the transcript, translations and recording from the active database. Copies made by visitors and existing backups may remain. Restrict access to backups, which include pending stories and recordings, and honour withdrawals when restoring an older snapshot.

### Heritage Change Detection

Open **Heritage Change Detection** (`/change-detection`) or **Compare dated photographs** on a monument record. Four monuments have prepared studies. The Taj Mahal has separate relief and minaret timelines. Other published monuments support a personal field study.

1. Choose **Taj Mahal → Marble relief**. Drag the seam, click a petal and try the 4× lens. Select **Change map** and inspect the numbered areas. Use **Timeline & sources** to check the originals and the photographer credits.
2. Download both photographs. Open **My field study** and use **Add photograph** twice. Unmodified practice files restore their dates and credits locally. For a new JPEG, PNG or WebP (up to 12 MB), supply a capture date and a field note. Use a stable viewpoint, matched light and a colour reference for future visits.
3. Select any two distinct dates. Add an observation and use **Print / save PDF** to save the current view and timeline before leaving. Private photographs persist in IndexedDB on this browser and origin. Clearing site data removes them. Review the timeline for private details before sharing a report.

OpenCV.js runs on demand in a separate worker. AKAZE descriptors, robust perspective alignment and local correlation compare only a shared rectangle. A lens reports image RGB values. Different light, perspective, reflections, crowds and compression all affect results. A flag is a prompt for inspection. It cannot establish material loss, cause, a repair date or structural safety. See the linked study on Taj Mahal marble and particle deposition.

For community contributions, run the normal migrations or use **Administrator → Heritage Change Detection → Activate community photographs** on an existing database. Migration 010 adds a protected photo table. Voluntary submissions are re-encoded, pending by default and visible only after review. Keep the withdrawal code. Store backups securely as they include private images. Without activation the studies, local uploads and printing remain available.

For a local demonstration after preparing the media, run `npm run build` and `npm run demo` (local PostgreSQL and port 3000). This mode refuses an external DATABASE_URL. The normal Vercel build uses the existing API deployment.

## Try the database features

1. In **The collection**, select **Badami**, **Cave temple**, **Sandstone**, and **Carved pillar** to find Badami Cave 3. Add **Granite** to see how requiring every selected material changes the result.
2. Search for **Lokeshwara** to find the Virupaksha Temple at Pattadakal through its alternate name.
3. Compare two monuments, then open **In numbers** to see statistics calculated from published records.
4. Open [DBMS Lab](http://127.0.0.1:5173/dbms-lab) for 14 lessons, four guided challenges, a 19-table schema explorer and nine ER diagrams, and an indexing experiment with 40,000 synthetic rows. See the [DBMS Lab guide](docs/dbms-lab.md).

## Development and verification

| Command | Purpose |
| --- | --- |
| `npm run db:local` | Run the local PostgreSQL instance separately. |
| `npm run db:migrate` | Apply pending migrations. |
| `npm run db:seed` | Import missing catalogue records. |
| `npm run admin:create` | Create the first administrator. |
| `npm run db:backup -- --verify` | Write a logical snapshot and verify a restore in a disposable database. |
| `npm test` | Run integration tests in a temporary PostgreSQL database. |
| `npm run test:isolated` | Discover all test files and run them against a disposable UTF-8 PostgreSQL cluster, without using the project or hosted database. |
| `npm run build` | Build the production frontend. |

Start PostgreSQL before running database commands or tests. Tests require permission to create a database and can target a separate cluster through `TEST_DATABASE_BASE_URL`. To serve the built application locally, run `npm start` after building and open [the local server](http://127.0.0.1:3001).

Verification covers the expanded integration and chatbot tests, a successful production build, and a verified logical backup restore. See [Progress and verification](docs/progress.md).

## Project structure

| Path | Contents |
| --- | --- |
| `client/` | React interface and Vite configuration. |
| `server/` | Express API, catalogue queries, authentication, and DBMS Lab. |
| `database/` | PostgreSQL migrations and [demonstration SQL](database/queries/demo.sql). |
| `research/` | Curated monument data, sources, and photograph credits. |
| `scripts/` | Local setup, media preparation, and database maintenance. |
| `docs/` | [Architecture and API](docs/architecture-and-api.md), [database design](docs/database-design.md), and implementation guides. |

## Sources and collection scope

The catalogue documents a curated selection of monuments. On the India map, numbered clusters zoom in and pins marked ↗ open their recorded coordinates in Google Maps. Monuments without individual coordinates use an approximate site pin and a name-based Google Maps search in the list below the map. Historical event coverage varies by monument. The [research register](research/resources.md) records source references. Photograph authors and reuse terms are listed in the [media manifest](research/media-manifest.json) and [third-party notices](THIRD_PARTY_NOTICES.md).

Local credentials, database files, backups, generated media, and academic submission files belong in the local workspace.

### Travel planner

After signing in, open **Plan a trip** at `/travel`, or select **Plan a visit** on a monument or in the map list. Choose a starting monument, add other archive stops within 60 km, change their order and adjust time per stop. The estimate excludes time in transit. Copying the link preserves the selection in the URL. Anyone opening the link must sign in.

The authenticated `GET /api/travel` reads published monuments, site coordinates, cover images and architectural details. No migration or external API key is required. Lodging suggestions use the dated OpenStreetMap extract described in THIRD_PARTY_NOTICES.md. Listings are attached by monument slug. Newly published places also receive Google Maps searches even before their next lodging update. Distances are approximate and may cross terrain or water.

**Nearby attractions** lists up to eight mapped sights within 60 km of the starting monument. Filter by category, open directions or add a stop to the itinerary. The shared URL preserves attraction IDs alongside archive slugs. Distance uses the straight line between mapped coordinates. See THIRD_PARTY_NOTICES.md for data provenance.
