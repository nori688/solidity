db = db.getSiblingDB('itemcombo');

db.createCollection('items');
db.createCollection('combinations');
db.createCollection('inventories');
db.items.createIndex({ itemId: 1 }, { unique: true });

const items = [
  { tokenId: 1, itemId: 1, name: 'Огонь', imageUrl: '🔥', mintable: true },
  { tokenId: 2, itemId: 2, name: 'Вода', imageUrl: '💧', mintable: true },
  { tokenId: 3, itemId: 3, name: 'Земля', imageUrl: '🌍', mintable: true },
  { tokenId: 4, itemId: 4, name: 'Воздух', imageUrl: '💨', mintable: true },
  { tokenId: 5, itemId: 5, name: 'Молния', imageUrl: '⚡', mintable: true },
  { tokenId: 6, itemId: 6, name: 'Лёд', imageUrl: '❄️', mintable: true },
  { tokenId: 7, itemId: 7, name: 'Свет', imageUrl: '✨', mintable: true },
  { tokenId: 8, itemId: 8, name: 'Тьма', imageUrl: '🌙', mintable: true },
  { tokenId: 9, itemId: 9, name: 'Пар', imageUrl: '♨️', mintable: false },
  { tokenId: 10, itemId: 10, name: 'Лава', imageUrl: '🌋', mintable: false },
  { tokenId: 11, itemId: 11, name: 'Грязь', imageUrl: '🟤', mintable: false },
  { tokenId: 12, itemId: 12, name: 'Пыль', imageUrl: '🌫️', mintable: false },
  { tokenId: 13, itemId: 13, name: 'Буря', imageUrl: '🌪️', mintable: false },
  { tokenId: 14, itemId: 14, name: 'Град', imageUrl: '🧊', mintable: false },
  { tokenId: 15, itemId: 15, name: 'Кристалл', imageUrl: '💎', mintable: false },
  { tokenId: 16, itemId: 16, name: 'Сумерки', imageUrl: '🌆', mintable: false },
  { tokenId: 17, itemId: 17, name: 'Искра', imageUrl: '💥', mintable: false },
  { tokenId: 18, itemId: 18, name: 'Туман', imageUrl: '🌁', mintable: false },
  { tokenId: 19, itemId: 19, name: 'Облако', imageUrl: '☁️', mintable: false },
  { tokenId: 20, itemId: 20, name: 'Магма', imageUrl: '🔶', mintable: false },
];

items.forEach((item) => {
  db.items.updateOne({ itemId: item.itemId }, { $set: item }, { upsert: true });
});

db.combinations.deleteMany({});
db.combinations.insertMany([
  { itemA: 1, itemB: 2, result: 9, resultName: 'Пар' },
  { itemA: 1, itemB: 3, result: 10, resultName: 'Лава' },
  { itemA: 2, itemB: 3, result: 11, resultName: 'Грязь' },
  { itemA: 3, itemB: 4, result: 12, resultName: 'Пыль' },
  { itemA: 4, itemB: 5, result: 13, resultName: 'Буря' },
  { itemA: 2, itemB: 6, result: 14, resultName: 'Град' },
  { itemA: 6, itemB: 7, result: 15, resultName: 'Кристалл' },
  { itemA: 7, itemB: 8, result: 16, resultName: 'Сумерки' },
  { itemA: 1, itemB: 5, result: 17, resultName: 'Искра' },
  { itemA: 2, itemB: 4, result: 18, resultName: 'Туман' },
  { itemA: 1, itemB: 6, result: 14, resultName: 'Град' },
  { itemA: 3, itemB: 5, result: 13, resultName: 'Буря' },
  { itemA: 9, itemB: 4, result: 19, resultName: 'Облако' },
  { itemA: 10, itemB: 6, result: 20, resultName: 'Магма' },
  { itemA: 9, itemB: 2, result: 18, resultName: 'Туман' },
  { itemA: 11, itemB: 7, result: 15, resultName: 'Кристалл' },
]);

print('MongoDB initialized for itemcombo');
