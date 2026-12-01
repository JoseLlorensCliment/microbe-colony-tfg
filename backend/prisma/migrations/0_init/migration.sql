-- CreateEnum
CREATE TYPE "Rarity" AS ENUM ('COMMON', 'RARE', 'EPIC', 'LEGENDARY');

-- CreateEnum
CREATE TYPE "DiseaseType" AS ENUM ('VIRAL', 'BACTERIAL', 'FUNGAL');

-- CreateEnum
CREATE TYPE "ItemType" AS ENUM ('WEAPON', 'ARMOR', 'ACCESSORY');

-- CreateEnum
CREATE TYPE "BuildingType" AS ENUM ('INFIRMARY', 'BIO_EXTRACTOR', 'TRAINING_DOJO', 'COMMAND_POST');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "coins" INTEGER NOT NULL DEFAULT 1000,
    "gems" INTEGER NOT NULL DEFAULT 100,
    "camp_resources" INTEGER NOT NULL DEFAULT 50,
    "food_heals" INTEGER NOT NULL DEFAULT 5,
    "exp_boosters" INTEGER NOT NULL DEFAULT 2,
    "free_packs" INTEGER NOT NULL DEFAULT 0,
    "has_starter_chosen" BOOLEAN NOT NULL DEFAULT false,
    "pity_counter" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "characters_catalog" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rarity" "Rarity" NOT NULL,
    "disease_type" "DiseaseType" NOT NULL DEFAULT 'VIRAL',
    "description" TEXT,
    "weight" INTEGER NOT NULL DEFAULT 100,
    "base_attack" INTEGER NOT NULL,
    "base_defense" INTEGER NOT NULL,
    "base_speed" INTEGER NOT NULL,
    "max_hp" INTEGER NOT NULL DEFAULT 100,
    "is_starter_option" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "characters_catalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_inventory" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "character_id" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "experience" INTEGER NOT NULL DEFAULT 0,
    "current_hp" INTEGER NOT NULL DEFAULT 100,
    "max_hp" INTEGER NOT NULL DEFAULT 100,
    "exp_multiplier_next_mission" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "duplicates" INTEGER NOT NULL DEFAULT 0,
    "is_busy" BOOLEAN NOT NULL DEFAULT false,
    "seed" TEXT NOT NULL,
    "obtained_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_inventory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "worlds" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "disease_type" "DiseaseType" NOT NULL,
    "order" INTEGER NOT NULL,
    "map_key" TEXT NOT NULL DEFAULT '',
    "is_secret" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "worlds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "missions" (
    "id" TEXT NOT NULL,
    "world_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL DEFAULT 1,
    "difficulty" TEXT NOT NULL,
    "enemy_name" TEXT NOT NULL DEFAULT 'Entidad Patógena',
    "enemy_disease_type" "DiseaseType" NOT NULL DEFAULT 'VIRAL',
    "enemy_hp" INTEGER NOT NULL DEFAULT 100,
    "enemy_attack" INTEGER NOT NULL DEFAULT 30,
    "enemy_defense" INTEGER NOT NULL DEFAULT 20,
    "enemy_speed" INTEGER NOT NULL DEFAULT 30,
    "duration_seconds" INTEGER NOT NULL,
    "reward_coins" INTEGER NOT NULL,
    "reward_gems" INTEGER NOT NULL DEFAULT 0,
    "reward_resources" INTEGER NOT NULL DEFAULT 0,
    "reward_food" INTEGER NOT NULL DEFAULT 1,
    "reward_exp" INTEGER NOT NULL DEFAULT 40,
    "is_boss" BOOLEAN NOT NULL DEFAULT false,
    "region_key" TEXT NOT NULL DEFAULT '',
    "map_x" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "map_y" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "links" TEXT NOT NULL DEFAULT '[]',
    "is_entry" BOOLEAN NOT NULL DEFAULT false,
    "personality" TEXT NOT NULL DEFAULT 'calculating',
    "boss_skill" TEXT NOT NULL DEFAULT 'none',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "missions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_world_progress" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "world_id" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "current_mission_order" INTEGER NOT NULL DEFAULT 1,
    "unlocked" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_world_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_mission_progress" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "mission_id" TEXT NOT NULL,
    "infected_by" TEXT NOT NULL DEFAULT 'VIRAL',
    "best_rounds" INTEGER,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_mission_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "active_expeditions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "mission_id" TEXT NOT NULL,
    "assigned_unit_id" TEXT,
    "unit_ids" TEXT NOT NULL DEFAULT '',
    "start_time" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "end_time" TIMESTAMP(3) NOT NULL,
    "claimed" BOOLEAN NOT NULL DEFAULT false,
    "was_victory" BOOLEAN,
    "battle_log" TEXT,
    "claimed_rewards" TEXT,

    CONSTRAINT "active_expeditions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tactical_battles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "mission_id" TEXT NOT NULL,
    "unit_ids" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "state" TEXT NOT NULL,
    "result" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tactical_battles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "items_catalog" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "ItemType" NOT NULL DEFAULT 'WEAPON',
    "rarity" "Rarity" NOT NULL DEFAULT 'COMMON',
    "bonus_attack" INTEGER NOT NULL DEFAULT 0,
    "bonus_defense" INTEGER NOT NULL DEFAULT 0,
    "bonus_hp" INTEGER NOT NULL DEFAULT 0,
    "price_coins" INTEGER NOT NULL DEFAULT 300,
    "price_resources" INTEGER NOT NULL DEFAULT 40,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "items_catalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_items" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "item_id" TEXT NOT NULL,
    "equipped_to_unit_id" TEXT,
    "obtained_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "buildings_catalog" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "BuildingType" NOT NULL,
    "description" TEXT NOT NULL,
    "base_cost_resources" INTEGER NOT NULL,
    "base_cost_coins" INTEGER NOT NULL,
    "max_level" INTEGER NOT NULL DEFAULT 10,

    CONSTRAINT "buildings_catalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_buildings" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "building_id" TEXT NOT NULL,
    "level" INTEGER NOT NULL DEFAULT 1,
    "last_collected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_buildings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "sender" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chat_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "characters_catalog_name_key" ON "characters_catalog"("name");

