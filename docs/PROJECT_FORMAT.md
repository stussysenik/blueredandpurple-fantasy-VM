# BitWeaver project format

BitWeaver projects use the `.bwproj` extension. A project is a portable JSON bundle designed to be understandable without the application.

```json
{
  "format": "bitweaver-project",
  "formatVersion": 1,
  "id": "uuid",
  "title": "pond",
  "description": "A quiet place",
  "template": "plasma",
  "updatedAt": "2026-08-17T00:00:00.000Z",
  "cartridge": {
    "meta": { "name": "pond", "author": "maker", "version": "1.0.0", "description": "A quiet place" },
    "source": "...Fennel source..."
  },
  "settings": { "crt": true, "sound": true }
}
```

Version 1 intentionally keeps the bundle small: one cartridge, metadata, and playback settings. Future versions can add `scenes`, `assets`, `entities`, `audio`, and `publishing` without changing the double-click contract. Unknown fields should be ignored by readers.

The browser currently exports and imports `.bwproj` files. A native desktop wrapper or file-handler PWA can register the extension later and open the same format directly.

