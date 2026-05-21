use actix_web::{web, App, HttpServer, HttpResponse};
use actix_cors::Cors;
use mongodb::{Client, Collection, bson::{doc, Bson, Document}};
use serde::{Deserialize, Serialize};
use std::sync::Arc;
use futures_util::TryStreamExt;

#[derive(Debug, Serialize, Deserialize, Clone)]
struct Item {
    #[serde(rename = "_id", skip_serializing_if = "Option::is_none")]
    _id: Option<mongodb::bson::oid::ObjectId>,
    tokenId: i32,
    itemId: i32,
    name: String,
    imageUrl: String,
    #[serde(default)]
    mintable: bool,
}

#[derive(Debug, Serialize, Deserialize)]
struct Combination {
    itemA: i32,
    itemB: i32,
    result: i32,
    resultName: String,
}

#[derive(Debug, Deserialize)]
struct CombineRequest {
    address: String,
    itemA: i32,
    itemB: i32,
}

#[derive(Debug, Deserialize)]
struct MintRequest {
    address: String,
    itemId: i32,
}

async fn load_items(client: &Client, filter: Document) -> Result<Vec<Item>, mongodb::error::Error> {
    let collection: Collection<Item> = client.database("itemcombo").collection("items");
    let mut cursor = collection.find(filter).await?;
    let mut items = Vec::new();
    while let Some(item) = cursor.try_next().await? {
        items.push(item);
    }
    Ok(items)
}

async fn get_items(client: web::Data<Arc<Client>>) -> HttpResponse {
    match load_items(&client, doc! { "mintable": true }).await {
        Ok(items) => HttpResponse::Ok().json(serde_json::json!({ "success": true, "data": items })),
        Err(e) => json_error(
            actix_web::http::StatusCode::INTERNAL_SERVER_ERROR,
            &e.to_string(),
        ),
    }
}

async fn get_catalog(client: web::Data<Arc<Client>>) -> HttpResponse {
    match load_items(&client, doc! {}).await {
        Ok(items) => HttpResponse::Ok().json(serde_json::json!({ "success": true, "data": items })),
        Err(e) => json_error(
            actix_web::http::StatusCode::INTERNAL_SERVER_ERROR,
            &e.to_string(),
        ),
    }
}

async fn get_inventory(client: web::Data<Arc<Client>>, path: web::Path<String>) -> HttpResponse {
    let address = path.into_inner().to_lowercase();
    let collection: Collection<Document> = client.database("itemcombo").collection("inventories");
    match load_inventory_ids(&collection, &address).await {
        Ok(item_ids) => HttpResponse::Ok().json(serde_json::json!({ "success": true, "data": item_ids })),
        Err(e) => json_error(
            actix_web::http::StatusCode::INTERNAL_SERVER_ERROR,
            &e.to_string(),
        ),
    }
}

async fn get_combinations(client: web::Data<Arc<Client>>) -> HttpResponse {
    let collection: Collection<Combination> = client.database("itemcombo").collection("combinations");
    match collection.find(doc! {}).await {
        Ok(mut cursor) => {
            let mut combos = Vec::new();
            while let Some(combo) = cursor.try_next().await.unwrap_or(None) {
                combos.push(combo);
            }
            HttpResponse::Ok().json(serde_json::json!({ "success": true, "data": combos }))
        }
        Err(e) => HttpResponse::InternalServerError().body(e.to_string()),
    }
}

fn count_item(items: &[i32], id: i32) -> usize {
    items.iter().filter(|&&x| x == id).count()
}

/// Удаляет один экземпляр id из списка (для крафта двух слотов).
fn remove_one_item(items: &mut Vec<i32>, id: i32) -> bool {
    if let Some(pos) = items.iter().position(|&x| x == id) {
        items.remove(pos);
        true
    } else {
        false
    }
}

/// Списывает ингредиенты и добавляет результат (без конфликта $pullAll + $push на itemIds).
fn apply_combine(items: Vec<i32>, item_a: i32, item_b: i32, result: i32) -> Option<Vec<i32>> {
    let mut next = items;
    if !remove_one_item(&mut next, item_a) {
        return None;
    }
    if !remove_one_item(&mut next, item_b) {
        return None;
    }
    next.push(result);
    Some(next)
}

fn bson_to_i32(value: &Bson) -> Option<i32> {
    match value {
        Bson::Int32(n) => Some(*n),
        Bson::Int64(n) => i32::try_from(*n).ok(),
        Bson::Double(n) => Some(*n as i32),
        Bson::String(s) => s.parse().ok(),
        _ => None,
    }
}

fn parse_item_ids(doc: Option<&Document>) -> Vec<i32> {
    let Some(doc) = doc else {
        return Vec::new();
    };
    let Some(Bson::Array(arr)) = doc.get("itemIds") else {
        return Vec::new();
    };
    arr.iter().filter_map(bson_to_i32).collect()
}

