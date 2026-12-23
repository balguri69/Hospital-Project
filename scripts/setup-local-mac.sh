#!/usr/bin/env bash
set -euo pipefail

export PATH="$(brew --prefix)/opt/postgresql@17/bin:$PATH"

brew services start postgresql@17 >/dev/null
for _ in {1..30}; do
  pg_isready >/dev/null 2>&1 && break
  sleep 1
done
pg_isready

ENV_FILE="apps/api/.env"
GENERATED_ADMIN_PASSWORD=""

if [[ -f "$ENV_FILE" ]] && ! grep -Eq 'change_me|change-this-password|development-only' "$ENV_FILE"; then
  DATABASE_URL="$(grep '^DATABASE_URL=' "$ENV_FILE" | head -1 | cut -d= -f2- | tr -d '"')"
  DB_PASSWORD="$(printf '%s' "$DATABASE_URL" | sed -E 's#^postgresql://[^:]+:([^@]+)@.*#\1#')"
  echo "Using existing apps/api/.env"
else
  DB_PASSWORD="$(openssl rand -hex 24)"
  JWT_SECRET="$(openssl rand -hex 48)"
  GENERATED_ADMIN_PASSWORD="$(openssl rand -base64 18 | tr -d '\n')"
  cat > "$ENV_FILE" <<ENVEOF
DATABASE_URL="postgresql://hospital_user:${DB_PASSWORD}@localhost:5432/hospital_project?schema=public"
API_PORT=4000
JWT_SECRET="${JWT_SECRET}"
COOKIE_SECURE=false
SEED_ADMIN_USERNAME="admin"
SEED_ADMIN_PASSWORD="${GENERATED_ADMIN_PASSWORD}"
SEED_ADMIN_NAME="Hospital Administrator"
ENVEOF
  chmod 600 "$ENV_FILE"
  echo "Created apps/api/.env with generated local secrets"
fi

# Local demo staff accounts for testing role-based dashboards.
# Passwords are generated into the private .env file, never into GitHub.
ensure_env_secret() {
  local key="$1"
  if ! grep -q "^${key}=" "$ENV_FILE"; then
    printf '%s="%s"\n' "$key" "$(openssl rand -base64 18 | tr -d '\n')" >> "$ENV_FILE"
  fi
}
if ! grep -q '^SEED_DEMO_STAFF=' "$ENV_FILE"; then
  printf 'SEED_DEMO_STAFF="true"\n' >> "$ENV_FILE"
fi
ensure_env_secret SEED_RECEPTION_PASSWORD
ensure_env_secret SEED_DOCTOR_PASSWORD
ensure_env_secret SEED_LAB_PASSWORD
ensure_env_secret SEED_PHARMACY_PASSWORD
ensure_env_secret SEED_MANAGEMENT_PASSWORD
chmod 600 "$ENV_FILE"

psql -d postgres -v ON_ERROR_STOP=1 -c "DO \$\$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'hospital_user') THEN CREATE ROLE hospital_user LOGIN CREATEDB PASSWORD '${DB_PASSWORD}'; ELSE ALTER ROLE hospital_user WITH LOGIN CREATEDB PASSWORD '${DB_PASSWORD}'; END IF; END \$\$;" >/dev/null

if [[ "$(psql -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = 'hospital_project'")" != "1" ]]; then
  createdb -O hospital_user hospital_project
fi

npm run db:generate
(cd apps/api && npx prisma migrate dev --name hospital_schema)
npm run db:seed

echo
echo "Local database setup complete."
echo "Admin username: admin"
echo "Demo staff usernames: reception, doctor, lab, pharmacy, management"
echo "Demo passwords are stored in apps/api/.env. See Section 6 of COMMANDS_TO_RUN.txt."
if [[ -n "$GENERATED_ADMIN_PASSWORD" ]]; then
  echo "Admin password: $GENERATED_ADMIN_PASSWORD"
  echo "Save this password now. It is also stored in apps/api/.env."
fi
echo "Next command: npm run dev"
echo "Then open: http://localhost:5173"
