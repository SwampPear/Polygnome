<p align="center">
  <img alt="polygnome logo" src=".github/gradient.svg" style="width: 25%">   
</p>

<p align="center" style="height: 32px">
  <img align="middle" alt="license" src="https://img.shields.io/github/license/SwampPear/polygnome.svg">
  <img align="middle" alt="last commit" src="https://img.shields.io/github/last-commit/SwampPear/polygnome.svg">
  <img align="middle" style="height: 21px" alt="built with love <3" src="http://ForTheBadge.com/images/badges/built-with-love.svg">
</p>

# Polygnome

Polygnome is a desktop application building, running, and inspecting structured AI tasks inside a threaded chat
interface. At its core, the app lets users define tasks as explicit graphs, execute these graphs, and embed their
execution directly into conversation history.

<p align="center">
  <img alt="thread interface" src=".github/thread.png" style="width: 100%">   
</p>

## Routines
The Routine interface is a visual graph editor allowing for composition of prompts as nodes. Each routine must satisfy
basic structural guarantees, and once executed, the routine becomes immutable within the thread history.

<p align="center">
  <img alt="thread interface" src=".github/routine.png" style="width: 100%">   
</p>

## Try It Out

Prereqs:
- Node.js LTS and npm
- Go (required to run/build the local API)

Run
```bash
make desktop
```

NOTE: working on optimized production build system
