-- AlterTable
ALTER TABLE "users" ADD COLUMN     "daily_streak" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "last_daily_claim_at" TIMESTAMP(3),
ADD COLUMN     "onboarding_reward_claimed" BOOLEAN NOT NULL DEFAULT false;
