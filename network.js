// ============================================
// Network.js - Virtual Network Stack & NAT
// ============================================

class VirtualNIC {
    constructor(name, ipAddress, netmask = '255.255.0.0', gateway = '172.17.0.1') {
        this.name = name;
        this.ipAddress = ipAddress;
        this.netmask = netmask;
        this.gateway = gateway;
        this.macAddress = this.generateMACAddress();
        this.mtu = 1500;
        this.enabled = true;
        this.statistics = {
            packetsSent: 0,
            packetsReceived: 0,
            bytesSent: 0,
            bytesReceived: 0,
            errors: 0
        };
    }

    generateMACAddress() {
        const bytes = [0x52, 0x54]; // QEMU prefix
        for (let i = 0; i < 4; i++) {
            bytes.push(Math.floor(Math.random() * 256));
        }
        return bytes.map(b => b.toString(16).padStart(2, '0')).join(':');
    }

    recordPacketSent(size) {
        this.statistics.packetsSent++;
        this.statistics.bytesSent += size;
    }

    recordPacketReceived(size) {
        this.statistics.packetsReceived++;
        this.statistics.bytesReceived += size;
    }

    getInfo() {
        return {
            name: this.name,
            ipAddress: this.ipAddress,
            netmask: this.netmask,
            gateway: this.gateway,
            macAddress: this.macAddress,
            mtu: this.mtu,
            up: this.enabled,
            statistics: ObjectUtils.clone(this.statistics)
        };
    }
}

class DHCPServer {
    constructor() {
        this.leases = new Map();
        this.poolStart = '172.17.0.2';
        this.poolEnd = '172.17.255.254';
        this.leaseTime = 3600000; // 1 hour
        this.nextIP = '172.17.0.2';
    }

    ipToNumber(ip) {
        return ip.split('.').reduce((acc, octet) => (acc << 8) + parseInt(octet), 0);
    }

    numberToIP(num) {
        return [
            (num >>> 24) & 0xFF,
            (num >>> 16) & 0xFF,
            (num >>> 8) & 0xFF,
            num & 0xFF
        ].join('.');
    }

    requestLease(macAddress) {
        // Check for existing lease
        if (this.leases.has(macAddress)) {
            const lease = this.leases.get(macAddress);
            if (lease.expiresAt > DateTimeUtils.now()) {
                return lease;
            }
        }

        // Allocate new IP
        const ipNum = this.ipToNumber(this.nextIP);
        const poolEndNum = this.ipToNumber(this.poolEnd);

        if (ipNum > poolEndNum) {
            throw new Error('DHCP pool exhausted');
        }

        const ip = this.nextIP;
        this.nextIP = this.numberToIP(ipNum + 1);

        const lease = {
            macAddress: macAddress,
            ipAddress: ip,
            gateway: '172.17.0.1',
            dns: ['8.8.8.8', '8.8.4.4'],
            netmask: '255.255.0.0',
            leaseTime: this.leaseTime,
            issuedAt: DateTimeUtils.now(),
            expiresAt: DateTimeUtils.now() + this.leaseTime
        };

        this.leases.set(macAddress, lease);
        Logger.debug(`DHCP lease issued: ${ip} to ${macAddress}`);
        return lease;
    }

    releaseLease(macAddress) {
        this.leases.delete(macAddress);
        Logger.debug(`DHCP lease released for ${macAddress}`);
    }
}

class DNSResolver {
    constructor() {
        this.cache = new Map();
        this.publicDNS = ['8.8.8.8', '8.8.4.4', '1.1.1.1'];
    }

    async resolve(hostname) {
        // Check cache
        if (this.cache.has(hostname)) {
            const cached = this.cache.get(hostname);
            if (cached.expiresAt > DateTimeUtils.now()) {
                return cached.address;
            }
        }

        // Special local resolutions
        if (hostname === 'localhost' || hostname === 'localhost.localdomain') {
            return '127.0.0.1';
        }

        if (hostname === 'linyax' || hostname === 'linyax.local') {
            return '172.17.0.2';
        }

        // Simulate DNS resolution (without actual network access)
        // In real implementation, this would use fetch to a public DNS API
        try {
            const address = await this.simulateDNSLookup(hostname);
            
            // Cache result for 5 minutes
            this.cache.set(hostname, {
                address: address,
                expiresAt: DateTimeUtils.now() + 300000
            });

            return address;
        } catch (e) {
            Logger.warn(`DNS resolution failed for ${hostname}`);
            throw new Error(`Cannot resolve hostname: ${hostname}`);
        }
    }

    async simulateDNSLookup(hostname) {
        // This simulates DNS lookup without making actual requests
        // In a real scenario, you might use a DNS API service
        return new Promise((resolve, reject) => {
            setTimeout(() => {
                // Simple hash-based pseudo-random IP generation for simulation
                const hash = hostname.split('').reduce((a, b) => {
                    a = ((a << 5) - a) + b.charCodeAt(0);
                    return a & a;
                }, 0);

                const octets = [
                    (hash & 0xFF000000) >> 24,
                    (hash & 0xFF0000) >> 16,
                    (hash & 0xFF00) >> 8,
                    hash & 0xFF
                ];

                // Ensure valid IP range (203.0.113.0/24 - TEST-NET-3 reserved)
                octets[0] = Math.abs(octets[0]) % 256;
                if (octets[0] === 0) octets[0] = 1;
                octets[1] = Math.abs(octets[1]) % 256;
                octets[2] = Math.abs(octets[2]) % 256;
                octets[3] = Math.abs(octets[3]) % 256;
                if (octets[3] === 0) octets[3] = 1;

                resolve(octets.join('.'));
            }, Math.random() * 100);
        });
    }

