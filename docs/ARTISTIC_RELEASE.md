# Artistic preview and release

Run `npm run dev` from `frontend/` and open `/personal-projects`. The local alias `/dev/personal-projects` also works in development. The review catalogue lives in [personal-project-drafts.json](content/personal-project-drafts.json), with local static media in `frontend/public/assets/artistic/`.

## Vercel branch preview

Open `/personal-projects` on the deployment for `feature/marina-artistic-projects`. The build includes the draft catalogue and media only when Vercel exposes both `VERCEL_ENV=preview` and `VERCEL_GIT_COMMIT_REF=feature/marina-artistic-projects`. If either value is missing, the build uses the public release catalogue and excludes draft assets. Review pages use `noindex, nofollow`. Deployment access is controlled by the existing Vercel protection settings.

The Git-connected build needs access to the catalogue in `docs/content/`. If Vercel uses `frontend/` as the project root, this relies on its default access to repository files outside the root. The local media are intended for the Git-connected preview. Vercel applies a separate source-upload limit to CLI deployments. [Vercel build configuration](https://vercel.com/docs/builds/configure-a-build#root-directory) · [Vercel source-upload limits](https://vercel.com/docs/limits#static-file-uploads)

To reproduce the preview build locally from `frontend/`:

```sh
VERCEL_ENV=preview VERCEL_GIT_COMMIT_REF=feature/marina-artistic-projects npm run build
npm run preview
```

A regular `npm run build` produces the production-safe output. The preview serves five browser-compatible films from the same static media directory. The three previously approved films have embedded English subtitles. The detail pages use `preload="none"` so browsers can defer the film downloads until playback.

## Approval

- Review the four translations, gallery sequencing, publication captions and representation of the participants with Marina.
- Marina confirmed *Pure Colours* and *Ticiani: The Renaissance of Popstar*. Editorial entries retain their published titles.
- The Rosalía films use the official act names and the act numbers in their filenames. The stills follow Marina’s latest folder labels as confirmed for this review. The current project cover remains in use pending a dedicated replacement.
- Melanina is a photography-only delivery. Adding the documentary or a YouTube link after official release is a separate contracted service.
- What's Your Story? includes six photographs from its own `Concurso` folder. The separately supplied embassy competition series belongs to *Mudar*.
- Confirm publication rights, music clearance, and any accessibility assets needed for the films before release.

## Video posters

Each film uses its own `videos[].poster` path in [the review catalogue](content/personal-project-drafts.json). The project cover uses the separate `coverImage` field. The current poster paths under `frontend/public/` are:

- What's Your Story? — `assets/artistic/whats-your-story/whats-your-story-poster.jpg`
- Ticiani — `assets/artistic/ticiani/ticiani-poster.jpg`
- Danilo: Pride 2026 — `assets/artistic/danilo/danilo-poster.jpg`

These three posters use the selected covers from Marina’s December delivery. The two Rosalía posters are frames from their respective films until dedicated covers are supplied. Playback continues to load on demand.

## Promote approved records

1. Finish the merge from `origin/main` on `feature/marina-artistic-projects`. Review the staged merge and unstaged changes, then stage the artistic files and new web assets explicitly. Create the merge commit and push the feature branch when authorized.
2. Review the branch preview, then open and merge a pull request into `main`. The branch preview uses `docs/content/personal-project-drafts.json`. A production build from the merged branch still excludes that catalogue and its draft assets.
3. After explicit production approval, make a separate release change from the latest `main`. Copy only approved records into `frontend/src/data/personalProjects.js` and set `status: "published"` and `releaseAuthorized: true` on each. Place their web derivatives under a public release directory such as `frontend/public/assets/artistic-release/`. Update every public cover, responsive gallery image, video, poster and caption path to that directory. Keep draft records and draft-only assets behind the existing preview gate.
4. Run the frontend tests, ESLint and a normal production build. Serve that output locally and verify the public index and direct detail routes in all four languages, including media playback, links and indexable metadata for approved projects. Check that draft-only records, media and preview routes are excluded.
5. Review the release pull request and merge it into `main` only after production approval. Verify the published site after the existing deployment workflow completes. The commercial portfolio importer is independent of the artistic release.
