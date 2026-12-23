-- Separate migration: PostgreSQL cannot use an enum value in the transaction that adds it.
ALTER TYPE "Language" ADD VALUE IF NOT EXISTS 'typescript';
ALTER TYPE "DuelStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';
