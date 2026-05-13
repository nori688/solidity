// Initialize MongoDB collections for the item combination game
db = db.getSiblingDB('itemcombo');

// Create collections
db.createCollection('items');
db.createCollection('combinations');
db.createCollection('users');
db.createCollection('transactions');

// Create indexes for better performance
db.items.createIndex({ "tokenId": 1 }, { unique: true });
db.items.createIndex({ "owner": 1 });
db.combinations.createIndex({ "input1": 1, "input2": 1 });
db.users.createIndex({ "address": 1 }, { unique: true });
db.transactions.createIndex({ "txHash": 1 }, { unique: true });
db.transactions.createIndex({ "user": 1 });

// Insert initial items
db.items.insertMany([
  {
    tokenId: 1,
    name: "Fire",
    description: "Basic fire element",
    image: "🔥",
    rarity: "common",
    owner: "0x0000000000000000000000000000000000000000",
    minted: false,
    createdAt: new Date()
  },
  {
    tokenId: 2,
    name: "Water",
    description: "Basic water element",
    image: "💧",
    rarity: "common",
    owner: "0x0000000000000000000000000000000000000000",
    minted: false,
    createdAt: new Date()
  },
  {
    tokenId: 3,
    name: "Earth",
    description: "Basic earth element",
    image: "🌍",
    rarity: "common",
    owner: "0x0000000000000000000000000000000000000000",
    minted: false,
    createdAt: new Date()
  },
  {
    tokenId: 4,
    name: "Air",
    description: "Basic air element",
    image: "💨",
    rarity: "common",
    owner: "0x0000000000000000000000000000000000000000",
    minted: false,
    createdAt: new Date()
  }
]);

// Insert initial combinations
db.combinations.insertMany([
  {
    input1: 1, // Fire
    input2: 2, // Water
    output: 5, // Steam
    gasCost: 1000,
    createdAt: new Date()
  },
  {
    input1: 1, // Fire
    input2: 3, // Earth
    output: 6, // Lava
    gasCost: 1500,
    createdAt: new Date()
  },
  {
    input1: 2, // Water
    input2: 3, // Earth
    output: 7, // Mud
    gasCost: 800,
    createdAt: new Date()
  }
]);

print("MongoDB initialized with item combination game data");
