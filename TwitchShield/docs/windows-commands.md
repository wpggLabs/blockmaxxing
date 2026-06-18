# Windows PowerShell Commands

Run these commands from the repository root with Node.js 20 or newer.

```powershell
npm install
npm run lint
npm run test:unit
npm run test:integrity
npm run build:chromium
npm run build:firefox
npm run test:smoke:chromium
npm run test:firefox:lint
npm run pack:chromium
npm run pack:firefox
```

Generated unpacked extensions are under `build/`. ZIP archives are under `artifacts/`. Package scripts are Node-based and do not require Unix shell commands or a separate ZIP utility.
