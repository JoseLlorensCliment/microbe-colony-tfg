# Modelo de datos

> Documento generado automáticamente a partir de `backend/prisma/schema.prisma` con `npm run docs:er`.
> No lo edites a mano: un test comprueba que está sincronizado con el esquema.

## Diagrama entidad-relación

```mermaid
erDiagram
  User ||--o{ UserInventory : "user"
  CharacterCatalog ||--o{ UserInventory : "character"
  World |o--o{ Mission : "world"
  User ||--o{ UserWorldProgress : "user"
  World ||--o{ UserWorldProgress : "world"
  User ||--o{ UserMissionProgress : "user"
  Mission ||--o{ UserMissionProgress : "mission"
  User ||--o{ ActiveExpedition : "user"
  Mission ||--o{ ActiveExpedition : "mission"
  User ||--o{ TacticalBattle : "user"
  Mission ||--o{ TacticalBattle : "mission"
  User ||--o{ UserItem : "user"
  ItemCatalog ||--o{ UserItem : "item"
  UserInventory |o--o{ UserItem : "equippedToUnit"
  User ||--o{ UserBuilding : "user"
  BuildingCatalog ||--o{ UserBuilding : "building"
  User ||--o{ ChatMessage : "user"
  UserInventory ||--o{ ChatMessage : "unit"
  User {
    string id PK
    string username UK
    string passwordHash "password_hash"
    int coins
    int gems
    int campResources "camp_resources"
    int foodHeals "food_heals"
    int expBoosters "exp_boosters"
    int freePacks "free_packs"
    boolean hasStarterChosen "has_starter_chosen"
    int pityCounter "pity_counter"
    datetime lastDailyClaimAt "last_daily_claim_at"
    int dailyStreak "daily_streak"
    boolean onboardingRewardClaimed "onboarding_reward_claimed"
    datetime createdAt "created_at"
    datetime updatedAt "updated_at"
  }
  CharacterCatalog {
    string id PK
    string name UK
    Rarity rarity
    DiseaseType diseaseType "disease_type"
    string description
    int weight
    int baseAttack "base_attack"
    int baseDefense "base_defense"
    int baseSpeed "base_speed"
    int maxHp "max_hp"
    boolean isStarterOption "is_starter_option"
    datetime createdAt "created_at"
  }
  UserInventory {
    string id PK
    string userId FK "user_id"
    string characterId FK "character_id"
    int level
    int experience
    int currentHp "current_hp"
    int maxHp "max_hp"
    float expMultiplierNextMission "exp_multiplier_next_mission"
    int duplicates
    int stars
    boolean isBusy "is_busy"
    string seed
    datetime obtainedAt "obtained_at"
  }
  World {
    string id PK
    string name UK
    string description
    DiseaseType diseaseType "disease_type"
    int order UK
    string mapKey "map_key"
    boolean isSecret "is_secret"
  }
  Mission {
    string id PK
    string worldId FK "world_id"
    string title
    string description
    int order
    string difficulty
    string enemyName "enemy_name"
    DiseaseType enemyDiseaseType "enemy_disease_type"
    int enemyHp "enemy_hp"
    int enemyAttack "enemy_attack"
    int enemyDefense "enemy_defense"
    int enemySpeed "enemy_speed"
    int durationSeconds "duration_seconds"
    int rewardCoins "reward_coins"
    int rewardGems "reward_gems"
    int rewardResources "reward_resources"
    int rewardFood "reward_food"
    int rewardExp "reward_exp"
    boolean isBoss "is_boss"
    string regionKey "region_key"
    float mapX "map_x"
    float mapY "map_y"
    string links
    boolean isEntry "is_entry"
    string personality
    string bossSkill "boss_skill"
    datetime createdAt "created_at"
  }
  UserWorldProgress {
    string id PK
    string userId FK "user_id"
    string worldId FK "world_id"
    boolean completed
    int currentMissionOrder "current_mission_order"
    boolean unlocked
    datetime updatedAt "updated_at"
  }
  UserMissionProgress {
    string id PK
    string userId FK "user_id"
    string missionId FK "mission_id"
    string infectedBy "infected_by"
    int bestRounds "best_rounds"
    datetime completedAt "completed_at"
  }
  ActiveExpedition {
    string id PK
    string userId FK "user_id"
    string missionId FK "mission_id"
    string assignedUnitId "assigned_unit_id"
    string unitIds "unit_ids"
    datetime startTime "start_time"
    datetime endTime "end_time"
    boolean claimed
    boolean wasVictory "was_victory"
    string battleLog "battle_log"
    string claimedRewards "claimed_rewards"
  }
  TacticalBattle {
    string id PK
    string userId FK "user_id"
    string missionId FK "mission_id"
    string unitIds "unit_ids"
    string status
    string state
    string result
    datetime createdAt "created_at"
    datetime updatedAt "updated_at"
  }
  ItemCatalog {
    string id PK
    string name UK
    ItemType type
    Rarity rarity
    int bonusAttack "bonus_attack"
    int bonusDefense "bonus_defense"
    int bonusHp "bonus_hp"
    int priceCoins "price_coins"
    int priceResources "price_resources"
    string description
    datetime createdAt "created_at"
  }
  UserItem {
    string id PK
    string userId FK "user_id"
    string itemId FK "item_id"
    string equippedToUnitId FK "equipped_to_unit_id"
    datetime obtainedAt "obtained_at"
  }
  BuildingCatalog {
    string id PK
    string name UK
    BuildingType type UK
    string description
    int baseCostResources "base_cost_resources"
    int baseCostCoins "base_cost_coins"
    int maxLevel "max_level"
  }
  UserBuilding {
    string id PK
    string userId FK "user_id"
    string buildingId FK "building_id"
    int level
    datetime lastCollectedAt "last_collected_at"
    datetime updatedAt "updated_at"
  }
  ChatMessage {
    string id PK
    string userId FK "user_id"
    string unitId FK "unit_id"
    string sender
    string content
    datetime createdAt "created_at"
  }
```

## Tablas

| Modelo | Tabla | Columnas |
|--------|-------|----------|
| `User` | `users` | 16 |
| `CharacterCatalog` | `characters_catalog` | 12 |
| `UserInventory` | `user_inventory` | 13 |
| `World` | `worlds` | 7 |
| `Mission` | `missions` | 27 |
| `UserWorldProgress` | `user_world_progress` | 7 |
| `UserMissionProgress` | `user_mission_progress` | 6 |
| `ActiveExpedition` | `active_expeditions` | 11 |
| `TacticalBattle` | `tactical_battles` | 9 |
| `ItemCatalog` | `items_catalog` | 11 |
| `UserItem` | `user_items` | 5 |
| `BuildingCatalog` | `buildings_catalog` | 7 |
| `UserBuilding` | `user_buildings` | 6 |
| `ChatMessage` | `chat_messages` | 6 |

## Enumerados

| Enumerado | Valores |
|-----------|---------|
| `Rarity` | `COMMON`, `RARE`, `EPIC`, `LEGENDARY` |
| `DiseaseType` | `VIRAL`, `BACTERIAL`, `FUNGAL` |
| `ItemType` | `WEAPON`, `ARMOR`, `ACCESSORY` |
| `BuildingType` | `INFIRMARY`, `BIO_EXTRACTOR`, `TRAINING_DOJO`, `COMMAND_POST` |
