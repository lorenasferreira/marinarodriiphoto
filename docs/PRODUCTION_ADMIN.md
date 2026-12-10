# Production commercial portfolio and admin

## Configuration and rollout

1. Use Railway's `backend/` root. Keep MySQL on private networking and verify the `production` profile, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and the backend-only `CLOUDINARY_*` variables. Set `RAILWAY_BACKEND_ORIGIN` in each Vercel environment that needs the proxy. The production backend is `https://marinarodriiphoto-production.up.railway.app`. The project configuration also accepts its Railway hostname without a scheme and adds HTTPS. The site redirects the apex to `https://www.marinarodriiphoto.com`; verify cookies and links at the final serving origin.
2. Confirm Flyway V1–V6 succeeded in the target database. For a new environment or an environment behind V6, use the approved one-off migration procedure below. Leave Flyway disabled for the regular server.
3. Use Vercel's `frontend/` project root and the programmatic `vercel.js` configuration. The rewrites proxy only admin API, public commercial portfolio and public portfolio media routes. Keep credentials in Railway. On the test deployment set `VITE_ADMIN_ENABLED=true` and leave `VITE_PUBLIC_PORTFOLIO_API=false`. Use an isolated backend for preview mutations and uploads. Keep both flags unset or false on other deployments unless explicitly needed.
4. Verify the real HTTPS preview proxy before live activation. Check that the login cookie is host-only, Secure, HttpOnly, SameSite=Lax and scoped to `/`; login rotates the ID; logout clears it; idle expiry works; and no admin or API responses are shared by the CDN. Check that CSRF headers, JSON and multipart bodies, and API status codes survive the rewrites. Confirm pending users can only see the password-change screen and cannot list, upload, edit or reorder photos by API. Test publishing, hiding, ordering and media delivery with non-production data.
5. Provision the two production accounts in the approved human-operated session. Enable the admin switch in production once verified. Verify Lorena's sign-in, Marina's password change and sign-in, and both accounts' logout. Then verify the read-only production feed and image URLs for all 89 photographs before enabling `VITE_PUBLIC_PORTFOLIO_API=true` in a separate release. Rebuilding with that flag off restores the bundled gallery. The gallery reports an API failure when the flag is on so an outage cannot silently show unpublished or stale edits from the static catalogue.

## Portfolio workspace upgrade

Use an approved backup and a tested restore before upgrading an environment that still needs V1–V6. Apply pending migrations with the matching release JAR, the verified private database and the correct profile. Run this as a one-off non-web process with cleanup disabled.

```sh
java -jar target/backend-0.0.1-SNAPSHOT.jar \
  --spring.main.web-application-type=none \
  --spring.flyway.enabled=true --spring.flyway.target=6
```

Verify the Flyway history and the expected accounts and photo counts after migration. V5 adds the photo cover flag. V6 adds dedicated covers, trash timestamps, the category order table and a persistent media cleanup queue.

## Release and rollback for independent category orders

This release uses the existing V6 schema. Row `1` in `portfolio_category_order` retains the legacy shared order. Rows `2` and `3` are created on the first save for Home and Portfolio respectively. A page without a saved order inherits the legacy order if present. With an empty legacy table, the defaults are **Editorial → Retratos → Publicidade → Bastidores** on Home and **Publicidade → Bastidores → Editorial → Retratos** on Portfolio. The photo order within each category is managed separately.

1. Record the current healthy Railway and Vercel release IDs, the active feature flags, the successful Flyway version and the baseline public category orders. Verify a current database backup and its restore procedure. Leave `PORTFOLIO_CLEANUP_ENABLED=false`. Keep normal startup Flyway disabled and skip the migration command for this release.
2. Build and test both artifacts against isolated MySQL and verify the Vercel HTTPS proxy in preview. Check login, logout, CSRF, multipart forwarding, non-cacheable API responses, all three upload forms and the two order editors. Save distinct orders, refresh both public pages, cancel a draft and check the other editor retains its draft.
3. Pause category-order editing for the release window. Publish the backend first. Confirm `GET /api/public/portfolio/categories` returns `order`, `homeOrder`, `portfolioOrder` and `covers`. The old frontend continues to read `order`. Then publish the frontend with the existing production flags, including `VITE_ADMIN_ENABLED` and `VITE_PUBLIC_PORTFOLIO_API`. The new frontend can display the old API's order or defaults during rollback. Its scoped writes at `PUT /api/admin/category-orders/{page}` need the new backend and cannot update the legacy order.
4. Check the public Home and Portfolio in PT, EN, ES and CA, the admin in Portuguese, the session through the HTTPS proxy, and both category-order sections. Check backend and proxy logs for failures. Resume editing after the smoke checks.
5. To roll back, restore the previous frontend first and then the previous backend if needed. The old releases display the preserved shared order or their defaults. Leave the two saved rows in place so redeploying the new version restores those orders. Retain the API-backed gallery flag so managed visibility stays in effect. Use database restore only for a separate data-recovery incident, since a full restore can erase edits made after the backup.

