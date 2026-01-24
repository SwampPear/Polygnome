.PHONY: desktop desktop-install desktop-frontend desktop-api desktop-electron clean install desktop-dev desktop-build desktop-dist desktop-clean help

# Config
FRONTEND_HOST ?= 127.0.0.1
FRONTEND_PORT ?= 3001
WEB_DEV_URL ?= http://$(FRONTEND_HOST):$(FRONTEND_PORT)

# Run ONLY the desktop app (frontend + electron)
desktop:
	@trap 'kill 0' INT TERM; \
	$(MAKE) desktop-api & \
	$(MAKE) desktop-frontend & \
	ELECTRON_DEV=1 WEB_DEV_URL=$(WEB_DEV_URL) $(MAKE) desktop-electron & \
	wait

# Install deps for the repo (frontend + desktop)
install:
	cd apps/frontend && npm install
	cd apps/desktop && npm install

# Desktop dev (Next dev server + Electron)
desktop-dev:
	@trap 'kill 0' INT TERM; \
	(cd apps/frontend && npm run dev) & \
	( \
		if command -v curl >/dev/null 2>&1; then \
			until curl -sf $(WEB_DEV_URL) >/dev/null; do sleep 0.25; done; \
		fi; \
		cd apps/desktop && WEB_DEV_URL=$(WEB_DEV_URL) npm run dev; \
	) & \
	wait

# Build production assets for desktop
desktop-build:
	cd apps/frontend && npm run build
	cd apps/api && npm run build
	cd apps/desktop && npm run build

# Package desktop app (electron-builder)
desktop-dist:
	cd apps/desktop && npm run dist

# Remove desktop build artifacts
desktop-clean:
	rm -rf apps/frontend/.next apps/frontend/out apps/desktop/dist

# Install deps for both apps
desktop-install:
	cd apps/frontend && npm install
	cd apps/desktop && npm install

# Frontend (dev server)
desktop-frontend:
	cd apps/frontend && npm run dev

# API (local dev server)
desktop-api:
	cd apps/api && npm run dev

# Electron wrapper
desktop-electron:
	cd apps/desktop && npm run dev

# Cleanup helper
clean:
	pkill -f electron || true
	pkill -f "next dev" || true

# Target list
help:
	@printf "%-18s %s\n" "install" "Install frontend + desktop deps"
	@printf "%-18s %s\n" "desktop-dev" "Run Next dev server + Electron"
	@printf "%-18s %s\n" "desktop-build" "Build frontend, API binary, and desktop app"
	@printf "%-18s %s\n" "desktop-dist" "Package desktop app with electron-builder"
	@printf "%-18s %s\n" "desktop-clean" "Remove desktop build artifacts"
