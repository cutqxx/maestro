// Scores can be much larger than the practice data. Keep them outside localStorage.
function scores(mode, action) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('maestro-scores', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('xml');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction('xml', mode);
        const request = action(tx.objectStore('xml'));
        tx.oncomplete = () => resolve(request.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) { reject(error); }
      finally { db.close(); }
    };
  });
}
export const saveOriginal = (id, text) => scores('readwrite', store => store.put(text, id));
export const readOriginal = id => scores('readonly', store => store.get(id));
export const removeOriginal = id => scores('readwrite', store => store.delete(id));
