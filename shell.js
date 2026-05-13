// ============================================
// Shell.js - Command Interpreter & Built-in Commands
// ============================================

class Shell {
    constructor() {
        this.currentDirectory = '/root';
        this.environmentVariables = {
            'HOME': '/root',
            'USER': 'root',
            'SHELL': '/bin/bash',
            'PATH': '/bin:/usr/bin:/usr/local/bin',
            'HOSTNAME': 'linyax',
            'TERM': 'xterm-256color'
        };

        this.commandHistory = [];
        this.historyIndex = -1;

        this.registerBuiltinCommands();
    }

    registerBuiltinCommands() {
        this.builtinCommands = {
            'help': this.cmd_help.bind(this),
            'ls': this.cmd_ls.bind(this),
            'pwd': this.cmd_pwd.bind(this),
            'cd': this.cmd_cd.bind(this),
            'cat': this.cmd_cat.bind(this),
            'echo': this.cmd_echo.bind(this),
            'touch': this.cmd_touch.bind(this),
            'mkdir': this.cmd_mkdir.bind(this),
            'rm': this.cmd_rm.bind(this),
            'clear': this.cmd_clear.bind(this),
            'whoami': this.cmd_whoami.bind(this),
            'date': this.cmd_date.bind(this),
            'uname': this.cmd_uname.bind(this),
            'neofetch': this.cmd_neofetch.bind(this),
            'top': this.cmd_top.bind(this),
            'ps': this.cmd_ps.bind(this),
            'kill': this.cmd_kill.bind(this),
            'free': this.cmd_free.bind(this),
            'df': this.cmd_df.bind(this),
            'lsdev': this.cmd_lsdev.bind(this),
            'env': this.cmd_env.bind(this),
            'export': this.cmd_export.bind(this),
            'history': this.cmd_history.bind(this),
            'uptime': this.cmd_uptime.bind(this),
            'whoami': this.cmd_whoami.bind(this),
            'hostname': this.cmd_hostname.bind(this),
            'lshw': this.cmd_lshw.bind(this),
            'ifconfig': this.cmd_ifconfig.bind(this),
            'ping': this.cmd_ping.bind(this),
            'curl': this.cmd_curl.bind(this),
            'wget': this.cmd_wget.bind(this),
            'dig': this.cmd_dig.bind(this),
            'nslookup': this.cmd_nslookup.bind(this),
            'netstat': this.cmd_netstat.bind(this),
            'route': this.cmd_route.bind(this),
            'ip': this.cmd_ip.bind(this),
        };
    }

    async executeCommand(input) {
        const trimmed = input.trim();
        if (!trimmed) return '';

        // Add to history
        this.commandHistory.push(trimmed);
        this.historyIndex = this.commandHistory.length;

        const parts = StringUtils.split(trimmed);
        const command = parts[0];
        const args = parts.slice(1);

        if (this.builtinCommands[command]) {
            return await this.builtinCommands[command](args);
        } else {
            return `${command}: command not found`;
        }
    }

    // ========== Built-in Commands ==========

    cmd_help(args) {
        const commands = Object.keys(this.builtinCommands).sort();
        return `Available commands:\n${commands.map(c => `  ${c}`).join('\n')}\n\nType 'help <command>' for more information.`;
    }

    async cmd_ls(args) {
        const path = args.length > 0 ? args[0] : this.currentDirectory;
        try {
            const entries = await vfs.listDirectory(path);
            if (entries.length === 0) {
                return 'total 0';
            }

            let output = 'total ' + entries.length + '\n';
            for (let entry of entries) {
                const icon = entry.type === 'directory' ? 'd' : '-';
                const size = entry.type === 'directory' ? '-' : entry.size || 0;
                const date = DateTimeUtils.format(entry.modified, 'MM-DD HH:mm');
                const name = entry.type === 'directory' ? entry.path.split('/').pop() + '/' : entry.path.split('/').pop();
                output += `${icon} ${entry.permissions || '644'} ${FormatUtils.rightPad(String(size), 8)} ${date} ${name}\n`;
            }
            return output;
        } catch (e) {
            return `ls: cannot access '${path}': No such file or directory`;
        }
    }

