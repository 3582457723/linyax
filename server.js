// ============================================
// Server.js - Node.js WebSocket Terminal Server
// Real Linux Backend for Linyax OS
// ============================================

import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { spawn, execSync } from 'child_process';
import { existsSync, readdirSync } from 'fs';
import { join } from 'path';
import cors from 'cors';
import pty from 'node-pty';

const app = express();
const PORT = process.env.PORT || 8080;
const WS_PORT = process.env.WS_PORT || 8081;

// Middleware
app.use(cors());
app.use(express.static('.'));
app.use(express.json());

// Track active terminals
const terminals = new Map();
let terminalCounter = 0;

// ============================================
// Create HTTP Server
// ============================================
const server = createServer(app);

// Serve static files and index.html
app.get('/', (req, res) => {
    res.sendFile(join(process.cwd(), 'index.html'));
});

app.listen(PORT, () => {
    console.log(`🌐 HTTP Server running on http://localhost:${PORT}`);
});

// ============================================
// WebSocket Terminal Server
// ============================================
const wss = new WebSocketServer({ port: WS_PORT });

console.log(`📡 WebSocket Server listening on ws://localhost:${WS_PORT}`);

wss.on('connection', (ws) => {
    const terminalId = ++terminalCounter;
    
    console.log(`[Terminal ${terminalId}] Client connected`);

    // Create a pseudo-terminal
    const ptyProcess = pty.spawn('/bin/bash', [], {
        name: 'xterm-256color',
        cols: 80,
        rows: 24,
        cwd: process.env.HOME || '/root',
        env: Object.assign({}, process.env, {
            TERM: 'xterm-256color',
            COLORTERM: 'truecolor'
        })
    });

    terminals.set(terminalId, {
        ptyProcess: ptyProcess,
        ws: ws,
        createdAt: new Date(),
        rows: 24,
        cols: 80
    });

    // Send data from PTY to WebSocket client
    ptyProcess.onData((data) => {
        try {
            ws.send(JSON.stringify({
                type: 'output',
                data: data
            }));
        } catch (e) {
            console.error(`[Terminal ${terminalId}] Error sending data:`, e.message);
        }
    });

    // Handle error
    ptyProcess.onExit(() => {
        console.log(`[Terminal ${terminalId}] Process exited`);
        terminals.delete(terminalId);
        ws.close();
    });

    // Send initial welcome message
    ws.send(JSON.stringify({
        type: 'welcome',
        message: `🐧 Linyax OS - Real Linux Terminal (Ubuntu 24.04 LTS)\n\nsudo, apt, npm, git, gcc, python3, docker, curl, wget - all available!\n\n`
    }));

    // Handle messages from client
    ws.on('message', (message) => {
        try {
            const parsed = JSON.parse(message);

            if (parsed.type === 'input') {
                // User typed something - send to PTY
                ptyProcess.write(parsed.data);
            } else if (parsed.type === 'resize') {
                // Terminal resize
                const terminal = terminals.get(terminalId);
                if (terminal) {
                    terminal.cols = parsed.cols;
                    terminal.rows = parsed.rows;
                    ptyProcess.resize(parsed.cols, parsed.rows);
                    console.log(`[Terminal ${terminalId}] Resized to ${parsed.cols}x${parsed.rows}`);
                }
            } else if (parsed.type === 'pwd') {
                // Get current working directory
                const terminal = terminals.get(terminalId);
                if (terminal) {
                    ws.send(JSON.stringify({
                        type: 'pwd_response',
                        cwd: ptyProcess.cwd || process.cwd()
                    }));
                }
            }
        } catch (e) {
            console.error(`[Terminal ${terminalId}] Error handling message:`, e.message);
        }
    });

    // Handle client close
    ws.on('close', () => {
        console.log(`[Terminal ${terminalId}] Client disconnected`);
        if (!ptyProcess.killed) {
            ptyProcess.kill();
        }
        terminals.delete(terminalId);
    });

    // Handle errors
    ws.on('error', (error) => {
        console.error(`[Terminal ${terminalId}] WebSocket error:`, error.message);
    });
});

// ============================================
// REST API Endpoints
// ============================================

app.get('/api/system-info', (req, res) => {
    try {
        const cpuinfo = execSync('grep -c "processor" /proc/cpuinfo').toString().trim();
        const meminfo = execSync('grep MemTotal /proc/meminfo').toString().trim();
        const uptime = execSync('uptime -p').toString().trim();
        const hostname = execSync('hostname').toString().trim();
        const kernel = execSync('uname -r').toString().trim();
        
        res.json({
            hostname,
            kernel,
            uptime,
            cpuCores: cpuinfo,
            memory: meminfo
        });
    } catch (e) {
        res.json({ error: e.message });
    }
});

app.get('/api/ls/:path(*)', (req, res) => {
    try {
        const path = req.params.path || '.';
        const output = execSync(`ls -lah "${path}"`).toString();
        res.json({ output });
    } catch (e) {
        res.json({ error: e.message });
    }
});

// ============================================
// Graceful Shutdown
// ============================================
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down server...');
    
    // Kill all PTY processes
    for (let [id, terminal] of terminals) {
        if (terminal.ptyProcess && !terminal.ptyProcess.killed) {
            terminal.ptyProcess.kill();
        }
        if (terminal.ws.readyState === 1) { // WebSocketServer.OPEN = 1
            terminal.ws.close();
        }
    }
    
    wss.close(() => {
        console.log('WebSocket server closed');
        process.exit(0);
    });
});

console.log(`
╔═══════════════════════════════════════════════════╗
║       🐧 Linyax OS - Real Linux Terminal         ║
║       Powered by Node.js + PTY + WebSocket        ║
╚═══════════════════════════════════════════════════╝

📍 Services:
   - HTTP Server: http://localhost:${PORT}
   - WebSocket:  ws://localhost:${WS_PORT}

✨ Features:
   ✓ Full x86_64 Linux shell (bash)
   ✓ sudo without password
   ✓ apt package manager
   ✓ npm & nodejs
   ✓ gcc/g++ compiler
   ✓ git version control
   ✓ curl/wget downloads
   ✓ docker (if installed)
   ✓ All standard Unix tools

Ready for connections...
`);
