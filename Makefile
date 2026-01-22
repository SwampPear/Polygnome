.PHONY: desktop desktop-frontend desktop-electron clean

# Config
FRONTEND_PORT ?= 3000

# Run ONLY the desktop app (frontend + electron)
desktop:
	@trap 'kill 0' INT TERM; \
	$(MAKE) desktop-frontend & \
	$(MAKE) desktop-electron & \
	wait

# Frontend (dev server)
desktop-frontend:
	cd apps/frontend && npm run dev

# Electron wrapper
desktop-electron:
	cd apps/desktop && npm run dev

# Cleanup helper
clean:
	pkill -f electron || true
	pkill -f "next dev" || true
