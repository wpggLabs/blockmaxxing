# Windows Development & Packaging Commands

This guide outlines exactly how to build, run, test, and pack TwitchShield extensions on Windows systems.

---

## 1. Prerequisites Setup

Ensure you have Node.js (v18+) installed. Open **PowerShell** or **Command Prompt** at the root of the project.

```cmd
:: Verifying Node and NPM options
node --version
npm --version
```

---

## 2. Command Reference Sheet

| Objective | Command (CMD / PowerShell / Bash) | Notes / Outputs |
| :--- | :--- | :--- |
| **Install Project Dependencies** | `npm install` | Restores typescript, esbuild, and developer utilities |
| **Development Watching Build** | `npm run extension:dev` | Watches and complies typescript to local JS files of both extensions |
| **Build Production Packages** | `npm run extension:build` | Bundles and structures fully independent output folders for side-loading |
| **Run Unit Tests** | `npm test` | Executes mock playback simulations and rule filter verifications |
| **Launch Lint Scans** | `npm run lint` | Ensures TypeScript strict models are perfectly aligned |
| **Package Chromium Zip** | `npm run pack:chromium` | Outputs ready-to-upload `twitchshield-chromium.zip` inside `build/` |
| **Package Firefox Zip** | `npm run pack:firefox` | Outputs ready-to-upload `twitchshield-firefox.zip` inside `build/` |

---

## 3. Step-by-Step Production Zip Packaging

For manual release upload to developers panels, execute these shell sequences:

```cmd
:: Step A: Run strict TS typing check
npm run lint

:: Step B: Compile final standalone JS files
npm run extension:build

:: Step C: Test core loops
npm test

:: Step D: Compile distributable zips
npm run pack:chromium
npm run pack:firefox
```
Zip files will appear structured inside:
`./TwitchShield/build/`
