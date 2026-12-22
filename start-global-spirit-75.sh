#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Το Node.js δεν είναι εγκατεστημένο."
  echo "Κατέβασέ το από https://nodejs.org/ και ξανατρέξε αυτό το αρχείο."
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Εγκατάσταση εξαρτήσεων για το Global Spirit 75..."
  npm install
fi

echo "Εκκίνηση Global Spirit 75 στο http://localhost:3000 ..."
(sleep 2 && (open "http://localhost:3000" 2>/dev/null || xdg-open "http://localhost:3000" 2>/dev/null || true)) &
npm run dev
