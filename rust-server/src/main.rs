use actix_web::{web, App, HttpServer, HttpResponse};
use actix_cors::Cors;
use mongodb::{Client, Collection, bson::doc};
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
}

#[derive(Debug, Serialize, Deserialize)]
struct Inventory {
    address: String,
    itemIds: Vec<i32>,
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

async fn get_items(client: web::Data<Arc<Client>>) -> HttpResponse {
    let collection: Collection<Item> = client.database("itemcombo").collection("items");
    match collection.find(doc! {}).await {
        Ok(mut cursor) => {
            let mut items = Vec::new();
            while let Some(item) = cursor.try_next().await.unwrap_or(None) {
                items.push(item);
            }
            HttpResponse::Ok().json(serde_json::json!({ "success": true, "data": items }))
        }
        Err(e) => HttpResponse::InternalServerError().body(e.to_string()),
    }
}

async fn get_inventory(client: web::Data<Arc<Client>>, path: web::Path<String>) -> HttpResponse {
    let address = path.into_inner().to_lowercase();
    let collection: Collection<Inventory> = client.database("itemcombo").collection("inventories");
    match collection.find_one(doc! { "address": &address }).await {
        Ok(Some(inv)) => HttpResponse::Ok().json(serde_json::json!({ "success": true, "data": inv.itemIds })),
        Ok(None) => HttpResponse::Ok().json(serde_json::json!({ "success": true, "data": Vec::<i32>::new() })),
        Err(e) => HttpResponse::InternalServerError().body(e.to_string()),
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
            let inv_collection: Collection<Inventory> = client.database("itemcombo").collection("inventories");
            let _ = inv_collection.update_one(
                doc! { "address": &address },
                doc! {
                    "$pullAll": { "itemIds": [item_a, item_b] },
                    "$push": { "itemIds": combo.result }
                }
            ).await;
            HttpResponse::Ok().json(serde_json::json!({
                "success": true,
                "data": {
                    "resultId": combo.result,
                    "resultName": combo.resultName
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
    let inv_collection: Collection<Inventory> = client.database("itemcombo").collection("inventories");
    let update_result = inv_collection.update_one(
        doc! { "address": &address },
        doc! { "$addToSet": { "itemIds": item_id } }
    ).await;

    match update_result {
        Ok(_) => HttpResponse::Ok().json(serde_json::json!({
            "success": true,
            "data": { "name": format!("Item #{}", item_id) }
        })),
        Err(e) => HttpResponse::InternalServerError().body(e.to_string()),
    }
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

    let client = Arc::new(client);
    let bind_addr = "0.0.0.0:3030";
    println!("Server running on {}", bind_addr);

    HttpServer::new(move || {
        let cors = Cors::permissive();
        App::new()
            .wrap(cors)
            .app_data(web::Data::new(client.clone()))
            .route("/api/items", web::get().to(get_items))
            .route("/api/inventory/{address}", web::get().to(get_inventory))
            .route("/api/combinations", web::get().to(get_combinations))
            .route("/api/combine", web::post().to(combine_items))
            .route("/api/mint", web::post().to(mint_item))
    })
    .bind(bind_addr)?
    .run()
    .await
}