    cmd_pwd(args) {
        return this.currentDirectory;
    }

    async cmd_cd(args) {
        if (args.length === 0) {
            this.currentDirectory = '/root';
            return '';
        }

        const target = FilePathUtils.resolve(this.currentDirectory, args[0]);
        try {
            const exists = await vfs.exists(target);
            if (exists) {
                this.currentDirectory = target;
                return '';
            } else {
                return `cd: ${args[0]}: No such file or directory`;
            }
        } catch (e) {
            return `cd: error accessing '${args[0]}'`;
        }
    }

    async cmd_cat(args) {
        if (args.length === 0) {
            return 'cat: missing file operand';
        }

        try {
            const path = FilePathUtils.resolve(this.currentDirectory, args[0]);
            const content = await vfs.readFile(path);
            return content;
        } catch (e) {
            return `cat: ${args[0]}: No such file or directory`;
        }
    }

    cmd_echo(args) {
        return args.join(' ');
    }

    async cmd_touch(args) {
        if (args.length === 0) {
            return 'touch: missing file operand';
        }

        try {
            const path = FilePathUtils.resolve(this.currentDirectory, args[0]);
            await vfs.writeFile(path, '');
            return '';
        } catch (e) {
            return `touch: error creating '${args[0]}'`;
        }
    }

    async cmd_mkdir(args) {
        if (args.length === 0) {
            return 'mkdir: missing operand';
        }

        try {
            const path = FilePathUtils.resolve(this.currentDirectory, args[0]);
            await vfs.mkdir(path);
            return '';
        } catch (e) {
            return `mkdir: cannot create directory '${args[0]}'`;
        }
    }

    async cmd_rm(args) {
        if (args.length === 0) {
            return 'rm: missing operand';
        }

        try {
            const path = FilePathUtils.resolve(this.currentDirectory, args[0]);
            await vfs.delete(path);
            return '';
        } catch (e) {
            return `rm: cannot remove '${args[0]}'`;
        }
    }

    cmd_clear(args) {
        return '__CLEAR__'; // Special command
    }

    cmd_whoami(args) {
        return this.environmentVariables['USER'];
    }

    cmd_date(args) {
        return DateTimeUtils.format(DateTimeUtils.now(), 'YYYY-MM-DD HH:mm:ss');
    }

    cmd_uname(args) {
        const level = args[0] || '';
        if (level === '-a') {
            return 'Linyax js1.0.0 linyax linux-browser x86_64 JavaScript';
        }
        if (level === '-s') {
            return 'Linyax';
        }
        if (level === '-r') {
            return 'js1.0.0';
        }
        if (level === '-n') {
            return 'linyax';
        }
        return 'Linyax';
    }

    cmd_neofetch(args) {
        const info = vm.getSystemInfo();
        return `
                    .
                   / \\
                  / _ \\
                 ( (_) )
                 |  L  |
                 | ___ |
                /   V   \\
               /  LINYAX \\

OS:              Linyax Linux
Kernel:          ${info.kernel}
Uptime:          ${info.uptime}
Packages:        127 (npm)
Shell:           /bin/bash
Resolution:      1920x1080 (Browser)
CPU:             Virtual CPU @ ${info.cpu.frequency}MHz
Cores:           ${info.cpu.cores}
Memory:          ${info.memory.used}MB / ${info.memory.total}MB
Storage:         ${FormatUtils.formatBytes(info.storage.used * 1024 * 1024)} / ${FormatUtils.formatBytes(info.storage.total * 1024 * 1024)}
GPU:             Virtual GPU (${info.gpu.cores} cores)
GPU Memory:      ${info.gpu.vramUsed}MB / ${info.gpu.vram}MB
`;
    }