async fn load_inventory_ids(
    collection: &Collection<Document>,
    address: &str,
) -> Result<Vec<i32>, mongodb::error::Error> {
    let doc = collection.find_one(doc! { "address": address }).await?;
    Ok(parse_item_ids(doc.as_ref()))
}

fn json_error(status: actix_web::http::StatusCode, message: &str) -> HttpResponse {
    HttpResponse::build(status).json(serde_json::json!({
        "success": false,
        "error": message
    }))
}

async fn combine_items(client: web::Data<Arc<Client>>, body: web::Json<CombineRequest>) -> HttpResponse {
    let address = body.address.to_lowercase();
    let item_a = body.itemA;
    let item_b = body.itemB;

    let comb_collection: Collection<Combination> = client.database("itemcombo").collection("combinations");
    let combination = comb_collection.find_one(
        doc! {
            "$or": [
                { "itemA": item_a, "itemB": item_b },
                { "itemA": item_b, "itemB": item_a }
            ]
        }
    ).await;

    match combination {
        Ok(Some(combo)) => {
            let inv_collection: Collection<Document> =
                client.database("itemcombo").collection("inventories");

            let current_items = match load_inventory_ids(&inv_collection, &address).await {
                Ok(items) => items,
                Err(e) => {
                    return json_error(
                        actix_web::http::StatusCode::INTERNAL_SERVER_ERROR,
                        &e.to_string(),
                    )
                }
            };

            let need_a = if item_a == item_b { 2 } else { 1 };
            if count_item(&current_items, item_a) < need_a {
                return json_error(
                    actix_web::http::StatusCode::BAD_REQUEST,
                    "Недостаточно первого предмета в инвентаре",
                );
            }
            if item_a != item_b && count_item(&current_items, item_b) < 1 {
                return json_error(
                    actix_web::http::StatusCode::BAD_REQUEST,
                    "Недостаточно второго предмета в инвентаре",
                );
            }

            let updated_items = match apply_combine(current_items, item_a, item_b, combo.result) {
                Some(items) => items,
                None => {
                    return json_error(
                        actix_web::http::StatusCode::BAD_REQUEST,
                        "Не удалось списать предметы из инвентаря",
                    );
                }
            };

            let update_result = inv_collection
                .update_one(
                    doc! { "address": &address },
                    doc! { "$set": { "itemIds": &updated_items } },
                )
                .await;

            match update_result {
                Ok(result) if result.modified_count > 0 || result.matched_count > 0 => {}
                Ok(_) => {
                    return json_error(
                        actix_web::http::StatusCode::BAD_REQUEST,
                        "Инвентарь не найден. Сначала создайте предметы через Mint.",
                    );
                }
                Err(e) => {
                    return json_error(
                        actix_web::http::StatusCode::INTERNAL_SERVER_ERROR,
                        &e.to_string(),
                    )
                }
            }

            HttpResponse::Ok().json(serde_json::json!({
                "success": true,
                "data": {
                    "resultId": combo.result,
                    "resultName": combo.resultName,
                    "itemIds": updated_items
                }
            }))
        }
        Ok(None) => HttpResponse::BadRequest().json(serde_json::json!({
            "success": false,
            "error": "Комбинация не найдена"
        })),
        Err(e) => HttpResponse::InternalServerError().body(e.to_string())
    }
}

async fn mint_item(client: web::Data<Arc<Client>>, body: web::Json<MintRequest>) -> HttpResponse {
    let address = body.address.to_lowercase();
    let item_id = body.itemId;

    let items_collection: Collection<Item> = client.database("itemcombo").collection("items");
    let shop_item = match items_collection.find_one(doc! { "itemId": item_id, "mintable": true }).await {
        Ok(item) => item,
        Err(e) => {
            return json_error(
                actix_web::http::StatusCode::INTERNAL_SERVER_ERROR,
                &e.to_string(),
            )
        }
    };

    if shop_item.is_none() {
        return json_error(
            actix_web::http::StatusCode::BAD_REQUEST,
            "Этот предмет нельзя купить в магазине",
        );
    }

    let inv_collection: Collection<Document> = client.database("itemcombo").collection("inventories");

    let update_result = inv_collection
        .update_one(
            doc! { "address": &address },
            doc! {
                "$addToSet": { "itemIds": item_id },
                "$setOnInsert": { "address": &address }
            },
        )
        .upsert(true)
        .await;

    match update_result {
        Ok(_) => {
            let item_ids = load_inventory_ids(&inv_collection, &address)
                .await
                .unwrap_or_else(|_| vec![item_id]);
            let name = shop_item.map(|i| i.name).unwrap_or_else(|| format!("Item {}", item_id));
            HttpResponse::Ok().json(serde_json::json!({
                "success": true,
                "data": {
                    "name": name,
                    "itemIds": item_ids
                }
            }))
        }
        Err(e) => json_error(
            actix_web::http::StatusCode::INTERNAL_SERVER_ERROR,
            &e.to_string(),
        ),
    }
}

