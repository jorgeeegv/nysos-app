SHELL := bash
# nysos-app: la PWA no necesita secretos. La API se proxifica en /api hacia http://localhost:3000.
.DEFAULT_GOAL := help
.PHONY: help install dev test lint typecheck check build preview api-types

help: ## Lista los comandos
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  %-12s %s\n", $$1, $$2}'

install: ## Instala dependencias
	pnpm install

dev: ## PWA en http://localhost:5173 (también accesible desde el móvil en tu red local con --host)
	pnpm dev --host

test: ## Tests unitarios
	pnpm test

lint: ## oxlint
	pnpm lint

typecheck: ## TypeScript
	pnpm typecheck

check: lint typecheck test ## Lint + tipos + tests

build: ## Build de producción en dist/
	pnpm build

preview: build ## Sirve el build (para probar el service worker)
	pnpm preview --host

api-types: ## Regenera src/api/schema.d.ts desde ../nysos-api/openapi.json
	pnpm api:types
