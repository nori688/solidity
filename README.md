# Item Combination Game - Blockchain Prototype

Рабочий прототип игры‑комбинации предметов с блокчейном на Ethereum, где игроки соединяют предметы, платят газ и получают новые предметы. Все действия записываются в локальном блокчейне, метаданные хранятся в MongoDB.

## Архитектура

```mermaid
graph TB
    A[Frontend React App :3000] --> B[Rust Server :3030]
    B --> C[MongoDB :27017]
    A --> D[Ganache Ethereum :8545]
    B --> D
    
    subgraph "Docker Containers"
        A
        B
        C
        D
    end
```

### Компоненты

- **Ganache** (порт 8545) - локальная Ethereum сеть для разработки
- **MongoDB** (порт 27017) - хранение метаданных предметов и комбинаций
- **Rust-сервер** (порт 3030) - API и связка блокчейна с БД
- **Frontend** (порт 3000) - React приложение для игры

## Быстрый запуск

### Предварительные требования

- Docker и Docker Compose
- Node.js 18+ (для локальной разработки)
- MetaMask или другой Web3 кошелек

### Запуск через Docker Compose

1. Клонируйте репозиторий:
```bash
git clone <repository-url>
cd solidity
```

2. Запустите все сервисы:
```bash
docker-compose up -d
```

3. Разверните смарт-контракт:
```bash
cd contracts
npm install
npm run migrate
```

4. Откройте браузер и перейдите на `http://localhost:3000`

### Настройка MetaMask

1. Установите MetaMask расширение для браузера
2. Добавьте локальную сеть:
   - **Network Name**: ItemCombo Local
   - **New RPC URL**: http://localhost:8545
   - **Chain ID**: 1337
   - **Currency Symbol**: ETH

3. Импортируйте аккаунт из Ganache (приватный ключ можно найти в логах Ganache)

## Переменные окружения

### Rust сервер (.env)
```env
DATABASE_URL=mongodb://admin:password@mongodb:27017/itemcombo
WEB3_PROVIDER=http://ganache:8545
SERVER_PORT=3030
JWT_SECRET=your_jwt_secret_key_here
```

### Frontend (.env)
```env
REACT_APP_API_URL=http://localhost:3030
REACT_APP_WEB3_PROVIDER=http://localhost:8545
```

### MongoDB
- **Username**: admin
- **Password**: password
- **Database**: itemcombo

## API Эндпоинты

### Items
- `GET /api/items` - Получить все предметы
- `GET /api/items/:id` - Получить предмет по ID

### Combinations
- `GET /api/combinations` - Получить все комбинации
- `GET /api/combinations/check/:item1/:item2` - Проверить комбинацию

### Users
- `GET /api/users/:address` - Получить информацию о пользователе
- `GET /api/users/:address/items` - Получить предметы пользователя

### Transactions
- `GET /api/transactions` - Получить все транзакции
- `POST /api/transactions` - Создать транзакцию

## Смарт-контракт

### Основные функции
- `mintItem(uint256 tokenId, string memory tokenURI)` - Создать предмет
- `combineItems(uint256 item1, uint256 item2, uint256 newItem, string memory newTokenURI)` - Комбинировать предметы
- `getOwnedItems(address owner)` - Получить предметы владельца

### Стоимость операций
- **Mint**: 0.0001 ETH
- **Combine**: 0.001 ETH (настраивается)

## Структура проекта

```
solidity/
├── docker-compose.yml          # Docker конфигурация
├── init-mongo.js              # Инициализация MongoDB
├── contracts/                 # Смарт-контракты
│   ├── ItemCombo.sol         # Основной контракт
│   ├── truffle-config.js     # Конфигурация Truffle
│   ├── migrations/          # Миграции
│   └── package.json         # Зависимости
├── rust-server/              # Rust API сервер
│   ├── src/main.rs          # Основной код
│   ├── Cargo.toml          # Зависимости Rust
│   └── Dockerfile          # Docker конфигурация
├── frontend/                # React приложение
│   ├── src/App.js          # Основной компонент
│   ├── src/App.css         # Стили
│   ├── package.json        # Зависимости
│   ├── tailwind.config.js  # Tailwind конфигурация
│   ├── postcss.config.js   # PostCSS конфигурация
│   ├── nginx.conf          # Nginx конфигурация
│   └── Dockerfile          # Docker конфигурация
└── README.md               # Этот файл
```

## Игровой процесс

1. **Подключение кошелька** - Подключите MetaMask к приложению
2. **Создание предметов** - Mint базовые элементы (Огонь, Вода, Земля, Воздух)
3. **Комбинирование** - Выберите 2 предмета и комбинируйте их
4. **Получение новых предметов** - Успешные комбинации создают новые предметы

### Известные комбинации
- Огонь + Вода = Пар
- Огонь + Земля = Лава  
- Вода + Земля = Грязь

## Разработка

### Локальная разработка

1. Запустите MongoDB и Ganache:
```bash
docker-compose up -d mongodb ganache
```

2. Запустите Rust сервер:
```bash
cd rust-server
cargo run
```

3. Запустите фронтенд:
```bash
cd frontend
npm install
npm start
```

### Развертывание контракта
```bash
cd contracts
npm install
npm run compile
npm run migrate
```

## Тестирование

### Тестирование смарт-контракта
```bash
cd contracts
npm test
```

### Тестирование API
```bash
curl http://localhost:3030/api/items
curl http://localhost:3030/api/combinations
```

## Безопасность

- Все операции требуют подписи через MetaMask
- Контракт использует OpenZeppelin библиотеки
- Rust сервер валидирует все входные данные
- MongoDB использует аутентификацию

## Мониторинг

- **Frontend**: http://localhost:3000
- **API**: http://localhost:3030
- **Ganache**: http://localhost:8545
- **MongoDB**: mongodb://admin:password@localhost:27017

## Troubleshooting

### Проблемы с MetaMask
- Убедитесь, что сеть настроена правильно (Chain ID: 1337)
- Проверьте, что аккаунт импортирован из Ganache
- Убедитесь, что достаточно ETH для оплаты газа

### Проблемы с Docker
```bash
# Перезапустить все сервисы
docker-compose down
docker-compose up -d

# Проверить логи
docker-compose logs [service-name]

# Очистить volumes
docker-compose down -v
```

### Проблемы с контрактом
- Убедитесь, что контракт развернут на правильном адресе
- Проверьте, что ABI в frontend соответствует контракту
- Проверьте подключение к Ganache

## Дальнейшее развитие

- Добавление更多 предметов и комбинаций
- Система редкости предметов
- Рынок для торговли предметами
- Мультиплеер функции
- Улучшенный UI/UX
- Mobile приложение
