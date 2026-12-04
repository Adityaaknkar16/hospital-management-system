const mongoose = require('mongoose');

/**
 * Executes a callback within a MongoDB session/transaction if the underlying
 * MongoDB cluster supports replica sets (e.g. MongoDB Atlas or local replSet).
 * Falls back gracefully to direct non-transaction execution on standalone local databases.
 *
 * @param {Function} callback - async (session) => { ... }
 * @returns {Promise<any>}
 */
const withTransaction = async (callback) => {
  // Check if current connection supports transactions (ReplicaSet or Mongos)
  const isReplicaSet = Boolean(
    mongoose.connection?.client?.topology?.description?.type === 'ReplicaSetWithPrimary' ||
    mongoose.connection?.client?.topology?.description?.type === 'Sharded' ||
    (mongoose.connection?.client?.topology?.description?.servers &&
      Array.from(mongoose.connection.client.topology.description.servers.values()).some(
        (s) => s.type === 'RSPrimary' || s.type === 'Mongos'
      ))
  );

  if (!isReplicaSet) {
    // Graceful fallback for non-replica set local dev
    return await callback(null);
  }

  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const result = await callback(session);
    await session.commitTransaction();
    return result;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

module.exports = {
  withTransaction,
};

