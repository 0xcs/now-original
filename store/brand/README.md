# Now Original artwork

The **Crimson Orbit** theme uses a folded N and a glowing horizon. The popup loads [mark.svg](../../extension/mark.svg) directly. The same vector supplies the transparent [store icon](../../extension/icons/icon128.png), the 16, 32 and 48 pixel toolbar icons, and the [440×280 promotional tile](promo-440x280.png).

After `npm ci`, run `npx playwright install chromium` or set `SLOPLATCH_BROWSER` to the path of an installed Chromium browser. Run `npm run store:brand` from the repository root to export the PNGs locally. The store icon is also packaged with the extension. The promotional tile is uploaded separately.

## Original red icon through v0.2.14

Created in Adobe Photoshop. The red NO band is a prohibition mark and the initials of Now Original; the underlying AI lettering describes the filtered content.

- `now-original-icon.psd`: layered 1024-pixel master with editable type.
- `now-original-icon-1024.png`: transparent full-resolution artwork.

The older Photoshop scripts are retained for the original design. Running the legacy export overwrites the current icon sizes.
