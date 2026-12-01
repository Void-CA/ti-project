.PHONY: setup install db-up db-deploy db-seed dev sim test build up down logs backup restore smoke format

setup: install db-up db-deploy db-seed
	@echo "Listo. Ejecuten 'make dev' y abran http://localhost:5173"

install:
	pnpm install
	pnpm build:packages

db-up:
	docker compose up -d db

db-deploy:
	pnpm db:deploy

db-seed:
	pnpm db:seed

dev:
	pnpm dev

sim:
	pnpm sim

test:
	pnpm test

build:
	pnpm build

up:
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f api web

backup:
	bash scripts/backup.sh

restore:
	bash scripts/restore.sh

smoke:
	node scripts/smoke.mjs

format:
	pnpm format
