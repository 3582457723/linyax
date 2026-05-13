// ============================================
// VM.js - Virtual Machine & Hardware Emulation
// ============================================

class VirtualHardware {
    constructor() {
        // CPU Configuration
        this.cpu = {
            cores: 1,
            frequency: 2400, // MHz
            usage: 0,
            processes: new Map(),
            temperature: 45, // Celsius
        };

        // Memory Configuration
        this.memory = {
            total: 512, // MB
            used: 0,
            free: 512,
            buffers: 10,
            cached: 20,
            allocations: new Map(),
        };

        // Storage Configuration
        this.storage = {
            total: 1024, // MB
            used: 0,
            free: 1024,
            readSpeed: 150, // MB/s
            writeSpeed: 100, // MB/s
        };

        // GPU Configuration
        this.gpu = {
            vram: 128, // MB
            vramUsed: 0,
            vramFree: 128,
            cores: 256,
            load: 0,
        };

        // System time tracking
        this.startTime = DateTimeUtils.now();
        this.running = true;

        // Simulation parameters
        this.processCounter = 0;
        this.updateInterval = 500; // ms
    }

    start() {
        Logger.info('Virtual Hardware initialized');
        this.cpuLoadSimulation();
        this.updateSystemStats();
    }

    cpuLoadSimulation() {
        if (this.running) {
            // Simulate CPU usage based on running processes
            let totalUsage = 0;
            for (let [, process] of this.cpu.processes) {
                totalUsage += process.usage;
            }
            this.cpu.usage = Math.min(100, totalUsage);

            // Simulate temperature
            this.cpu.temperature = 45 + (this.cpu.usage * 0.3);

            // Remove completed processes
            for (let [id, process] of this.cpu.processes) {
                if (DateTimeUtils.now() - process.startTime > process.duration) {
                    this.cpu.processes.delete(id);
                    // Free memory
                    this.memory.used -= process.memory;
                    this.memory.free += process.memory;
                }
            }

            setTimeout(() => this.cpuLoadSimulation(), 100);
        }
    }

    updateSystemStats() {
        if (this.running) {
            // Update GPU load (simulated)
            this.gpu.load = Math.max(0, this.gpu.load - 10 + Math.random() * 15);

            // Update storage based on VFS
            if (vfs && vfs.initialized) {
                vfs.getStorageStats().then(stats => {
                    this.storage.used = Math.round(stats.totalSize / 1024 / 1024);
                    this.storage.free = this.storage.total - this.storage.used;
                });
            }

            setTimeout(() => this.updateSystemStats(), this.updateInterval);
        }
    }

    allocateMemory(size, processId) {
        const sizeInMB = size;
        if (size > this.memory.free) {
            throw new Error(`Insufficient memory: requested ${sizeInMB}MB, available ${this.memory.free}MB`);
        }
        this.memory.used += sizeInMB;
        this.memory.free -= sizeInMB;
        this.memory.allocations.set(processId, sizeInMB);
        return processId;
    }

    freeMemory(processId) {
        const size = this.memory.allocations.get(processId);
        if (size) {
            this.memory.used -= size;
            this.memory.free += size;
            this.memory.allocations.delete(processId);
        }
    }

    startProcess(name, duration = 1000, cpuUsage = 10, memoryUsage = 5) {
        const processId = ++this.processCounter;
        const process = {
            pid: processId,
            name: name,
            startTime: DateTimeUtils.now(),
            duration: duration,
            usage: cpuUsage,
            memory: memoryUsage,
            status: 'running'
        };

        this.cpu.processes.set(processId, process);
        this.allocateMemory(memoryUsage, processId);

        Logger.info(`Process started [PID: ${processId}] - ${name}`);
        return processId;
    }

    allocateGPUMemory(size) {
        if (size > this.gpu.vramFree) {
            throw new Error(`Insufficient GPU memory`);
        }
        this.gpu.vramUsed += size;
        this.gpu.vramFree -= size;
        return this.gpu.vramUsed;
    }

    getSystemInfo() {
        return {
            hostname: 'linyax',
            kernel: 'Linux js1.0.0',
            uptime: DateTimeUtils.getUptime(this.startTime),
            cpu: ObjectUtils.clone(this.cpu),
            memory: ObjectUtils.clone(this.memory),
            storage: ObjectUtils.clone(this.storage),
            gpu: ObjectUtils.clone(this.gpu),
            processCount: this.cpu.processes.size,
        };
    }

    getProcessList() {
        const processes = [];
        for (let [, process] of this.cpu.processes) {
            processes.push(process);
        }
        return processes.sort((a, b) => a.pid - b.pid);
    }

    killProcess(pid) {
        const process = this.cpu.processes.get(pid);
        if (!process) {
            throw new Error(`Process not found: ${pid}`);
        }
        this.freeMemory(pid);
        this.cpu.processes.delete(pid);
        Logger.info(`Process killed [PID: ${pid}]`);
    }

    stop() {
        this.running = false;
        Logger.info('Virtual Hardware stopped');
    }
}

// Interrupt Request System
class IRQSystem {
    constructor() {
        this.interrupts = new Map();
        this.irqCounter = 0;
    }

    request(handler, data) {
        const irqId = ++this.irqCounter;
        this.interrupts.set(irqId, {
            id: irqId,
            handler: handler,
            data: data,
            timestamp: DateTimeUtils.now()
        });
        return irqId;
    }

    handle(irqId) {
        const irq = this.interrupts.get(irqId);
        if (irq) {
            const result = irq.handler(irq.data);
            this.interrupts.delete(irqId);
            return result;
        }
        return null;
    }

    listInterrupts() {
        return Array.from(this.interrupts.values());
    }
}

// Initialize global VM instances
const vm = new VirtualHardware();
const irqSystem = new IRQSystem();

window.vm = vm;
window.irqSystem = irqSystem;
