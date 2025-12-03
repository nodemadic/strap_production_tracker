-- Story 6.0.2: AWS Cognito Authentication Migration
-- Add cognitoSub field to users table and remove passwordHash

-- Add cognito_sub column
ALTER TABLE "users" ADD COLUMN "cognito_sub" TEXT;

-- Create unique index on cognito_sub
CREATE UNIQUE INDEX "users_cognito_sub_key" ON "users"("cognito_sub");

-- Drop password_hash column (Cognito handles all password management)
ALTER TABLE "users" DROP COLUMN "password_hash";
