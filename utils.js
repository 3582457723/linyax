// ============================================
// Utils.js - Utility Functions
// ============================================

class Logger {
    static log(msg, type = 'info') {
        const timestamp = new Date().toLocaleTimeString();
        console.log(`[${timestamp}] [${type.toUpperCase()}] ${msg}`);
    }

    static info(msg) { this.log(msg, 'info'); }
    static error(msg) { this.log(msg, 'error'); }
    static warn(msg) { this.log(msg, 'warn'); }
    static debug(msg) { this.log(msg, 'debug'); }
}

class StringUtils {
    static trim(str) {
        return str.trim();
    }

    static split(str, delimiter = ' ') {
        return str.split(delimiter).filter(s => s.length > 0);
    }

    static join(arr, delimiter = ' ') {
        return arr.join(delimiter);
    }

    static contains(str, search) {
        return str.indexOf(search) !== -1;
    }

    static startsWith(str, prefix) {
        return str.substring(0, prefix.length) === prefix;
    }

    static endsWith(str, suffix) {
        return str.substring(str.length - suffix.length) === suffix;
    }

    static repeat(str, count) {
        return new Array(count + 1).join(str);
    }
}

class ArrayUtils {
    static flatten(arr) {
        return arr.reduce((acc, val) => acc.concat(val), []);
    }

    static unique(arr) {
        return [...new Set(arr)];
    }

    static findIndex(arr, predicate) {
        for (let i = 0; i < arr.length; i++) {
            if (predicate(arr[i], i, arr)) return i;
        }
        return -1;
    }

    static remove(arr, item) {
        const index = arr.indexOf(item);
        if (index > -1) arr.splice(index, 1);
        return arr;
    }
}

class ObjectUtils {
    static clone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    static assign(target, source) {
        for (let key in source) {
            if (source.hasOwnProperty(key)) {
                target[key] = source[key];
            }
        }
        return target;
    }

    static keys(obj) {
        return Object.keys(obj);
    }

    static values(obj) {
        return Object.values(obj);
    }
}

class FilePathUtils {
    static join(...parts) {
        return parts
            .join('/')
            .replace(/\/+/g, '/')
            .replace(/\/$/, '') || '/';
    }

    static dirname(path) {
        const parts = path.split('/').filter(p => p.length > 0);
        if (parts.length <= 1) return '/';
        parts.pop();
        return '/' + parts.join('/');
    }

    static basename(path) {
        return path.split('/').pop() || '/';
    }

    static extname(path) {
        const name = this.basename(path);
        const dot = name.lastIndexOf('.');
        return dot > 0 ? name.substring(dot) : '';
    }

    static normalize(path) {
        if (!path.startsWith('/')) {
            path = '/' + path;
        }
        return path.replace(/\/+/g, '/').replace(/\/$/, '') || '/';
    }

    static resolve(cwd, path) {
        if (path.startsWith('/')) {
            return this.normalize(path);
        }
        return this.normalize(this.join(cwd, path));
    }
}

class DateTimeUtils {
    static now() {
        return Date.now();
    }

    static format(timestamp, format = 'YYYY-MM-DD HH:mm:ss') {
        const date = new Date(timestamp);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const seconds = String(date.getSeconds()).padStart(2, '0');

        return format
            .replace('YYYY', year)
            .replace('MM', month)
            .replace('DD', day)
            .replace('HH', hours)
            .replace('mm', minutes)
            .replace('ss', seconds);
    }

    static getUptime(startTime) {
        const elapsed = DateTimeUtils.now() - startTime;
        const seconds = Math.floor((elapsed / 1000) % 60);
        const minutes = Math.floor((elapsed / (1000 * 60)) % 60);
        const hours = Math.floor((elapsed / (1000 * 60 * 60)) % 24);
        const days = Math.floor(elapsed / (1000 * 60 * 60 * 24));

        if (days > 0) return `${days}d ${hours}h ${minutes}m`;
        if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
        if (minutes > 0) return `${minutes}m ${seconds}s`;
        return `${seconds}s`;
    }
}

class FormatUtils {
    static formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    static formatNumber(num) {
        return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    static leftPad(str, length, char = ' ') {
        return char.repeat(Math.max(0, length - str.length)) + str;
    }

    static rightPad(str, length, char = ' ') {
        return str + char.repeat(Math.max(0, length - str.length));
    }

    static centerText(str, width) {
        const padding = Math.max(0, Math.floor((width - str.length) / 2));
        return ' '.repeat(padding) + str;
    }

    static createTable(headers, rows) {
        const colWidths = headers.map((h, i) => {
            const maxLen = Math.max(h.length, ...rows.map(r => String(r[i] || '').length));
            return maxLen + 2;
        });

        let output = '';
        // Header
        output += headers.map((h, i) => FormatUtils.rightPad(h, colWidths[i])).join('') + '\n';
        output += colWidths.map(w => '-'.repeat(w)).join('') + '\n';
        // Rows
        for (let row of rows) {
            output += row.map((cell, i) => FormatUtils.rightPad(String(cell), colWidths[i])).join('') + '\n';
        }
        return output;
    }
}

// Export for use
window.Logger = Logger;
window.StringUtils = StringUtils;
window.ArrayUtils = ArrayUtils;
window.ObjectUtils = ObjectUtils;
window.FilePathUtils = FilePathUtils;
window.DateTimeUtils = DateTimeUtils;
window.FormatUtils = FormatUtils;
