// ============================================
// Terminal Client - WebSocket Connection
// ============================================

class TerminalClient {
    constructor(containerId = 'terminal') {
        this.container = document.getElementById(containerId);
        this.ws = null;
        this.isConnected = false;
        this.buffer = '';
        this.wsUrl = `ws://${window.location.hostname}:8081`;
        this.outputDiv = document.getElementById('terminalOutput');
        this.inputField = document.getElementById('commandInput');
        this.cols = 80;
        this.rows = 24;
    }

    async connect() {
        return new Promise((resolve, reject) => {
            try {
                this.ws = new WebSocket(this.wsUrl);

                this.ws.onopen = () => {
                    console.log('✅ Connected to real Linux terminal');
                    this.isConnected = true;
                    this.showStatus('✓ Connected to real Linux', 'success');
                    resolve();
                };

                this.ws.onmessage = (event) => {
                    const message = JSON.parse(event.data);
                    this.handleMessage(message);
                };

                this.ws.onerror = (error) => {
                    console.error('WebSocket error:', error);
                    this.showStatus('✗ Connection error', 'error');
                    reject(error);
                };

                this.ws.onclose = () => {
                    console.log('Disconnected from server');
                    this.isConnected = false;
                    this.showStatus('✗ Disconnected', 'error');
                };
            } catch (e) {
                console.error('Failed to create WebSocket:', e);
                reject(e);
            }
        });
    }

    handleMessage(message) {
        if (message.type === 'welcome') {
            this.appendToTerminal(message.message, 'welcome');
        } else if (message.type === 'output') {
            this.appendToTerminal(message.data);
        } else if (message.type === 'pwd_response') {
            console.log('Current directory:', message.cwd);
        }
    }

    appendToTerminal(data, className = '') {
        // Parse ANSI escape sequences for colors
        const ansiRegex = /\x1B[[0-9;]*m/g;
        
        // For now, just clean the ANSI codes and display
        let cleanData = data.replace(ansiRegex, '');

        // Split by newlines and create div for each line
        const lines = cleanData.split('\n');
        
        for (let line of lines) {
            if (line.length > 0 || lines.length > 1) {
                const div = document.createElement('div');
                div.className = `command-output ${className}`;
                div.textContent = line;
                div.style.whiteSpace = 'pre-wrap';
                div.style.wordWrap = 'break-word';
                this.outputDiv.appendChild(div);
            }
        }

        // Auto-scroll to bottom
        if (this.container) {
            this.container.scrollTop = this.container.scrollHeight;
        }
    }

    sendInput(data) {
        if (this.isConnected && this.ws) {
            this.ws.send(JSON.stringify({
                type: 'input',
                data: data
            }));
        }
    }

    sendRawInput(data) {
        if (this.isConnected && this.ws) {
            this.ws.send(JSON.stringify({
                type: 'input',
                data: data
            }));
        }
    }

    resize(cols, rows) {
        if (this.isConnected && this.ws) {
            this.cols = cols;
            this.rows = rows;
            this.ws.send(JSON.stringify({
                type: 'resize',
                cols: cols,
                rows: rows
            }));
        }
    }

    showStatus(message, type) {
        const statusDiv = document.createElement('div');
        statusDiv.style.cssText = `
            padding: 10px;
            margin: 5px;
            border-radius: 4px;
            font-weight: bold;
        `;
        
        if (type === 'success') {
            statusDiv.style.background = '#22cc44';
            statusDiv.style.color = '#fff';
        } else if (type === 'error') {
            statusDiv.style.background = '#cc2244';
            statusDiv.style.color = '#fff';
        }
        
        statusDiv.textContent = message;
        this.outputDiv.insertBefore(statusDiv, this.outputDiv.firstChild);
    }

    disconnect() {
        if (this.ws) {
            this.ws.close();
        }
    }
}

// Global terminal client instance
let terminalClient = null;

async function initializeRealTerminal() {
    try {
        terminalClient = new TerminalClient('terminal');
        
        // Try to connect to real Linux terminal
        try {
            await terminalClient.connect();
            setupRealTerminalInput();
        } catch (e) {
            console.warn('Real Linux terminal not available:', e.message);
            console.log('Falling back to simulated terminal');
            // Fallback to simulated shell if server not available
        }
    } catch (e) {
        console.error('Failed to initialize terminal:', e);
    }
}

function setupRealTerminalInput() {
    const commandInput = document.getElementById('commandInput');
    
    commandInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const input = commandInput.value;
            commandInput.value = '';
            
            // Send to real terminal including newline
            terminalClient.sendInput(input + '\n');
        }
    });

    commandInput.addEventListener('keydown', (e) => {
        // Handle special keys
        if (e.key === 'Backspace') {
            terminalClient.sendInput('\b');
        } else if (e.key === 'Tab') {
            e.preventDefault();
            terminalClient.sendInput('\t');
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            terminalClient.sendInput('\x1b[A');
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            terminalClient.sendInput('\x1b[B');
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            terminalClient.sendInput('\x1b[C');
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            terminalClient.sendInput('\x1b[D');
        }
    });

    // Handle paste events
    commandInput.addEventListener('paste', (e) => {
        e.preventDefault();
        const text = e.clipboardData.getData('text');
        terminalClient.sendInput(text);
    });
}

// Export for use
window.TerminalClient = TerminalClient;
window.initializeRealTerminal = initializeRealTerminal;