-- CreateIndex
CREATE UNIQUE INDEX "worlds_name_key" ON "worlds"("name");

-- CreateIndex
CREATE UNIQUE INDEX "worlds_order_key" ON "worlds"("order");

-- CreateIndex
CREATE UNIQUE INDEX "user_world_progress_user_id_world_id_key" ON "user_world_progress"("user_id", "world_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_mission_progress_user_id_mission_id_key" ON "user_mission_progress"("user_id", "mission_id");

-- CreateIndex
CREATE INDEX "tactical_battles_user_id_status_idx" ON "tactical_battles"("user_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "items_catalog_name_key" ON "items_catalog"("name");

-- CreateIndex
CREATE UNIQUE INDEX "buildings_catalog_name_key" ON "buildings_catalog"("name");

-- CreateIndex
CREATE UNIQUE INDEX "buildings_catalog_type_key" ON "buildings_catalog"("type");

-- CreateIndex
CREATE UNIQUE INDEX "user_buildings_user_id_building_id_key" ON "user_buildings"("user_id", "building_id");

-- AddForeignKey
ALTER TABLE "user_inventory" ADD CONSTRAINT "user_inventory_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_inventory" ADD CONSTRAINT "user_inventory_character_id_fkey" FOREIGN KEY ("character_id") REFERENCES "characters_catalog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "missions" ADD CONSTRAINT "missions_world_id_fkey" FOREIGN KEY ("world_id") REFERENCES "worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_world_progress" ADD CONSTRAINT "user_world_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_world_progress" ADD CONSTRAINT "user_world_progress_world_id_fkey" FOREIGN KEY ("world_id") REFERENCES "worlds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_mission_progress" ADD CONSTRAINT "user_mission_progress_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_mission_progress" ADD CONSTRAINT "user_mission_progress_mission_id_fkey" FOREIGN KEY ("mission_id") REFERENCES "missions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "active_expeditions" ADD CONSTRAINT "active_expeditions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "active_expeditions" ADD CONSTRAINT "active_expeditions_mission_id_fkey" FOREIGN KEY ("mission_id") REFERENCES "missions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tactical_battles" ADD CONSTRAINT "tactical_battles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tactical_battles" ADD CONSTRAINT "tactical_battles_mission_id_fkey" FOREIGN KEY ("mission_id") REFERENCES "missions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_items" ADD CONSTRAINT "user_items_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_items" ADD CONSTRAINT "user_items_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items_catalog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_items" ADD CONSTRAINT "user_items_equipped_to_unit_id_fkey" FOREIGN KEY ("equipped_to_unit_id") REFERENCES "user_inventory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_buildings" ADD CONSTRAINT "user_buildings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_buildings" ADD CONSTRAINT "user_buildings_building_id_fkey" FOREIGN KEY ("building_id") REFERENCES "buildings_catalog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "user_inventory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

