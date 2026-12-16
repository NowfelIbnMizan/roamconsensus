-- Multi-city trips live in an unlisted destination per country (no city page of its own).
ALTER TABLE "Destination" ADD COLUMN "listed" BOOLEAN NOT NULL DEFAULT true;