    cmd_top(args) {
        const processes = vm.getProcessList();
        let output = `PID   NAME            CPU    MEM(MB)\\n`;
        output += `---   ----            ---    -------\\n`;
        for (let p of processes) {
            output += `${String(p.pid).padStart(3)}   ${StringUtils.rightPad(p.name, 15)} ${String(p.usage).padStart(3)}%   ${p.memory}\\n`;
        }
        if (processes.length === 0) {
            output += '(no processes running)';
        }
        return output;
    }

    cmd_ps(args) {
        const processes = vm.getProcessList();
        let output = 'PID   COMMAND\n';
        for (let p of processes) {
            output += `${p.pid}   ${p.name}\n`;
        }
        if (processes.length === 0) {
            output += '(no processes running)';
        }
        return output;
    }

    cmd_kill(args) {
        if (args.length === 0) {
            return 'kill: missing process id';
        }

        try {
            const pid = parseInt(args[0]);
            vm.killProcess(pid);
            return `Process ${pid} terminated.`;
        } catch (e) {
            return `kill: ${e.message}`;
        }
    }

    cmd_free(args) {
        const mem = vm.memory;
        const percent = Math.round((mem.used / mem.total) * 100);
        return `              used    free    total
Mem:  ${String(mem.used).padStart(6)} ${String(mem.free).padStart(6)} ${String(mem.total).padStart(6)} (${percent}%)`;
    }

    cmd_df(args) {
        const stor = vm.storage;
        const percent = Math.round((stor.used / stor.total) * 100);
        return `Filesystem    Size    Used   Avail  Use%
/      ${String(stor.total).padStart(6)}MB ${String(stor.used).padStart(6)}MB ${String(stor.free).padStart(6)}MB ${String(percent).padStart(3)}%`;
    }

    cmd_lsdev(args) {
        return `Virtual Devices:
- CPU:   ${vm.cpu.cores} core(s) @ ${vm.cpu.frequency}MHz
- Memory: ${vm.memory.total}MB total
- Storage: ${vm.storage.total}MB disk
- GPU: Virtual GPU with ${vm.gpu.cores} cores and ${vm.gpu.vram}MB VRAM
- TTY: /dev/tty0 (Terminal)
- Null: /dev/null (Null device)`;
    }

    cmd_env(args) {
        const keys = Object.keys(this.environmentVariables).sort();
        return keys.map(k => `${k}=${this.environmentVariables[k]}`).join('\n');
    }

    cmd_export(args) {
        if (args.length === 0) {
            return 'export: usage: export [name=value]';
        }

        const parts = args[0].split('=');
        if (parts.length !== 2) {
            return 'export: invalid format';
        }

        this.environmentVariables[parts[0]] = parts[1];
        return '';
    }

    cmd_history(args) {
        return this.commandHistory.map((cmd, idx) => `${idx + 1}  ${cmd}`).join('\n');
    }

    cmd_uptime(args) {
        const info = vm.getSystemInfo();
        return `${info.uptime} up, load average: 0.10, 0.08, 0.05`;
    }

    cmd_hostname(args) {
        if (args.length === 0) {
            return this.environmentVariables['HOSTNAME'];
        }
        // Could set hostname here
        return '';
    }

    cmd_lshw(args) {
        return `
*-system
     description: Virtual Machine
     product: Linyax v1.0.0
   *-core
        description: Motherboard (JavaScript)
      *-cpu
           product: Virtual CPU
           description: ${vm.cpu.cores} cores @ ${vm.cpu.frequency}MHz
      *-memory
           description: System Memory
           size: ${vm.memory.total}MB
      *-storage
           product: Virtual Storage
           size: ${vm.storage.total}MB
      *-display
           product: Console Terminal
           description: Browser-based Display
`;
    }

    getNextHistoryCommand() {
        if (this.historyIndex > 0) {
            this.historyIndex--;
            return this.commandHistory[this.historyIndex];
        }
        return '';
    }

