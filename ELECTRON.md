# Bible App Electron Setup

## Quick Start

To run the Bible app in Electron development mode:

```bash
npm run electron:dev
```

This will start both the Next.js development server and the Electron app.

## Building for Production

To build the Electron app for distribution:

```bash
npm run electron:dist
```

This will create installers in the `dist/` folder.

## Icon Setup

The app currently uses `public/favicon.ico` as the icon. For better quality, you should:

1. Create a high-resolution icon (at least 512x512 pixels)
2. Save it as `public/icon.png` or `public/icon.ico`
3. Update the icon paths in `package.json` build configuration

## Database Files

The Bible database files in `src/bibles/sqlite/` will be automatically included in the Electron build and available to the app.

## Development vs Production Paths

- **Development**: Databases are loaded from `src/bibles/sqlite/`
- **Production**: Databases are bundled with the app in the resources folder

## Available Scripts

- `npm run electron:dev` - Start development mode (Next.js + Electron)
- `npm run electron:pack` - Package the app without creating installers
- `npm run electron:dist` - Create distributable installers
- `npm run build:electron` - Build Next.js for Electron (static export)

## Platform Support

The build configuration supports:
- **Windows**: NSIS installer
- **macOS**: DMG package
- **Linux**: AppImage

Builds are created for the current platform by default. For cross-platform builds, see electron-builder documentation.
