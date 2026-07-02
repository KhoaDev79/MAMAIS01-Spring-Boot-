const mongoose = require('mongoose');
async function test() {
  await mongoose.connect('mongodb+srv://minhkhoatrannam_db_user:k6UgbBREtEUGElyy@cluster0.tksxjzp.mongodb.net/clothesshop_db?appName=Cluster0');
  const db = mongoose.connection.db;
  const product = await db.collection('products').findOne({});
  console.log("One Product:", product);
  mongoose.disconnect();
}
test();
