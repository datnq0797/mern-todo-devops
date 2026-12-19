#!/usr/bin/env bash
# Chay TREN VPS. Dung chung cho GitHub Actions, Jenkins va Ansible.
#   ./deploy.sh <image_tag>
set -euo pipefail
APP_DIR="${APP_DIR:-/opt/todo-app}"
TAG="${1:-latest}"
cd "$APP_DIR"

if [ ! -f .env ]; then
  echo "Thieu $APP_DIR/.env (hay chay Ansible playbook truoc)"; exit 1
fi

# Cap nhat IMAGE_TAG trong .env
if grep -q '^IMAGE_TAG=' .env; then
  sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=${TAG}/" .env
else
  echo "IMAGE_TAG=${TAG}" >> .env
fi

if [ "${SKIP_PULL:-0}" != "1" ]; then
  echo ">> Pull image tag ${TAG}"
  docker compose pull backend frontend
fi
echo ">> Khoi dong lai stack"
docker compose up -d --remove-orphans --no-build
# Prometheus doc lai config neu co thay doi
curl -fsS -X POST http://localhost:9090/-/reload >/dev/null 2>&1 || true
docker image prune -f >/dev/null

echo ">> Kiem tra health"
for i in $(seq 1 20); do
  if curl -fsS http://localhost/api/health >/dev/null; then
    echo "Deploy OK - tag ${TAG}"; docker compose ps; exit 0
  fi
  sleep 3
done
echo "Health check that bai"; docker compose logs --tail=50 backend; exit 1
