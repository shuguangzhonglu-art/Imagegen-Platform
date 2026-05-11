#!/bin/sh
set -eu

mkdir -p /app/data /app/public/generated

npx prisma db push
npm run db:seed

exec npm run start
