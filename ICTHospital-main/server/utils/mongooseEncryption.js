const {
  isEncrypted,
  encryptString,
  decryptString,
  encryptJson,
  decryptJson,
  blindIndex,
} = require('./encryption');

const hasOwn = (obj, key) => obj !== null && obj !== undefined && Object.prototype.hasOwnProperty.call(obj, key);

const getByPath = (target, path) => {
  if (!target || typeof target !== 'object') return undefined;
  const parts = path.split('.');
  let cur = target;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = cur[part];
  }
  return cur;
};

const hasPathDefined = (target, path) => {
  if (!target || typeof target !== 'object') return false;
  const parts = path.split('.');
  let cur = target;
  for (let i = 0; i < parts.length; i++) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return false;
    const key = parts[i];
    if (typeof cur.get === 'function' && i === 0 && parts.length === 1) {
      return cur.get(key) !== undefined;
    }
    if (!hasOwn(cur, key) && cur[key] === undefined) return false;
    cur = cur[key];
  }
  return cur !== undefined;
};

const setByPath = (target, path, val) => {
  if (!target || typeof target !== 'object') return;
  if (typeof target.set === 'function' && target.$__) {
    target.set(path, val);
    return;
  }
  const parts = path.split('.');
  let cur = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i];
    if (!cur[part] || typeof cur[part] !== 'object') {
      cur[part] = {};
    }
    cur = cur[part];
  }
  cur[parts[parts.length - 1]] = val;
};

/**
 * Applies transparent AES-256-GCM encryption at rest and HMAC blind indexing to a Mongoose schema.
 */