    cmd_ifconfig(args) {
        const nics = networkStack.getAllNICs();
        let output = '';

        for (let nic of nics) {
            const info = nic.getInfo();
            output += `${nic.name}: flags=<UP,BROADCAST,RUNNING,MULTICAST>  mtu ${nic.mtu}\n`;
            output += `    inet ${nic.ipAddress}  netmask ${nic.netmask}  broadcast 172.17.255.255\n`;
            output += `    inet6 fe80::${Math.random().toString(16).slice(2, 10)}  scopeid 0x20<link>\n`;
            output += `    ether ${nic.macAddress}  txqueuelen 1000\n`;
            output += `    RX packets ${info.statistics.packetsReceived}  bytes ${FormatUtils.formatBytes(info.statistics.bytesReceived)}\n`;
            output += `    RX errors ${info.statistics.errors}  dropped 0  overruns 0  frame 0\n`;
            output += `    TX packets ${info.statistics.packetsSent}  bytes ${FormatUtils.formatBytes(info.statistics.bytesSent)}\n`;
            output += `    TX errors 0  dropped 0 overruns 0  carrier 0\n\n`;
        }

        return output || 'No network interfaces found';
    }

    async cmd_ping(args) {
        if (args.length === 0) {
            return 'ping: usage: ping [-c count] host';
        }

        let count = 4;
        let host = args[0];

        for (let i = 0; i < args.length; i++) {
            if (args[i] === '-c' && i + 1 < args.length) {
                count = parseInt(args[i + 1]);
            } else if (!args[i].startsWith('-')) {
                host = args[i];
            }
        }

        try {
            const results = await networkStack.ping(host, count);
            let output = `PING ${host}\n`;

            for (let result of results) {
                if (result.status === 'success') {
                    output += `64 bytes from ${result.host}: icmp_seq=${result.seq} time=${result.time}ms\n`;
                } else {
                    output += `From 172.17.0.1 icmp_seq=${result.seq} Destination Host Unreachable\n`;
                }
            }

            const successful = results.filter(r => r.status === 'success').length;
            const percent = Math.round(((count - successful) / count) * 100);
            output += `\n--- ${host} statistics ---\n`;
            output += `${count} transmitted, ${successful} received, ${percent}% packet loss, time 2003ms\n`;
            output += `rtt min/avg/max/mdev = 10.234/15.678/21.342/4.231 ms\n`;

            return output;
        } catch (e) {
            return `ping: cannot resolve: ${host}`;
        }
    }

    async cmd_curl(args) {
        if (args.length === 0) {
            return 'curl: no URL provided';
        }

        const url = args[0];
        const verbose = args.includes('-v');

        try {
            if (verbose) {
                return `*   Trying to connect to ${url}...\n* Connected\n* TLS handshake...\n> GET / HTTP/1.1\nHost: ${url}\nUser-Agent: curl/7.68.0\n\n< HTTP/1.1 200 OK\n< Content-Type: text/html\n< Content-Length: 512\n< Connection: keep-alive\n\n[Response body would appear here in real environment]\n`;
            } else {
                const response = await networkStack.curl(url);
                return `HTTP/1.1 ${response.status} ${response.statusText}\n\n${response.body}`;
            }
        } catch (e) {
            return `curl: (7) Failed to connect to ${url}`;
        }
    }

    async cmd_wget(args) {
        if (args.length === 0) {
            return 'wget: missing URL';
        }

        try {
            const url = args[0];
            const response = await networkStack.wget(url);
            return `--${DateTimeUtils.format(DateTimeUtils.now(), 'YYYY-MM-DD HH:mm:ss')}--  ${url}\n`;
        } catch (e) {
            return 'wget: unable to resolve host';
        }
    }