## Trash and Cloudinary cleanup

Keep `PORTFOLIO_CLEANUP_ENABLED=false` until the validation and activation are approved. The job runs at startup and approximately hourly thereafter by default. It handles up to 100 expired rows and 100 due media entries per run. At 30 days, restore is blocked even if cleanup is disabled. An expired database row and its cleanup queue entry are processed in one transaction. The job checks all remaining photo and dedicated cover references, including hidden images and recoverable trash, before requesting Cloudinary deletion. Cloudinary failures are retried from the persistent queue, including after a restart. Bundled files stay in the frontend release assets.

### Activation after release approval

The isolated automated suite verified restore, expiry, reference protection, scheduler registration and retries with a simulated Cloudinary provider. A separate isolated run verified that the live scheduler removed an expired static database row and kept recent trash. **Real Cloudinary deletion will be verified on 11 January 2027**, after the normal retention window. No additional isolated Cloudinary deletion test or manual production deletion is planned for this release.

The last read-only inventory on 10 December 2026 found only these six trashed rows and an empty media queue. Each asset had zero other database references. The owner approved their automatic removal after expiry.

| Database ID | Photograph | Eligible from (UTC) | Cloudinary UUID under `marinarodriiphoto/portfolio/` |
| --- | --- | --- | --- |
| 91 | `fua_linkedin_profile-1.png` | 2027-01-08 12:02:14.422224 | `8db76a0f-0e05-4c5d-bb45-0423e448571b` |
| 97 | `QA-upload-…-9.9.jpg` | 2027-01-08 13:01:09.413455 | `e2afabd7-f10d-4681-bf66-c29d25994a1b` |
| 96 | `QA-upload-…-8.jpg` | 2027-01-08 13:01:10.359549 | `c5023217-fa12-44a0-9e96-c215329a81ef` |
| 95 | `QA-upload-…-5.jpg` | 2027-01-08 13:01:11.522659 | `28e2ca32-e1c7-48e3-87ca-f60fe541cd0e` |
| 94 | `QA-upload-…-4.jpg` | 2027-01-08 13:01:12.437979 | `6d7640bb-751f-40ae-a63c-7b5d07d017ee` |
| 93 | `QA-upload-…-1.jpg` | 2027-01-08 13:01:13.368331 | `7e89853a-43ef-47b7-8dde-57db14555189` |

1. Publish both artifacts and complete the production smoke checks with cleanup disabled. Record the current deployment IDs and verify the backup and restore procedure.
2. Immediately before activation, repeat the read-only inventory below. Review all trashed rows and media queue entries, including future eligibility and references. Obtain approval for any unexpected records before proceeding. Keep the recorded trash dates.
3. After the owner's activation approval, set `PORTFOLIO_CLEANUP_ENABLED=true` on the Railway production backend service and apply the variable change. Confirm that one replica is running the approved version with this flag. The first cycle runs at startup and subsequent cycles normally run about hourly. An item can remain visible in the trash until the first cycle after its expiry. The job applies the normal rule to the complete trash and media queue.
4. Set the flag to `false` and restart the service to pause future cycles if needed. A restart cannot recover rows or assets already removed.

Run this inventory using the verified production database in a read-only transaction.

```sql
SET SESSION time_zone = '+00:00';
START TRANSACTION READ ONLY;
SELECT p.id, p.original_filename, p.trashed_at,
       p.trashed_at + INTERVAL 30 DAY AS eligible_utc,
       p.cloudinary_public_id,
       (SELECT COUNT(*) FROM portfolio_photos r
        WHERE r.cloudinary_public_id = p.cloudinary_public_id AND r.id <> p.id) AS other_references
FROM portfolio_photos p
WHERE p.trashed_at IS NOT NULL
ORDER BY p.trashed_at, p.id;

SELECT q.public_id, q.eligible_at,
       (SELECT COUNT(*) FROM portfolio_photos r
        WHERE r.cloudinary_public_id = q.public_id) AS references_remaining
FROM portfolio_media_cleanup q
ORDER BY q.eligible_at, q.public_id;
ROLLBACK;
```

