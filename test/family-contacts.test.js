const assert = require('node:assert/strict');
const FamilyContacts = require('../public/familyContacts');

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return values.has(key) ? values.get(key) : null;
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
    removeItem(key) {
      values.delete(key);
    },
    values
  };
}

assert.equal(FamilyContacts.normalizePhone(' 0912 345-678 '), '0912345678');
assert.equal(FamilyContacts.normalizePhone('+84 (912) 345 678'), '+84912345678');
assert.equal(FamilyContacts.normalizePhone('123'), '');

assert.deepEqual(
  FamilyContacts.mergeContacts(
    [{ name: '', phone: '0912345678' }],
    [
      { name: 'Con gái', phone: '0912 345 678' },
      { name: 'Con trai', phone: '0987654321' }
    ]
  ),
  [
    { name: 'Con gái', phone: '0912345678' },
    { name: 'Con trai', phone: '0987654321' }
  ]
);

const legacyStorage = createStorage({ [FamilyContacts.LEGACY_STORAGE_KEY]: '0912345678' });
assert.deepEqual(FamilyContacts.load(legacyStorage), [{ name: '', phone: '0912345678' }]);
assert.equal(legacyStorage.getItem(FamilyContacts.LEGACY_STORAGE_KEY), null);
assert.deepEqual(
  JSON.parse(legacyStorage.getItem(FamilyContacts.STORAGE_KEY)),
  [{ name: '', phone: '0912345678' }]
);
const saved = FamilyContacts.save(legacyStorage, [
  { name: 'Con gái', phone: '0912345678' },
  { name: '', phone: '0987654321' }
]);
assert.equal(saved.length, 2);
assert.equal(legacyStorage.getItem(FamilyContacts.LEGACY_STORAGE_KEY), null);
assert.deepEqual(
  JSON.parse(legacyStorage.getItem(FamilyContacts.STORAGE_KEY)),
  saved
);

const invalidStorage = createStorage({
  [FamilyContacts.STORAGE_KEY]: JSON.stringify([{ name: 'Không hợp lệ', phone: '123' }])
});
assert.throws(() => FamilyContacts.load(invalidStorage), /không hợp lệ/);

console.log('Family contacts tests passed.');
