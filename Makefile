# Windows (make lanzado desde PowerShell o cmd): GNU make usaría cmd.exe y fallaría con `VAR=valor cmd`.
# Usamos el bash de Git for Windows: se antepone su bin al PATH (también evita el bash.exe de WSL) y
# .SHELLFLAGS hace que cada receta pase por bash (sin él, make lanza las órdenes simples con CreateProcess).
# Si Git no está en la ruta por defecto: make <objetivo> GIT_BIN="D:/ruta/Git/bin"
ifeq ($(OS),Windows_NT)
GIT_BIN ?= C:/Program Files/Git/bin
_space := $() $()
ifeq ($(wildcard $(subst $(_space),\ ,$(GIT_BIN))/bash.exe),)
$(error No encuentro bash.exe en "$(GIT_BIN)". Instala Git for Windows o indica la ruta: make <objetivo> GIT_BIN="D:/ruta/Git/bin")
endif
export PATH := $(GIT_BIN);$(PATH)
.SHELLFLAGS := -o pipefail -c
endif
SHELL := bash
# nysos-app: la PWA no necesita secretos. La API se proxifica en /api hacia http://localhost:3000.
.DEFAULT_GOAL := help
.PHONY: help install dev test lint typecheck check build preview api-types amplify-rules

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

amplify-rules: ## Amplify Hosting: proxy /api al VPS, fallback SPA y cookies hacia la API (APP_ID=d123...)
	@test -n "$(APP_ID)" || { echo "Uso: make amplify-rules APP_ID=<id de la app en Amplify>"; exit 2; }
	aws amplify update-app --app-id "$(APP_ID)" \
		--custom-rules file://amplify/custom-rules.json \
		--cache-config type=AMPLIFY_MANAGED \
		--query 'app.{id:appId,dominio:defaultDomain,cache:cacheConfig.type}'
