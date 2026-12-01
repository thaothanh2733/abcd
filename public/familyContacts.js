(function (root, factory) {
  const familyContacts = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = familyContacts;
  }
  root.FamilyContacts = familyContacts;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const STORAGE_KEY = 'la-chan-family-contacts';
  const LEGACY_STORAGE_KEY = 'laChanFamilyPhone';

  function normalizePhone(value) {
    const phone = String(value || '').trim().replace(/[\s().-]/g, '');
    return /^\+?\d{7,15}$/.test(phone) ? phone : '';
  }

  function normalizeContact(contact) {
    if (!contact || typeof contact !== 'object') return null;
    const phone = normalizePhone(contact.phone);
    if (!phone) return null;
    const name = typeof contact.name === 'string' ? contact.name.trim() : '';
    return { name, phone };
  }

  function mergeContacts(existing, additions) {
    const merged = [];
    [...existing, ...additions].forEach((item) => {
      const contact = normalizeContact(item);
      if (!contact) return;
      const duplicate = merged.find((saved) => saved.phone === contact.phone);
      if (duplicate) {
        if (contact.name) duplicate.name = contact.name;
        return;
      }
      merged.push(contact);
    });
    return merged;
  }

  function load(storage) {
    const stored = storage.getItem(STORAGE_KEY);
    if (stored !== null) {
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) {
        throw new TypeError('Danh sách người thân đã lưu không đúng định dạng.');
      }
      const contacts = parsed.map((item) => {
        const contact = normalizeContact(item);
        if (!contact) {
          throw new TypeError('Danh sách người thân có số điện thoại không hợp lệ.');
        }
        return contact;
      });
      return mergeContacts([], contacts);
    }

    const legacyPhone = storage.getItem(LEGACY_STORAGE_KEY);
    if (!legacyPhone) return [];
    const legacyContact = normalizeContact({ phone: legacyPhone });
    if (!legacyContact) {
      throw new TypeError('Số điện thoại người thân cũ không hợp lệ.');
    }
    storage.setItem(STORAGE_KEY, JSON.stringify([legacyContact]));
    storage.removeItem(LEGACY_STORAGE_KEY);
    return [legacyContact];
  }

  function save(storage, contacts) {
    if (!Array.isArray(contacts)) {
      throw new TypeError('Danh sách người thân phải là một mảng.');
    }
    const normalized = mergeContacts([], contacts);
    storage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    storage.removeItem(LEGACY_STORAGE_KEY);
    return normalized;
  }

  return {
    STORAGE_KEY,
    LEGACY_STORAGE_KEY,
    normalizePhone,
    normalizeContact,
    mergeContacts,
    load,
    save
  };
});
