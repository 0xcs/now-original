# Now Original icon

Created in Adobe Photoshop. The red NO band is a prohibition mark and the initials of Now Original; the underlying AI lettering describes the filtered content.

- `now-original-icon.psd`: layered 1024-pixel master with editable type.
- `now-original-icon-1024.png`: transparent full-resolution artwork.
- `../../extension/icons/icon{16,32,48,128}.png`: exported extension assets.

Run `scripts/photoshop-icon.jsx` through Photoshop's File > Scripts > Browse to recreate the master, then `scripts/photoshop-export-icons.jsx` to export the final sizes. The export applies an explicit circular transparency mask after downsampling.