fn make_item(id: i32, name: &str, emoji: &str, mintable: bool) -> Item {
    Item {
        _id: None,
        tokenId: id,
        itemId: id,
        name: name.into(),
        imageUrl: emoji.into(),
        mintable,
    }
}

fn game_items() -> Vec<Item> {
    vec![
        make_item(1, "Огонь", "🔥", true),
        make_item(2, "Вода", "💧", true),
        make_item(3, "Земля", "🌍", true),
        make_item(4, "Воздух", "💨", true),
        make_item(5, "Молния", "⚡", true),
        make_item(6, "Лёд", "❄️", true),
        make_item(7, "Свет", "✨", true),
        make_item(8, "Тьма", "🌙", true),
        make_item(9, "Пар", "♨️", false),
        make_item(10, "Лава", "🌋", false),
        make_item(11, "Грязь", "🟤", false),
        make_item(12, "Пыль", "🌫️", false),
        make_item(13, "Буря", "🌪️", false),
        make_item(14, "Град", "🧊", false),
        make_item(15, "Кристалл", "💎", false),
        make_item(16, "Сумерки", "🌆", false),
        make_item(17, "Искра", "💥", false),
        make_item(18, "Туман", "🌁", false),
        make_item(19, "Облако", "☁️", false),
        make_item(20, "Магма", "🔶", false),
    ]
}

fn game_combinations() -> Vec<Combination> {
    vec![
        Combination { itemA: 1, itemB: 2, result: 9, resultName: "Пар".into() },
        Combination { itemA: 1, itemB: 3, result: 10, resultName: "Лава".into() },
        Combination { itemA: 2, itemB: 3, result: 11, resultName: "Грязь".into() },
        Combination { itemA: 3, itemB: 4, result: 12, resultName: "Пыль".into() },
        Combination { itemA: 4, itemB: 5, result: 13, resultName: "Буря".into() },
        Combination { itemA: 2, itemB: 6, result: 14, resultName: "Град".into() },
        Combination { itemA: 6, itemB: 7, result: 15, resultName: "Кристалл".into() },
        Combination { itemA: 7, itemB: 8, result: 16, resultName: "Сумерки".into() },
        Combination { itemA: 1, itemB: 5, result: 17, resultName: "Искра".into() },
        Combination { itemA: 2, itemB: 4, result: 18, resultName: "Туман".into() },
        Combination { itemA: 1, itemB: 6, result: 14, resultName: "Град".into() },
        Combination { itemA: 3, itemB: 5, result: 13, resultName: "Буря".into() },
        Combination { itemA: 9, itemB: 4, result: 19, resultName: "Облако".into() },
        Combination { itemA: 10, itemB: 6, result: 20, resultName: "Магма".into() },
        Combination { itemA: 9, itemB: 2, result: 18, resultName: "Туман".into() },
        Combination { itemA: 11, itemB: 7, result: 15, resultName: "Кристалл".into() },
    ]
}

async fn seed_game_data(client: &Client) {
    let db = client.database("itemcombo");
    let items: Collection<Item> = db.collection("items");
    let combos: Collection<Combination> = db.collection("combinations");

    println!("Syncing game items and recipes...");
    for item in game_items() {
        let _ = items
            .update_one(
                doc! { "itemId": item.itemId },
                doc! { "$set": {
                    "tokenId": item.tokenId,
                    "itemId": item.itemId,
                    "name": &item.name,
                    "imageUrl": &item.imageUrl,
                    "mintable": item.mintable,
                }},
            )
            .upsert(true)
            .await;
    }

    let _ = combos.delete_many(doc! {}).await;
    let _ = combos.insert_many(game_combinations()).await;
}

#[actix_web::main]
async fn main() -> std::io::Result<()> {
    let mongo_url = std::env::var("DATABASE_URL")
        .unwrap_or_else(|_| "mongodb://mongodb:27017/itemcombo".to_string());
    println!("Connecting to MongoDB at {}", mongo_url);

    let client = Client::with_uri_str(&mongo_url)
        .await
        .expect("Failed to connect to MongoDB");

    client.database("admin").run_command(doc! { "ping": 1 }).await
        .expect("MongoDB ping failed");
    println!("Successfully connected to MongoDB");

    seed_game_data(&client).await;

    let client = Arc::new(client);
    let bind_addr = "0.0.0.0:3030";
    println!("Server running on {}", bind_addr);

    HttpServer::new(move || {
        let cors = Cors::permissive();
        App::new()
            .wrap(cors)
            .app_data(web::Data::new(client.clone()))
            .route("/api/items", web::get().to(get_items))
            .route("/api/catalog", web::get().to(get_catalog))
            .route("/api/inventory/{address}", web::get().to(get_inventory))
            .route("/api/combinations", web::get().to(get_combinations))
            .route("/api/combine", web::post().to(combine_items))
            .route("/api/mint", web::post().to(mint_item))
    })
    .bind(bind_addr)?
    .run()
    .await
}