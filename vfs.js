// ============================================
// VFS.js - Virtual File System
// ============================================

class VirtualFileSystem {
    constructor() {
        this.db = null;
        this.dbName = 'LinyaxVFS';
        this.storeName = 'files';
        this.initialized = false;
        this.memoryCache = new Map();
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, 1);

            request.onerror = () => {
                Logger.error('Failed to open IndexedDB');
                reject(request.error);
            };

            request.onsuccess = (e) => {
                this.db = e.target.result;
                this.initialized = true;
                Logger.info('Virtual File System initialized');
                this.initializeDefaultStructure().then(() => resolve());
            };

            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains(this.storeName)) {
                    db.createObjectStore(this.storeName);
                }
            };
        });
    }

    async initializeDefaultStructure() {
        const exists = await this.exists('/');
        if (!exists) {
            // Create root directory structure
            const defaultDirs = ['/', '/bin', '/etc', '/home', '/root', '/tmp', '/var', '/usr', '/opt'];
            for (let dir of defaultDirs) {
                await this.mkdir(dir);
            }

            // Create some default files
            await this.writeFile('/etc/hostname', 'linyax');
            await this.writeFile('/etc/os-release', 'NAME="Linyax"\nVERSION="1.0.0"\nID="linyax"\n');
            await this.writeFile('/root/.bashrc', '# Linyax Bash Configuration\nalias ls="ls -la"\n');
        }
    }

    async writeFile(path, content) {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const normalized = FilePathUtils.normalize(path);
            const fileObj = {
                path: normalized,
                type: 'file',
                content: content,
                size: new Blob([content]).size,
                created: DateTimeUtils.now(),
                modified: DateTimeUtils.now(),
                permissions: '644'
            };

            const transaction = this.db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            const request = store.put(fileObj, normalized);

            request.onsuccess = () => {
                this.memoryCache.set(normalized, fileObj);
                Logger.debug(`File written: ${normalized}`);
                resolve(fileObj);
            };

            request.onerror = () => {
                Logger.error(`Failed to write file: ${normalized}`);
                reject(request.error);
            };
        });
    }

    async readFile(path) {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const normalized = FilePathUtils.normalize(path);

            // Check memory cache first
            if (this.memoryCache.has(normalized)) {
                const cached = this.memoryCache.get(normalized);
                if (cached.type === 'file') {
                    resolve(cached.content);
                    return;
                }
            }

            const transaction = this.db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const request = store.get(normalized);

            request.onsuccess = () => {
                if (request.result && request.result.type === 'file') {
                    this.memoryCache.set(normalized, request.result);
                    resolve(request.result.content);
                } else {
                    reject(new Error(`File not found: ${path}`));
                }
            };

            request.onerror = () => {
                Logger.error(`Failed to read file: ${normalized}`);
                reject(request.error);
            };
        });
    }

    async mkdir(path) {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const normalized = FilePathUtils.normalize(path);
            const dirObj = {
                path: normalized,
                type: 'directory',
                created: DateTimeUtils.now(),
                modified: DateTimeUtils.now(),
                permissions: '755',
                children: []
            };

            const transaction = this.db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            const request = store.put(dirObj, normalized);

            request.onsuccess = () => {
                this.memoryCache.set(normalized, dirObj);
                Logger.debug(`Directory created: ${normalized}`);
                resolve(dirObj);
            };

            request.onerror = () => {
                Logger.error(`Failed to create directory: ${normalized}`);
                reject(request.error);
            };
        });
    }

    async listDirectory(path) {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const normalized = FilePathUtils.normalize(path);
            const prefix = normalized === '/' ? '/' : normalized + '/';
            const results = [];

            const transaction = this.db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const request = store.getAll();

            request.onsuccess = () => {
                const allFiles = request.result;
                const directChildren = new Map();

                for (let file of allFiles) {
                    if (file.path.startsWith(prefix) && file.path !== normalized) {
                        const rest = file.path.substring(prefix.length);
                        const parts = rest.split('/');
                        const name = parts[0];

                        if (!directChildren.has(name)) {
                            const childPath = prefix === '/' ? '/' + name : prefix + name;
                            const child = allFiles.find(f => f.path === childPath);
                            if (child) {
                                directChildren.set(name, child);
                            }
                        }
                    }
                }

                results.push(...directChildren.values());
                resolve(results);
            };

            request.onerror = () => {
                Logger.error(`Failed to list directory: ${normalized}`);
                reject(request.error);
            };
        });
    }

    async exists(path) {
        return new Promise((resolve) => {
            if (!this.db) {
                resolve(false);
                return;
            }

            const normalized = FilePathUtils.normalize(path);

            // Check cache first
            if (this.memoryCache.has(normalized)) {
                resolve(true);
                return;
            }

            const transaction = this.db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const request = store.get(normalized);

            request.onsuccess = () => {
                resolve(!!request.result);
            };

            request.onerror = () => {
                resolve(false);
            };
        });
    }

    async delete(path) {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const normalized = FilePathUtils.normalize(path);
            const transaction = this.db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            const request = store.delete(normalized);

            request.onsuccess = () => {
                this.memoryCache.delete(normalized);
                Logger.debug(`File/Directory deleted: ${normalized}`);
                resolve();
            };

            request.onerror = () => {
                Logger.error(`Failed to delete: ${normalized}`);
                reject(request.error);
            };
        });
    }

    async getStorageStats() {
        return new Promise((resolve) => {
            if (!this.db) {
                resolve({ totalSize: 0, fileCount: 0 });
                return;
            }

            const transaction = this.db.transaction([this.storeName], 'readonly');
            const store = transaction.objectStore(this.storeName);
            const request = store.getAll();

            request.onsuccess = () => {
                let totalSize = 0;
                let fileCount = 0;

                for (let item of request.result) {
                    if (item.type === 'file' && item.content) {
                        totalSize += new Blob([item.content]).size;
                        fileCount++;
                    }
                }

                resolve({ totalSize, fileCount });
            };

            request.onerror = () => {
                resolve({ totalSize: 0, fileCount: 0 });
            };
        });
    }

    async clear() {
        return new Promise((resolve, reject) => {
            if (!this.db) {
                reject(new Error('Database not initialized'));
                return;
            }

            const transaction = this.db.transaction([this.storeName], 'readwrite');
            const store = transaction.objectStore(this.storeName);
            const request = store.clear();

            request.onsuccess = () => {
                this.memoryCache.clear();
                Logger.info('Virtual filesystem cleared');
                resolve();
            };

            request.onerror = () => {
                reject(request.error);
            };
        });
    }
}

// Initialize global VFS instance
const vfs = new VirtualFileSystem();
window.vfs = vfs;