const applyFieldEncryption = (
  schema,
  { fields = [], jsonFields = [], arraySubfields = [], blindIndexes = [] } = {}
) => {
  const hashFieldNames = blindIndexes.map((b) => b.hashField).filter(Boolean);

  const stripHashesFromObject = (ret) => {
    if (!ret || typeof ret !== 'object') return ret;
    for (const h of hashFieldNames) {
      delete ret[h];
    }
    return ret;
  };

  const encryptDoc = (doc) => {
    if (!doc || typeof doc !== 'object') return;

    // 1. Compute blind indexes before encrypting plaintext fields
    for (const { field, hashField, context, normalizer } of blindIndexes) {
      const val = getByPath(doc, field);
      if (val !== undefined && !isEncrypted(val)) {
        const hash = val ? blindIndex(val, context, normalizer) : '';
        setByPath(doc, hashField, hash);
      }
    }

    // 2. Encrypt string fields
    for (const field of fields) {
      const val = getByPath(doc, field);
      if (typeof val === 'string' && val.length > 0 && !isEncrypted(val)) {
        setByPath(doc, field, encryptString(val));
      }
    }

    // 3. Encrypt Mixed JSON fields
    for (const field of jsonFields) {
      const val = getByPath(doc, field);
      if (val !== null && val !== undefined && val !== '' && !isEncrypted(val)) {
        setByPath(doc, field, encryptJson(val));
      }
    }

    // 4. Encrypt array subdocument fields (e.g. LabOrder tests[].result)
    for (const { arrayPath, fields: subFields } of arraySubfields) {
      const arr = getByPath(doc, arrayPath);
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (!item || typeof item !== 'object') continue;
          for (const subField of subFields) {
            const val = getByPath(item, subField);
            if (typeof val === 'string' && val.length > 0 && !isEncrypted(val)) {
              setByPath(item, subField, encryptString(val));
            }
          }
        }
      }
    }
  };

  const decryptTarget = (target, { unmark = false } = {}) => {
    if (!target) return target;
    if (Array.isArray(target)) {
      for (const item of target) {
        decryptTarget(item, { unmark });
      }
      return target;
    }
    if (typeof target !== 'object') return target;

    const isDoc = typeof target.get === 'function' && Boolean(target.$__);

    for (const field of fields) {
      if (!hasPathDefined(target, field) && !isDoc) continue;
      const val = isDoc ? target.get(field) : getByPath(target, field);
      if (typeof val === 'string' && isEncrypted(val)) {
        setByPath(target, field, decryptString(val));
        if (unmark && typeof target.unmarkModified === 'function') {
          target.unmarkModified(field);
        }
      }
    }

    for (const field of jsonFields) {
      if (!hasPathDefined(target, field) && !isDoc) continue;
      const val = isDoc ? target.get(field) : getByPath(target, field);
      if (typeof val === 'string' && isEncrypted(val)) {
        setByPath(target, field, decryptJson(val));
        if (unmark && typeof target.unmarkModified === 'function') {
          target.unmarkModified(field);
        }
      }
    }

    for (const { arrayPath, fields: subFields } of arraySubfields) {
      const arr = isDoc ? target.get(arrayPath) : getByPath(target, arrayPath);
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (!item || typeof item !== 'object') continue;
          for (const subField of subFields) {
            const val = getByPath(item, subField);
            if (typeof val === 'string' && isEncrypted(val)) {
              setByPath(item, subField, decryptString(val));
            }
          }
        }
        if (unmark && typeof target.unmarkModified === 'function') {
          target.unmarkModified(arrayPath);
        }
      }
    }

    // Ensure blind-index hashes don't linger on lean plain results
    if (!target.$__) {
      stripHashesFromObject(target);
    }

    return target;
  };

  const encryptUpdateContainer = (container) => {
    if (!container || typeof container !== 'object') return;

    for (const { field, hashField, context, normalizer } of blindIndexes) {
      const directVal = hasOwn(container, field) ? container[field] : getByPath(container, field);
      if (directVal !== undefined && !isEncrypted(directVal)) {
        const hash = directVal ? blindIndex(directVal, context, normalizer) : '';
        setByPath(container, hashField, hash);
      }
    }

    for (const field of fields) {
      if (hasOwn(container, field)) {
        const val = container[field];
        if (typeof val === 'string' && val.length > 0 && !isEncrypted(val)) {
          container[field] = encryptString(val);
        }
      } else {
        const val = getByPath(container, field);
        if (typeof val === 'string' && val.length > 0 && !isEncrypted(val)) {
          setByPath(container, field, encryptString(val));
        }
      }
    }

    for (const field of jsonFields) {
      if (hasOwn(container, field)) {
        const val = container[field];
        if (val !== null && val !== undefined && val !== '' && !isEncrypted(val)) {
          container[field] = encryptJson(val);
        }
      } else {
        const val = getByPath(container, field);
        if (val !== null && val !== undefined && val !== '' && !isEncrypted(val)) {
          setByPath(container, field, encryptJson(val));
        }
      }
    }

    for (const { arrayPath, fields: subFields } of arraySubfields) {
      const arr = getByPath(container, arrayPath);
      if (Array.isArray(arr)) {
        for (const item of arr) {
          if (!item || typeof item !== 'object') continue;
          for (const subField of subFields) {
            const val = getByPath(item, subField);
            if (typeof val === 'string' && val.length > 0 && !isEncrypted(val)) {
              setByPath(item, subField, encryptString(val));
            }
          }
        }
      }
    }
  };

  const encryptUpdateMiddleware = function (next) {
    const update = this.getUpdate();
    if (!update || typeof update !== 'object') return next();

    // Support both direct field updates and $set / $setOnInsert containers
    encryptUpdateContainer(update);
    if (update.$set) encryptUpdateContainer(update.$set);
    if (update.$setOnInsert) encryptUpdateContainer(update.$setOnInsert);

    next();
  };

  schema.pre('save', function (next) {
    try {
      encryptDoc(this);
      next();
    } catch (err) {
      next(err);
    }
  });

  schema.post('save', function (doc) {
    decryptTarget(doc, { unmark: true });
  });

  schema.pre('insertMany', function (next, docs) {
    try {
      if (Array.isArray(docs)) {
        for (const doc of docs) {
          encryptDoc(doc);
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  });

  schema.post('insertMany', function (docs) {
    decryptTarget(docs, { unmark: true });
  });

  schema.pre('findOneAndUpdate', encryptUpdateMiddleware);
  schema.pre('updateOne', encryptUpdateMiddleware);
  schema.pre('updateMany', encryptUpdateMiddleware);

  schema.post('init', function (doc) {
    decryptTarget(doc, { unmark: true });
  });

  schema.post('find', function (docs) {
    decryptTarget(docs);
  });

  schema.post('findOne', function (doc) {
    decryptTarget(doc);
  });

  schema.post('findOneAndUpdate', function (doc) {
    decryptTarget(doc);
  });

  const existingToJson = schema.get('toJSON') || {};
  const prevTransform = existingToJson.transform;
  schema.set('toJSON', {
    ...existingToJson,
    transform: (doc, ret, options) => {
      decryptTarget(ret);
      stripHashesFromObject(ret);
      if (typeof prevTransform === 'function') {
        return prevTransform(doc, ret, options);
      }
      return ret;
    },
  });

  const existingToObject = schema.get('toObject') || {};
  const prevObjTransform = existingToObject.transform;
  schema.set('toObject', {
    ...existingToObject,
    transform: (doc, ret, options) => {
      decryptTarget(ret);
      stripHashesFromObject(ret);
      if (typeof prevObjTransform === 'function') {
        return prevObjTransform(doc, ret, options);
      }
      return ret;
    },
  });
};

module.exports = { applyFieldEncryption };
