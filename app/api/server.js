import mongoose from "mongoose";

const cached = globalThis.__whichaiMongoose || (globalThis.__whichaiMongoose = { conn: null, promise: null });

async function dbConnect() {
    const uri = (process.env.MONGODB_URI || "").trim();
    if (!uri) {
        throw new Error("MONGODB_URI is not configured.");
    }

    if (cached.conn && mongoose.connection.readyState === 1) {
        return true;
    }

    if (!cached.promise) {
        cached.promise = mongoose
            .connect(uri, {
                bufferCommands: false,
                serverSelectionTimeoutMS: 10000,
                maxPoolSize: 10,
            })
            .then((mongooseInstance) => mongooseInstance)
            .catch((err) => {
                cached.promise = null;
                throw err;
            });
    }

    cached.conn = await cached.promise;
    return mongoose.connection.readyState === 1;
}

export default dbConnect;
