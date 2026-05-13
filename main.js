// ============================================
// Main.js - Application Entry Point & UI Handler
// ============================================

class LinyaxOS {
    constructor() {
        this.terminal = document.getElementById('terminal');
        this.terminalOutput = document.getElementById('terminalOutput');
        this.commandInput = document.getElementById('commandInput');
        this.clearBtn = document.getElementById('clearBtn');
        this.saveBtn = document.getElementById('saveBtn');
        this.loadBtn = document.getElementById('loadBtn');

        this.initializeEventListeners();
    }

    initializeEventListeners() {
        this.commandInput.addEventListener('keypress', (e) => this.handleKeyPress(e));
        this.commandInput.addEventListener('keydown', (e) => this.handleKeyDown(e));
        this.clearBtn.addEventListener('click', () => this.clearTerminal());
        this.saveBtn.addEventListener('click', () => this.saveState());
        this.loadBtn.addEventListener('click', () => this.loadState());
    }

    handleKeyPress(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            this.executeCommand();
        }
    }

    handleKeyDown(e) {
        if (e.key === 'ArrowUp') {
            e.preventDefault();
            const cmd = shell.getNextHistoryCommand();
            if (cmd) this.commandInput.value = cmd;
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            const cmd = shell.getPreviousHistoryCommand();
            this.commandInput.value = cmd;
        } else if (e.key === 'Tab') {
            e.preventDefault();
            // Tab completion could go here
        }
    }

    async executeCommand() {
        const input = this.commandInput.value;
        this.commandInput.value = '';

        // Display the prompt and command
        this.appendPromptLine(input);

        try {
            const output = await shell.executeCommand(input);

            if (output === '__CLEAR__') {
                this.clearTerminal();
            } else if (output) {
                this.appendOutput(output);
            }
        } catch (e) {
            this.appendError(`Error: ${e.message}`);
        }

        // Update system stats
        this.updateSystemStats();

        // Scroll to bottom
        this.terminal.scrollTop = this.terminal.scrollHeight;
    }

    appendPromptLine(command) {
        const line = document.createElement('div');
        line.className = 'command-line';
        
        const prompt = document.createElement('span');
        prompt.className = 'command-prompt';
        prompt.textContent = `${shell.environmentVariables['USER']}@${shell.environmentVariables['HOSTNAME']}:${shell.currentDirectory}# `;
        
        const cmd = document.createElement('span');
        cmd.className = 'command-text';
        cmd.textContent = command;
        
        line.appendChild(prompt);
        line.appendChild(cmd);
        this.terminalOutput.appendChild(line);
    }

    appendOutput(output) {
        const lines = output.split('\n');
        for (let line of lines) {
            if (line.trim()) {
                const div = document.createElement('div');
                div.className = 'command-output';
                div.textContent = line;
                this.terminalOutput.appendChild(div);
            }
        }
    }

    appendError(error) {
        const div = document.createElement('div');
        div.className = 'command-output command-error';
        div.textContent = error;
        this.terminalOutput.appendChild(div);
    }

    appendSuccess(message) {
        const div = document.createElement('div');
        div.className = 'command-output command-success';
        div.textContent = message;
        this.terminalOutput.appendChild(div);
    }

    clearTerminal() {
        this.terminalOutput.innerHTML = '';
    }

    updateSystemStats() {
        // Update CPU
        document.getElementById('cpuCores').textContent = vm.cpu.cores;
        document.getElementById('cpuUsage').textContent = Math.round(vm.cpu.usage);
        document.getElementById('cpuProgress').style.width = vm.cpu.usage + '%';

        // Update Memory
        document.getElementById('memUsed').textContent = vm.memory.used;
        const memPercent = (vm.memory.used / vm.memory.total) * 100;
        document.getElementById('memProgress').style.width = memPercent + '%';

        // Update Storage
        document.getElementById('storageUsed').textContent = vm.storage.used;
        const storPercent = (vm.storage.used / vm.storage.total) * 100;
        document.getElementById('storageProgress').style.width = storPercent + '%';

        // Update GPU
        document.getElementById('gpuLoad').textContent = Math.round(vm.gpu.load);
        document.getElementById('gpuProgress').style.width = Math.round(vm.gpu.load) + '%';

        // Update uptime
        const info = vm.getSystemInfo();
        document.getElementById('uptime').textContent = `Uptime: ${info.uptime}`;
    }

    saveState() {
        const state = {
            timestamp: DateTimeUtils.now(),
            workingDirectory: shell.currentDirectory,
            environmentVariables: ObjectUtils.clone(shell.environmentVariables),
            commandHistory: [...shell.commandHistory],
        };

        const savedStates = JSON.parse(localStorage.getItem('linyaxStates') || '[]');
        savedStates.push(state);
        localStorage.setItem('linyaxStates', JSON.stringify(savedStates));

        this.appendSuccess(`State saved at ${DateTimeUtils.format(state.timestamp)}`);
    }

    loadState() {
        const savedStates = JSON.parse(localStorage.getItem('linyaxStates') || '[]');

        if (savedStates.length === 0) {
            this.appendError('No saved states found');
            return;
        }

        const lastState = savedStates[savedStates.length - 1];
        shell.currentDirectory = lastState.workingDirectory;
        shell.environmentVariables = ObjectUtils.clone(lastState.environmentVariables);
        shell.commandHistory = [...lastState.commandHistory];

        this.appendSuccess(`State loaded from ${DateTimeUtils.format(lastState.timestamp)}`);
    }

    exportDatabaseAsJSON() {
        if (!vfs.db) {
            this.appendError('Database not initialized');
            return;
        }

        const transaction = vfs.db.transaction([vfs.storeName], 'readonly');
        const store = transaction.objectStore(vfs.storeName);
        const request = store.getAll();

        request.onsuccess = () => {
            const data = {
                version: '1.0.0',
                exportDate: DateTimeUtils.format(DateTimeUtils.now()),
                files: request.result
            };

            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `linyax-backup-${DateTimeUtils.format(DateTimeUtils.now(), 'YYYY-MM-DD-HHmmss')}.json`;
            a.click();
            URL.revokeObjectURL(url);

            this.appendSuccess('Database exported successfully');
        };
    }
}

// Application entry point
let app;

async function initializeApplication() {
    try {
        // Try to initialize real Linux terminal via WebSocket
        console.log('Initializing Linyax OS...');
        
        if (window.initializeRealTerminal) {
            console.log('Attempting to connect to real Linux terminal...');
            await window.initializeRealTerminal();
            console.log('✅ Real Linux terminal initialized!');
            return; // Success - use real terminal
        }

        // Fallback: Initialize Virtual File System
        await vfs.init();
        Logger.info('Virtual File System ready');

        // Initialize Virtual Network Stack
        networkStack.initialize();
        Logger.info('Virtual Network Stack ready');

        // Initialize Virtual Hardware
        vm.start();

        // Initialize the UI
        app = new LinyaxOS();
        app.appendSuccess('Linyax OS (Simulated) started successfully!');
        app.updateSystemStats();

        // Set focus to input
        app.commandInput.focus();

        Logger.info('Application ready (simulated mode)');

    } catch (e) {
        console.error('Failed to initialize application:', e);
        alert('Failed to initialize Linyax OS: ' + e.message);
    }
}

// Start when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeApplication);
} else {
    initializeApplication();
}

// Graceful shutdown
window.addEventListener('beforeunload', () => {
    vm.stop();
    Logger.info('Application shutdown');
});
