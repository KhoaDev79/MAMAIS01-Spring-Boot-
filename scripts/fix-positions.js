import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

// Load env
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const updatePositions = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');

    // Update all products that don't have position, or have position: 0 (the old default)
    // Wait, if they manually set position to 0, they might want it to be top?
    // Let's just update anything <= 0 or missing to 9999, EXCEPT if they literally just set something to 1, we keep 1.
    // Actually, any position that is 0 or missing, we set to 9999.
    const result = await mongoose.connection.collection('products').updateMany(
      { $or: [ { position: { $exists: false } }, { position: 0 } ] },
      { $set: { position: 9999 } }
    );

    console.log(`Updated ${result.modifiedCount} products to position 9999.`);
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
};

updatePositions();
