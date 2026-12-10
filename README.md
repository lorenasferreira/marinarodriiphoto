<h1 align="center">Marina Rodrigues Photography</h1>

<p align="center">
  Official portfolio of Brazilian photographer and filmmaker <strong>Marina Rodrigues</strong>.<br />
  Commercial photography, independent films and editorial projects.
</p>

<p align="center">
  <a href="https://www.marinarodriiphoto.com"><strong>Visit the website</strong></a>
  ·
  <a href="#screenshots">Screenshots</a>
  ·
  <a href="#local-development">Local development</a>
  ·
  <a href="#documentation">Documentation</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&amp;logoColor=black" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&amp;logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Spring_Boot-API-6DB33F?logo=springboot&amp;logoColor=white" alt="Spring Boot API" />
  <img src="https://img.shields.io/badge/MySQL-Database-4479A1?logo=mysql&amp;logoColor=white" alt="MySQL database" />
  <img src="https://img.shields.io/badge/Cloudinary-Media-3448C5?logo=cloudinary&amp;logoColor=white" alt="Cloudinary media" />
</p>

<p align="center">
  <img src="docs/screenshots/readme-home.webp" width="960" alt="Marina Rodrigues Photography homepage with its full-width photographic hero and site navigation" />
</p>

## About the project

The site brings Marina’s commercial practice and independent work into one portfolio. Prospective clients can browse photography by category and start a conversation through the contact page. The artistic section gives each project room for its own statement, photographs, films and publication credits.

The public website is available in **Portuguese, English, Spanish and Catalan**. A separate studio workspace lets authenticated administrators manage the commercial portfolio. Artistic releases are curated in the source catalogue.

## Screenshots

Captured from the local public site in Chrome. The desktop previews use a 1440 px viewport, and the mobile preview uses a 390 px viewport. The images are stored as WebP for the README. [Screenshot files](docs/screenshots/)

<table>
  <tr>
    <th>Commercial portfolio</th>
    <th>Contact</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/readme-commercial.webp" width="440" alt="Commercial portfolio with category tabs and photographic grid" /></td>
    <td><img src="docs/screenshots/readme-contact.webp" width="440" alt="Contact page with Marina’s photograph and ways to start a conversation" /></td>
  </tr>
  <tr>
    <th>PhotoVogue editorial</th>
    <th>Artistic Projects on mobile</th>
  </tr>
  <tr>
    <td><img src="docs/screenshots/readme-photovogue.webp" width="440" alt="PhotoVogue project with two selected photographs in an asymmetric editorial layout" /></td>
    <td align="center"><img src="docs/screenshots/readme-artistic-mobile.webp" width="215" alt="Artistic Projects filter and editorial gallery on a mobile viewport" /></td>
  </tr>
</table>

## Project features

| Area | What it offers |
| --- | --- |
| Commercial portfolio | Publicity, behind-the-scenes work, editorial photography and portraits. Visitors can filter by category and open a keyboard-operable photo viewer. |
| Artistic projects | Six personal projects and five films, alongside editorial work for PhotoVogue, Vrse and Selin, an honourable mention and exhibition records. Rosalía’s films use the official posters for their respective acts. |
| Contact | Direct contact links and a form that prepares a WhatsApp message. |
| Languages and media | Four public languages, localized alternative text, responsive image variants, native video controls and reduced-motion-aware reveals. |
| Studio workspace | Authenticated upload and replacement, titles and alternative text, visibility, photo ordering, independent Home and Portfolio category ordering, category covers and recoverable trash. |
| Upload recovery | Large photos can be prepared in the browser. The admin previews the prepared file and shows the original and prepared sizes, with pixel dimensions when resized. Originals that meet the application limits are sent unchanged. The workspace provides timeouts and checks for uploads whose outcome is uncertain. |

## Architecture

| Layer | Implementation |
| --- | --- |
| Frontend | React 19, React Router, Vite 8, JavaScript, CSS and i18next. Vercel hosts the SPA and rewrites relevant API requests to Railway. |
| Backend | Java 21, Spring Boot and Spring Security. The API manages authenticated sessions, portfolio editing, upload validation and public catalogue data. |
| Data | MySQL stores commercial photo metadata, visibility, ordering, covers and trash state. Flyway manages schema changes through the documented release procedure. |
| Media | Artistic projects use versioned web assets. Commercial entries can use bundled assets or Cloudinary. Cloudinary-backed photos use signed uploads and responsive delivery with automatic quality and format. |
| Security | Admin API writes use role-restricted, server-side sessions and CSRF protection. Production session cookies are secure, and Cloudinary credentials stay on the backend. |

