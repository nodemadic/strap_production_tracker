/*
  Warnings:

  - You are about to drop the column `user_id` on the `saved_searches` table. All the data in the column will be lost.
  - The primary key for the `users` table will be changed. If it partially fails, the table could be left without primary key constraint.
  - You are about to drop the column `id` on the `users` table. All the data in the column will be lost.
  - You are about to drop the column `password_hash` on the `users` table. All the data in the column will be lost.
  - Added the required column `username` to the `saved_searches` table without a default value. This is not possible if the table is not empty.
  - Added the required column `username` to the `users` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_saved_searches" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    CONSTRAINT "saved_searches_username_fkey" FOREIGN KEY ("username") REFERENCES "users" ("username") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_saved_searches" ("created_at", "filters", "id", "name", "updated_at") SELECT "created_at", "filters", "id", "name", "updated_at" FROM "saved_searches";
DROP TABLE "saved_searches";
ALTER TABLE "new_saved_searches" RENAME TO "saved_searches";
CREATE INDEX "saved_searches_username_idx" ON "saved_searches"("username");
CREATE UNIQUE INDEX "saved_searches_username_name_key" ON "saved_searches"("username", "name");
CREATE TABLE "new_users" (
    "username" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT,
    "name" TEXT,
    "role" TEXT NOT NULL DEFAULT 'Technician',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "preferences" JSONB,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" DATETIME NOT NULL,
    "last_login_at" DATETIME
);
INSERT INTO "new_users" ("created_at", "email", "is_active", "last_login_at", "name", "preferences", "role", "updated_at") SELECT "created_at", "email", "is_active", "last_login_at", "name", "preferences", "role", "updated_at" FROM "users";
DROP TABLE "users";
ALTER TABLE "new_users" RENAME TO "users";
CREATE INDEX "users_role_is_active_idx" ON "users"("role", "is_active");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
