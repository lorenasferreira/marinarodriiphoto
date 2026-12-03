# Artistic preview and release

The approved catalogue lives in [personalProjects.js](../frontend/src/data/personalProjects.js) and is published at `/personal-projects`. Public derivatives live in `frontend/public/assets/artistic-release/`. The public navigation exposes the same catalogue in development and production.

## Unpublished projects

Add review records to [personal-project-drafts.json](content/personal-project-drafts.json) with `status: "draft"` and `releaseAuthorized: false`. Their web assets belong in `frontend/public/assets/artistic/`.

Open `/dev/personal-projects` during local development or on the designated Vercel branch preview. The preview build only includes the draft catalogue and draft directory when `VERCEL_ENV=preview` and `VERCEL_GIT_COMMIT_REF=feature/marina-artistic-projects`. Draft pages use `noindex, nofollow` and the deployment uses the existing Vercel access controls.

Reproduce that preview build locally from `frontend/`:

```sh
VERCEL_ENV=preview VERCEL_GIT_COMMIT_REF=feature/marina-artistic-projects npm run build
npm run preview
```

## Video posters

Film posters use `videos[].poster` in the public catalogue. Project covers use `coverImage`. All five public films use `preload="none"`. The films for What’s Your Story?, Ticiani, and Danilo have embedded English subtitles and Marina’s approved playback posters.

### Pending Rosalía content

Keep the current project cover and the playback poster frames from the two films until Marina provides the definitive project cover and dedicated playback posters. This is an internal content follow-up. When replacements arrive, update only the cover record and the two respective `videos[].poster` paths.

## Promote future approved records

1. Confirm approval for the records and media, including film publication rights and any required accessibility assets.
2. Move approved records to the public catalogue and set `status: "published"` and `releaseAuthorized: true` on each. Move the approved derivatives to `frontend/public/assets/artistic-release/` and update cover, responsive image, film, poster and caption paths. Keep any remaining unpublished records and media in their draft locations.
3. Run the frontend tests and ESLint, then build and serve the normal production output without the branch-preview variables. Verify the public index, detail routes, metadata, filters, and playback in all four languages. Verify that the draft route and media are excluded.
4. Follow the existing Git and deployment workflow for approved release changes. The commercial portfolio importer is independent of the artistic release.