### Public and studio routes

| Path | Purpose |
| --- | --- |
| `/` | Studio landing page |
| `/portfolio` and `/portfolio/:type` | Commercial portfolio and category views |
| `/personal-projects` | Artistic catalogue and editorial filters |
| `/personal-projects/:slug` | Individual projects, films, magazine features and exhibitions |
| `/about` and `/contact` | Photographer profile and contact information |
| `/admin` | Studio workspace when enabled |
| `/dev/personal-projects` | Draft review route in development or on the designated restricted preview |

## Repository structure

```text
frontend/
├── public/assets/           Published site media and optimized artistic assets
├── scripts/                Portfolio import planning
├── src/
│   ├── data/               Artistic catalogue and public content
│   ├── dev/                Studio workspace and editorial review tools
│   ├── i18n/               Portuguese, English, Spanish and Catalan
│   └── pages/              Route components and page styles
├── tests/                  Frontend test suites
└── vercel.js               SPA and external API rewrites
backend/
├── src/main/               API, security, persistence and migrations
└── src/test/               Backend tests
docs/
├── content/                Artistic draft catalogue
└── screenshots/            README visuals
```

## Local development

### Public website

Use a Node.js release compatible with Vite 8. From the repository root, run:

```sh
cd frontend
npm ci
npm run dev
```

Open [the local homepage](http://127.0.0.1:5173) or [Artistic Projects](http://127.0.0.1:5173/personal-projects). The public pages can be reviewed with bundled content and the backend stopped. Draft review uses `/dev/personal-projects`. The [artistic release guide](docs/ARTISTIC_RELEASE.md) explains which builds include drafts and their media.

### API and studio workspace

Install Java 21 and configure an isolated local MySQL database. Start with [backend/.env.example](backend/.env.example) and follow the [local database and configuration guide](docs/PRODUCTION_ADMIN.md#local-development) before starting the API. From the repository root, run:

```sh
cd backend
./mvnw spring-boot:run
```

Vite proxies local API requests to port 8080. Set `VITE_PUBLIC_PORTFOLIO_API=true` to exercise the API-backed commercial gallery. See [frontend/.env.example](frontend/.env.example) for the frontend switches.

| Scope | Main settings |
| --- | --- |
| Local API | `DEV_DB_URL`, `DEV_DB_USERNAME`, `DEV_DB_PASSWORD` |
| Local session cookies | `ADMIN_SESSION_COOKIE_SECURE=false` when using local HTTP |
| Backend media | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| Hosted backend | `SPRING_PROFILES_ACTIVE=production`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` |
| Vercel routing and frontend flags | `RAILWAY_BACKEND_ORIGIN`, `VITE_ADMIN_ENABLED`, `VITE_PUBLIC_PORTFOLIO_API` |

Keep credentials in ignored local configuration or the appropriate hosting service. For production setup, use the [production admin guide](docs/PRODUCTION_ADMIN.md).

## Checks

From `frontend/`:

```sh
node --test tests/*.test.js
npm run lint
npm run build
npm run preview
```

From `backend/`, run `./mvnw test` for API changes. Use the documented isolated database configuration for database-backed checks.

## Documentation

| Guide | What it covers |
| --- | --- |
| [Production admin guide](docs/PRODUCTION_ADMIN.md) | Environments, migrations, deploy, backup, rollback, security, cleanup and portfolio recovery |
| [Admin guide](docs/ADMIN_GUIDE.md) | Studio workflows, media storage, upload preparation and recovery |
| [Artistic preview and release](docs/ARTISTIC_RELEASE.md) | Approved catalogue, draft isolation and film posters |

The About page uses a dedicated [content configuration](frontend/src/pages/About/aboutContent.js) and the four [locale files](frontend/src/i18n/locales/). The Google review selection, rating and count are maintained in [reviewsData.js](frontend/src/components/ReviewsCarousel/reviewsData.js).

## Credits

Photography and films by **Marina Rodrigues**. Website design and development by **[Lorena Ferreira](https://lorenaferreira.dev)**.
