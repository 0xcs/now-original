# Chrome Web Store publishing

Release builds relevant changes on main, runs tests and bundled browser inference, and packages the extension before submitting a new manifest version for Google review. Documentation-only commits do not trigger releases.

## Authentication

GitHub obtains a short-lived Google access token through Workload Identity Federation. No service-account key, OAuth client secret, or refresh token is stored in GitHub or the extension.

- Project: now-original (618408526620).
- Pool/provider: github / github-actions.
- Service account: chrome-store-publisher@now-original.iam.gserviceaccount.com.
- Mappings: google.subject=assertion.sub and attribute.repository=assertion.repository.
- Provider condition requires owner ID 100878641, repository 0xcs/now-original, ref refs/heads/main, and workflow 0xcs/now-original/.github/workflows/release.yml@refs/heads/main.
- The repository principal has Workload Identity User on the service account. The service account has no project roles or keys and is linked to the Chrome Web Store publisher.

Repository Actions variables:

| Variable | Value |
| --- | --- |
| CWS_WORKLOAD_IDENTITY_PROVIDER | projects/618408526620/locations/global/workloadIdentityPools/github/providers/github-actions |
| CWS_SERVICE_ACCOUNT | chrome-store-publisher@now-original.iam.gserviceaccount.com |
| CWS_PUBLISHER_ID | d6c3f4de-e2ad-4393-907f-33a4f96817cc |
| CWS_ITEM_ID | gfnodaenjcpfjnkpeehpggcdnocdamih |
| CWS_PUBLISH_ENABLED | true to submit; false or absent to build only |

## Releasing

1. Match the version in `extension/manifest.json`, `package.json` and the root entries in `package-lock.json`. Keep the manifest summary in sync with [the listing](../store/listing.md).
2. If the visuals change, run `npm run store:brand` for the icons and promotional tile and `npm run store:screenshots` for the popup and playback previews. Inspect the images in `dist/store-screenshots/` and copy the five approved PNGs into [store/screenshots](../store/screenshots) in filename order. See [artwork setup](../store/brand).
3. For a listing change, save the draft in the Chrome Web Store Developer Dashboard **before** merging to `main`. Use the Description section of [store/listing.md](../store/listing.md), the [128 px icon](../extension/icons/icon128.png), the [small promo tile](../store/brand/promo-440x280.png) and the approved screenshots. The package supplies the title and summary. The workflow does not upload gallery images or edit the long description.
4. Push or merge the release to `main`. The [Release workflow](../.github/workflows/release.yml) runs tests, browser checks and packaging before authenticating and submitting the package with the saved draft. Releases run one at a time. The workflow never cancels an existing review.
5. Verify that the publish job submitted the intended version and check the dashboard’s Package page. The previous version stays public during review. A saved draft alone is not a submission.

A version already published or pending review is a no-op. A different pending, staged, or rejected submission stops before upload. Resolve that submission in the Developer Dashboard and rerun Release. Failed uploads never proceed to publish, and store warnings stop submission.

To check authentication without uploading or publishing, run Release manually on main with status_only checked. The build still runs, followed by one authenticated status request. API errors omit response bodies and credentials from logs.

The first store item must be uploaded manually, but automation can be configured while review is pending. This setup adds no runtime server to the extension. Google approval is still required for updates.

Unpacked installs do not update from GitHub or the store. Reload reads the originally selected local directory. Use one stable folder during development. After store approval, install from the listing and disable/remove the unpacked copy to avoid duplicate filters. Settings are not automatically shared between their extension IDs.

Official references: [Chrome Web Store API](https://developer.chrome.com/docs/webstore/api), [service accounts](https://developer.chrome.com/docs/webstore/service-accounts), [GitHub Google authentication](https://github.com/google-github-actions/auth).
