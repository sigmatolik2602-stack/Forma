window.FormaFiles = (() => {
  let folder;
  const supported = () => typeof window.showDirectoryPicker === 'function';
  function record(mode, action) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('forma-local-files',1);
      request.onupgradeneeded = () => request.result.createObjectStore('settings');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction('settings',mode);
        const operation = action(transaction.objectStore('settings'));
        transaction.oncomplete = () => { db.close(); resolve(operation.result); };
        transaction.onabort = () => { db.close(); reject(transaction.error); };
      };
    });
  }
  const ready = record('readonly',store => store.get('destination')).then(handle => { folder = handle; }).catch(() => {});
  async function choose() {
    const chosen = await window.showDirectoryPicker({mode:'readwrite',id:'forma-exports'});
    await record('readwrite',store => store.put(chosen,'destination'));
    folder = chosen;
    return chosen.name;
  }
  async function clear() {
    await record('readwrite',store => store.delete('destination'));
    folder = null;
  }
  async function permittedFolder(ask = true) {
    const destination=folder;
    if (!destination) return null;
    const permission=ask?await destination.requestPermission({mode:'readwrite'}):await destination.queryPermission({mode:'readwrite'});
    if (permission==='granted') return destination;
    if (ask) throw Error('folder_permission');
    return null;
  }
  async function save(url, ask = true) {
    const destination=await permittedFolder(ask);
    if (!destination) {
      if (ask) location.assign(url);
      return null;
    }
    const response = await fetch(url);
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw Error(error.code ?? 'error');
    }
    const name = /filename="([A-Za-z0-9_.-]+)"/.exec(response.headers.get('Content-Disposition') ?? '')?.[1];
    if (!name) throw Error('error');
    return write(await response.blob(),name,destination);
  }
  async function write(blob,name,destination) {
    let filename = name;
    let index = 1;
    while (true) {
      try {
        await destination.getFileHandle(filename);
        filename = name.replace(/(\.[^.]+)$/, `-${++index}$1`);
      } catch (error) {
        if (error.name !== 'NotFoundError') throw error;
        break;
      }
    }
    const target = await destination.getFileHandle(filename,{create:true});
    const sink = await target.createWritable();
    try {
      await sink.write(blob);
      await sink.close();
    } catch (error) {
      await sink.abort().catch(() => {});
      throw error;
    }
    return filename;
  }
  return {ready,supported,choose,clear,save,write,permittedFolder,name:() => folder?.name ?? ''};
})();
