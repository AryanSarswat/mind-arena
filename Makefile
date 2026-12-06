# Mind Arena: common commands. Run `make` or `make help` to list them.

PORT ?= 8000
GAME ?=
ID ?=
TITLE ?=
SKILLS ?= deduction
SHOW ?=
SHOW_GAME ?=

.DEFAULT_GOAL := help
.PHONY: help serve open test lint catalog smoke smoke-setup check new-game daily

help: ## List available commands
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[33m%-12s\033[0m %s\n", $$1, $$2}'

serve: ## Serve the site locally at http://localhost:$(PORT)
	@echo "Mind Arena running at http://localhost:$(PORT)  (Ctrl+C to stop)"
	@python3 -m http.server $(PORT) --bind 127.0.0.1

open: ## Open index.html directly from disk (no server needed)
	@(command -v open >/dev/null && open index.html) || xdg-open index.html

test: ## Run generator tests (all games, or GAME=<id>)
	@node tests/run.js $(GAME)

lint: ## Syntax, registry/catalog consistency, plugin hygiene, whitespace
	@node scripts/lint.js

catalog: ## Regenerate catalog/README.md from catalog/catalog.json
	@node scripts/build-catalog.js

smoke-setup: ## Install Playwright + Chromium for the browser smoke test
	npm i --no-save playwright && npx playwright install chromium

smoke: ## Render every game/level in headless Chromium and fail on page errors
	@node tests/smoke.js

check: lint test ## Everything CI runs except the browser smoke test

new-game: ## Scaffold a game: make new-game ID=odd-coin-out TITLE="Odd Coin Out" SKILLS=deduction SHOW="..." SHOW_GAME="..."
	@test -n "$(ID)" -a -n "$(TITLE)" || (echo "usage: make new-game ID=<kebab-id> TITLE=\"<Title>\" [SKILLS=a,b] [SHOW=...] [SHOW_GAME=...]"; exit 1)
	@node scripts/new-game.js "$(ID)" "$(TITLE)" --skills "$(SKILLS)" $(if $(SHOW),--show "$(SHOW)") $(if $(SHOW_GAME),--game "$(SHOW_GAME)")

daily: ## Run the daily "add one game" task locally with the Claude CLI
	claude -p "Follow docs/DAILY_TASK.md exactly. Use the add-puzzle skill in .claude/skills." \
	  --allowedTools "Read,Write,Edit,Glob,Grep,WebSearch,WebFetch,Bash(node:*),Bash(make:*),Bash(ls:*),Bash(date:*),Bash(git status:*),Bash(git diff:*)"
