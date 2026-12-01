# Store publishing plan

Create the GitHub repository after voice-model validation, as requested. No remote or store publication has been configured yet.

1. Create the first item manually in the Chrome Web Store Developer Dashboard. Prepare the listing, icons/screenshots, privacy policy and permission explanations, and complete developer-account requirements.
2. Enable Chrome Web Store API v2 and configure authorized publisher authentication. V2 supports service accounts. Store credentials in GitHub secrets, never extension files; use repository variables for publisher/item IDs.
3. On a version bump merged to main, run npm ci, regression checks, vendor the pinned model/runtime, verify hashes/licenses, run browser integration checks, and ZIP extension/ with manifest.json at ZIP root.
4. Upload through the v2 upload endpoint, check upload status, then call publish. Serialize releases to avoid competing submissions. A failed test, upload or validation must stop publishing.
5. Publishing submits the update for Google review; a push to main is not immediate availability. The store version must increase for each update. No-op documentation commits should not submit a release.

Official references:
- https://developer.chrome.com/docs/webstore/api
- https://developer.chrome.com/docs/webstore/using-api

This is a setup plan, not an enabled deployment workflow. Connect the actual publisher/item and credentials after the first listing exists and the model passes validation.

## Prepared automation

The Release workflow builds on main when extension/manifest.json changes, and can be run manually. Tests and bundled browser inference must pass before packaging. Artifact upload works without store credentials. Store submission is disabled until repository variable CWS_PUBLISH_ENABLED=true is set.

After the first store item exists, set repository variables CWS_PUBLISHER_ID and CWS_ITEM_ID. Configure GitHub secrets CWS_CLIENT_ID, CWS_CLIENT_SECRET and CWS_REFRESH_TOKEN using the publisher's OAuth credentials with the chromewebstore scope. Never paste secrets into chat or commit them. The script uploads through API v2, polls upload completion, then submits for review. It skips a version already published/submitted. This authenticated path has not been run yet.

Unpacked installs do not update from GitHub or the store. Reload reads the originally selected local directory. Use one stable source folder during development. Once the store version is approved, install it from its listing and disable/remove the unpacked copy to avoid duplicate filters; settings are not automatically shared between their extension IDs.