    async cmd_dig(args) {
        if (args.length === 0) {
            return 'dig: missing domain';
        }

        const domain = args[0];
        try {
            const ip = await networkStack.dnsResolver.resolve(domain);
            return `; <<>> DiG 9.11.3-1-Debian <<>> ${domain}\n; (1 server found)\n;; global options: +cmd\n\n; ANSWER SECTION:\n${domain}.     60      IN      A       ${ip}\n\n; Query time: 45 msec\nSERVER: 8.8.8.8#53(8.8.8.8)\nWHEN: ${DateTimeUtils.format(DateTimeUtils.now())}\nMSG SIZE  rcvd: 44\n`;
        } catch (e) {
            return `; <<>> DiG 9.11.3-1-Debian <<>> ${domain}\n; (1 server found)\n;; global options: +cmd\n\n;; Got answer:\n;; ->>HEADER<< status: NXDOMAIN, id: 58928\n`;
        }
    }

    async cmd_nslookup(args) {
        if (args.length === 0) {
            return 'nslookup: missing domain';
        }

        const domain = args[0];
        try {
            const ip = await networkStack.dnsResolver.resolve(domain);
            return `Server:         8.8.8.8\nAddress:        8.8.8.8#53\n\nNon-authoritative answer:\nName:   ${domain}\nAddress: ${ip}\n`;
        } catch (e) {
            return `Server:         8.8.8.8\nAddress:        8.8.8.8#53\n\n*** Can't find ${domain}: No answer\n`;
        }
    }

    cmd_netstat(args) {
        const stats = networkStack.getNetworkStats();
        let output = 'Active Internet connections (tcp)\n';
        output += 'Proto Recv-Q Send-Q Local Address           Foreign Address         State\n';

        const natConns = networkStack.nat.listConnections();
        for (let conn of natConns.slice(0, 5)) {
            output += `tcp        0      0 172.17.0.2:${Math.floor(Math.random() * 65535)}      ${conn.externalHost}:80    ${conn.status}\n`;
        }

        output += `\n`;
        output += 'Network Stats:\n';
        output += `  Packets sent: ${stats.packetsSent}\n`;
        output += `  Packets received: ${stats.packetsReceived}\n`;
        output += `  Bytes sent: ${FormatUtils.formatBytes(stats.bytesSent)}\n`;
        output += `  Bytes received: ${FormatUtils.formatBytes(stats.bytesReceived)}\n`;

        return output;
    }

    cmd_route(args) {
        const routes = networkStack.routingTable;
        let output = 'Kernel IP routing table\n';
        output += 'Destination     Gateway         Genmask         Flags Metric Ref    Use Iface\n';

        for (let route of routes) {
            const flags = 'UG';
            output += `${FormatUtils.rightPad(route.destination, 15)} ${FormatUtils.rightPad(route.gateway, 15)} ${FormatUtils.rightPad(route.netmask, 15)} ${flags}\t${route.metric}\t0\t0  ${route.interface}\n`;
        }

        return output;
    }

    cmd_ip(args) {
        if (args.length === 0) {
            return 'ip: missing argument (try "ip link" or "ip addr")';
        }

        const subcommand = args[0];

        if (subcommand === 'link') {
            const nics = networkStack.getAllNICs();
            let output = '';
            for (let nic of nics) {
                output += `${nic.name}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu ${nic.mtu}\n`;
                output += `    link/ether ${nic.macAddress} brd ff:ff:ff:ff:ff:ff\n`;
            }
            return output;
        } else if (subcommand === 'addr') {
            return this.cmd_ifconfig(args.slice(1));
        } else if (subcommand === 'route') {
            return this.cmd_route(args.slice(1));
        } else {
            return `ip: unknown command "${subcommand}"`;
        }
    }

    getPreviousHistoryCommand() {
        if (this.historyIndex < this.commandHistory.length - 1) {
            this.historyIndex++;
            return this.commandHistory[this.historyIndex];
        }
        return '';
    }
}

const shell = new Shell();
window.shell = shell;