    clearCache() {
        this.cache.clear();
    }
}

class NAT {
    constructor() {
        this.portMappings = new Map();
        this.nextPort = 1024;
        this.maxPort = 65535;
        this.connections = new Map();
    }

    allocatePort() {
        if (this.nextPort > this.maxPort) {
            this.nextPort = 1024;
        }
        return this.nextPort++;
    }

    createMapping(internalIP, internalPort, externalPort, protocol = 'tcp') {
        const mappingKey = `${internalIP}:${internalPort}`;
        const mapping = {
            internalIP: internalIP,
            internalPort: internalPort,
            externalPort: externalPort,
            protocol: protocol,
            createdAt: DateTimeUtils.now(),
            packetsForwarded: 0
        };

        this.portMappings.set(mappingKey, mapping);
        Logger.debug(`NAT mapping created: ${internalIP}:${internalPort} -> :${externalPort}`);
        return mapping;
    }

    removeMapping(internalIP, internalPort) {
        const key = `${internalIP}:${internalPort}`;
        this.portMappings.delete(key);
    }

    getMapping(internalIP, internalPort) {
        return this.portMappings.get(`${internalIP}:${internalPort}`);
    }

    listMappings() {
        return Array.from(this.portMappings.values());
    }

    recordConnection(internalIP, externalHost, trackingId) {
        this.connections.set(trackingId, {
            internalIP: internalIP,
            externalHost: externalHost,
            timestamp: DateTimeUtils.now(),
            status: 'established'
        });

        return trackingId;
    }

    closeConnection(trackingId) {
        const conn = this.connections.get(trackingId);
        if (conn) {
            conn.status = 'closed';
        }
    }

    listConnections() {
        return Array.from(this.connections.values());
    }
}

class VirtualNetworkStack {
    constructor() {
        this.nics = new Map();
        this.dhcpServer = new DHCPServer();
        this.dnsResolver = new DNSResolver();
        this.nat = new NAT();
        this.routingTable = [];
        this.initialized = false;
    }

    initialize() {
        // Create default NIC
        const eth0 = new VirtualNIC('eth0', '172.17.0.2', '255.255.0.0', '172.17.0.1');
        this.nics.set('eth0', eth0);

        // Add default route
        this.addRoute('0.0.0.0', '0.0.0.0', '172.17.0.1', 'eth0', 0);

        this.initialized = true;
        Logger.info('Virtual Network Stack initialized');
    }

    addRoute(destination, netmask, gateway, interface, metric = 0) {
        this.routingTable.push({
            destination: destination,
            netmask: netmask,
            gateway: gateway,
            interface: interface,
            metric: metric,
            createdAt: DateTimeUtils.now()
        });
    }

    getNIC(name) {
        return this.nics.get(name);
    }

    getAllNICs() {
        return Array.from(this.nics.values());
    }

    getNetworkStats() {
        let totalPacketsSent = 0;
        let totalPacketsReceived = 0;
        let totalBytesSent = 0;
        let totalBytesReceived = 0;

        for (let [, nic] of this.nics) {
            const stats = nic.statistics;
            totalPacketsSent += stats.packetsSent;
            totalPacketsReceived += stats.packetsReceived;
            totalBytesSent += stats.bytesSent;
            totalBytesReceived += stats.bytesReceived;
        }

        return {
            packetsSent: totalPacketsSent,
            packetsReceived: totalPacketsReceived,
            bytesSent: totalBytesSent,
            bytesReceived: totalBytesReceived,
            interfaces: Array.from(this.nics.values()).map(nic => nic.getInfo())
        };
    }

    async ping(host, count = 4, timeout = 5000) {
        const results = [];

        for (let i = 0; i < count; i++) {
            try {
                const startTime = DateTimeUtils.now();
                await this.dnsResolver.resolve(host);
                const endTime = DateTimeUtils.now();
                const rtt = endTime - startTime;

                results.push({
                    seq: i + 1,
                    host: host,
                    time: rtt,
                    status: 'success'
                });

                const eth0 = this.getNIC('eth0');
                eth0.recordPacketSent(32);
                eth0.recordPacketReceived(32);
            } catch (e) {
                results.push({
                    seq: i + 1,
                    host: host,
                    status: 'timeout'
                });
            }
        }

        return results;
    }

    async curl(url, options = {}) {
        try {
            const method = options.method || 'GET';
            const headers = options.headers || {};

            const eth0 = this.getNIC('eth0');

            // Record outgoing request
            eth0.recordPacketSent(Math.random() * 1000 + 100);

            const response = await fetch(url, {
                method: method,
                headers: headers,
                body: options.body || null
            });

            // Record incoming response
            const content = await response.text();
            eth0.recordPacketReceived(new Blob([content]).size);

            return {
                status: response.status,
                statusText: response.statusText,
                headers: Object.fromEntries(response.headers),
                body: content
            };
        } catch (e) {
            const eth0 = this.getNIC('eth0');
            eth0.statistics.errors++;
            throw e;
        }
    }

    async wget(url, options = {}) {
        // wget は curl のようなものだがファイルダウンロード
        return this.curl(url, Object.assign({ method: 'GET' }, options));
    }
}

// Initialize global network stack
const networkStack = new VirtualNetworkStack();
window.networkStack = networkStack;