### 11 January 2027 verification

- **MySQL.** After the first successful scheduled cycle following the final eligibility time, query `portfolio_photos` by IDs `91, 93, 94, 95, 96, 97` and by the recorded public IDs. The expired rows should be absent. An entry still in `portfolio_media_cleanup` may be waiting for a retry. Check `eligible_at` and any remaining references in the inventory above.
- **Cloudinary.** In the production Media Library or authenticated Admin API, look up each exact recorded public ID with resource type `image` and delivery type `authenticated`. Confirm absence at the provider. A failed or cached delivery URL alone does not prove deletion. Spot-check published, hidden and shared media and known bundled assets.
- **Railway.** Confirm the approved service ran continuously across the cutoff. Filter logs for `Portfolio cleanup will retry` and the affected public ID. If Cloudinary fails or returns an unconfirmed result, the queue entry persists and becomes eligible again after approximately one hour, including after a restart. Confirm a later run by checking that the queue entry clears and the provider confirms absence. The routine emits no success log per deletion.

## First-time provisioning

Run this yourself in a non-recorded interactive terminal, using the known Railway SSH host key and the verified production backend. Replace the destination placeholder with the linked backend service's current Railway SSH destination.

```sh
ssh -t -o StrictHostKeyChecking=yes '<backend-instance-or-service-domain>@ssh.railway.com' \
  'cd /app && java -Dloader.main=com.marinarodriiphoto.backend.tools.ProvisionDevelopmentAdmins \
    -cp target/backend-0.0.1-SNAPSHOT.jar \
    org.springframework.boot.loader.launch.PropertiesLauncher --hosted'
```

The hosted tool verifies the authenticated schema, database account, successful migrations, and empty account table. Enter Marina's email first, then Lorena's. Enter and confirm a unique password for each account at the hidden prompts. Use a password manager to generate passwords of at least 12 characters and at most 72 UTF-8 bytes. Use a distinct temporary password for Marina. Type `PROVISION railway` only for the verified production schema. Never put credentials in command arguments, transcripts, environment files, screenshots or chat.

Share the temporary password privately with Marina using an approved password-manager share or an in-person handoff. She signs in at `/admin` and enters the temporary password again to choose her own. The backend allows session inspection, password change and logout during this step and denies portfolio management. A successful change revokes all sessions for that account, so she signs in again with the new password. Both admins then have the same permissions and can change their own password through **Alterar senha**.

## Account-specific reset

Verify the requester through a trusted channel and get approval for the specific account. Use the provisioning command with `--hosted-reset` in place of `--hosted`. Enter only the intended account's email and a fresh temporary password at the hidden prompts. Confirm with `RESET railway <account-email>` only after checking the schema and email. The reset changes one enabled account, revokes its sessions on subsequent requests, and requires another password change at next login. An unknown or disabled account is rejected. Deliver the temporary password privately as above and confirm sign-in after the recipient changes it.

## Operational limits

- Sessions and rate limits are in process. Keep one backend replica for this rollout. Restarts sign users out. The per-address limit may be shared behind the proxy; verify it before launch. A request already authorized and in progress when a credential changes can still finish.
- The admin uses passwords and has no MFA or self-service recovery. The temporary password remains usable for the restricted session until it is changed or administratively reset, so coordinate the handoff and first sign-in promptly.
- Keep the backend request-detail logging and API caching disabled. The upload UI reads the application limits from the authenticated backend for preflight validation. The production profile defaults to 10 MiB per file, matching the current Cloudinary account, and 21 MiB per multipart request. Vercel external rewrites have a documented 120-second origin response timeout. Verify the upload path with a 10 MiB photograph and multipart overhead in an isolated preview before advertising a numeric file-size limit in the admin.

## Local development

Start the backend from `backend/` using the ignored `.env`. Apply pending migrations through V6 once to a verified local schema using the non-web command above with the development profile and local credentials. Keep the migration disabled for subsequent normal startup. Vite shows the admin route in development, includes development sample controls, and proxies the APIs to loopback. Set `VITE_PUBLIC_PORTFOLIO_API=true` locally to test the API-backed gallery. Use `ADMIN_SESSION_COOKIE_SECURE=false` only if needed for local HTTP development.

## Recovery appendix for the bundled portfolio import

