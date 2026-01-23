.PHONY: desktop desktop-install desktop-frontend desktop-api desktop-electron clean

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