Use this procedure for an approved initial import or recovery of missing bundled photographs. The current production release already has the bundled import. The backend needs V1–V3 already applied to the intended hosted MySQL schema, with the existing `production` profile and `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` configured. Keep MySQL private. The importer reads only the bundled photo manifest, writes only `portfolio_photos`, and leaves any matching rows as they are. It runs directly from the JAR without starting Spring or Flyway.

### Prepare locally

From the repository root, generate and validate the manifest against the bundled originals and thumbnails. Keep the JSON outside the repository.

```sh
node frontend/scripts/preview-portfolio-import.js > /tmp/marina-portfolio-manifest.json
shasum -a 256 /tmp/marina-portfolio-manifest.json
```

Expect 89 photos, with 6 publicity, 6 events-bts, 51 editorial-artistic, and 26 portraits. This manifest contains no database export or test Cloudinary upload.

### Transfer to the Railway backend container

Use the backend service's public service domain or the **service instance ID**, plus an SSH key registered with Railway. Railway documents SFTP-backed OpenSSH `scp` for file transfers. On older OpenSSH clients that default to the legacy protocol, use `scp -s`. Use the same running instance for transfer and execution. Container files are temporary and may disappear on redeploy. [Railway SSH and SCP](https://docs.railway.com/cli/ssh)

On your local machine, replace the placeholder with the value for the intended backend instance:

```sh
RAILWAY_SSH_TARGET='<backend-domain-or-instance-id>@ssh.railway.com'
RAILWAY_IMPORT_DIR=$(ssh "$RAILWAY_SSH_TARGET" 'umask 077; mktemp -d /tmp/marina-portfolio.XXXXXX') &&
  test -n "$RAILWAY_IMPORT_DIR" &&
  scp /tmp/marina-portfolio-manifest.json "$RAILWAY_SSH_TARGET:$RAILWAY_IMPORT_DIR/manifest.json" &&
  ssh "$RAILWAY_SSH_TARGET" "sha256sum '$RAILWAY_IMPORT_DIR/manifest.json'"
```

Compare the remote SHA-256 with the local one before continuing. Use `ssh -t` for apply so Java has an interactive console for confirmation. The examples use Railpack's application directory `/app`. If the confirmed backend image uses a different working directory, use the directory containing the packaged `target/backend-0.0.1-SNAPSHOT.jar`.

### Dry run

From your local terminal, run the Java command inside the backend container:

```sh
ssh "$RAILWAY_SSH_TARGET" "cd /app && java \
  -Dloader.main=com.marinarodriiphoto.backend.tools.ImportHostedPortfolio \
  -cp target/backend-0.0.1-SNAPSHOT.jar \
  org.springframework.boot.loader.launch.PropertiesLauncher \
  --dry-run '$RAILWAY_IMPORT_DIR/manifest.json'"
```

Review the schema name and counts. An empty photo table should produce `Expected inserts: 89 | Skips: 0 | Conflicts: 0` and `No rows written.` The command uses a read-only transaction and verifies the authenticated schema and account, migration history, InnoDB, and the source-path unique index. If there are conflicts or unexpected counts, stop and investigate.

### Apply and verify

After approval to write to the verified hosted schema, run:

```sh
ssh -t "$RAILWAY_SSH_TARGET" "cd /app && java \
  -Dloader.main=com.marinarodriiphoto.backend.tools.ImportHostedPortfolio \
  -cp target/backend-0.0.1-SNAPSHOT.jar \
  org.springframework.boot.loader.launch.PropertiesLauncher \
  --apply '$RAILWAY_IMPORT_DIR/manifest.json'"
```

Apply repeats the preview. Type the exact `IMPORT <schema>` prompt only if the counts are expected. It locks and rechecks the plan in a serializable transaction before inserting the missing photos as published. If the plan changes, a conflict appears, or the database rejects the batch, the transaction rolls back.

Repeat the dry-run command. Expect `Expected inserts: 0 | Skips: 89 | Conflicts: 0` and `No rows written.` When ready, use the authenticated admin photo list to confirm the category counts and initial visibility. If the apply connection drops or the commit result is unclear, run dry-run to confirm the state before retrying.

Remove only the transferred JSON and its temporary directory after verification:

```sh
ssh "$RAILWAY_SSH_TARGET" "rm -- '$RAILWAY_IMPORT_DIR/manifest.json' && rmdir -- '$RAILWAY_IMPORT_DIR'"
```
