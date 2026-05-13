// ============================================
// Distribution Manager - Linux Distro Clone
// ============================================

import { spawn, execSync } from 'child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync, copyFileSync } from 'fs';
import { join } from 'path';

class DistributionManager {
    constructor() {
        this.distributions = {
            'alpine': {
                name: 'Alpine Linux',
                image: 'alpine:latest',
                shell: '/bin/sh',
                description: 'Minimal, lightweight Linux (5MB)'
            },
            'ubuntu': {
                name: 'Ubuntu 24.04 LTS',
                image: 'ubuntu:24.04',
                shell: '/bin/bash',
                description: 'Ubuntu LTS (Debian-based)'
            },
            'debian': {
                name: 'Debian 12 Bookworm',
                image: 'debian:bookworm',
                shell: '/bin/bash',
                description: 'Debian stable release'
            },
            'fedora': {
                name: 'Fedora 39',
                image: 'fedora:39',
                shell: '/bin/bash',
                description: 'Fedora (RPM-based)'
            },
            'centos': {
                name: 'CentOS Stream 9',
                image: 'quay.io/centos/centos:stream9',
                shell: '/bin/bash',
                description: 'CentOS Stream (RHEL-based)'
            },
            'arch': {
                name: 'Arch Linux',
                image: 'archlinux:latest',
                shell: '/bin/bash',
                description: 'Arch Linux (rolling release)'
            }
        };

        this.baseDir = './distributions';
        this.activeDistro = null;
    }

    async initialize() {
        if (!existsSync(this.baseDir)) {
            mkdirSync(this.baseDir, { recursive: true });
        }
        console.log(`✅ Distribution Manager initialized at ${this.baseDir}`);
    }

    /**
     * クローンディストリビューションをDockerコンテナから抽出
     */
    async cloneDistribution(distroKey) {
        const distro = this.distributions[distroKey];
        if (!distro) {
            throw new Error(`Unknown distribution: ${distroKey}`);
        }

        console.log(`\n📦 Cloning ${distro.name} from Docker image...`);

        const distroPath = join(this.baseDir, distroKey);
        
        // 既存のディレクトリをチェック
        if (existsSync(distroPath)) {
            console.log(`✅ ${distroKey} already cloned at ${distroPath}`);
            return distroPath;
        }

        mkdirSync(distroPath, { recursive: true });

        try {
            // Dockerイメージをpull
            console.log(`📥 Pulling Docker image: ${distro.image}`);
            execSync(`docker pull ${distro.image}`, { stdio: 'inherit' });

            // Dockerコンテナから root filesystem をエクスポート
            console.log(`📤 Exporting container filesystem...`);
            const containerId = execSync(`docker create ${distro.image}`).toString().trim();

            try {
                execSync(`docker export ${containerId} | tar -xf - -C ${distroPath}`, {
                    stdio: 'inherit'
                });
            } finally {
                // コンテナを削除
                execSync(`docker rm ${containerId}`, { stdio: 'ignore' });
            }

            // メタデータを保存
            this.saveDistroMetadata(distroKey, distro, distroPath);

            console.log(`✅ ${distro.name} cloned successfully to ${distroPath}`);
            return distroPath;

        } catch (e) {
            console.error(`❌ Failed to clone distribution:`, e.message);
            throw e;
        }
    }

    /**
     * chroot環境でディストリビューションを実行
     */
    async runDistroWithChroot(distroKey, command = null) {
        const distroPath = join(this.baseDir, distroKey);

        if (!existsSync(distroPath)) {
            console.log(`⚠️  Distribution not cloned. Cloning now...`);
            await this.cloneDistribution(distroKey);
        }

        const distro = this.distributions[distroKey];
        const shell = command ? command : distro.shell;

        try {
            // chroot環境をセットアップ
            console.log(`🔧 Setting up chroot environment for ${distroKey}...`);
            this.setupChrootMounts(distroPath);

            // chroot でシェルを実行
            const ptyProcess = spawn('chroot', [distroPath, shell], {
                stdio: 'inherit',
                env: Object.assign({}, process.env, {
                    TERM: 'xterm-256color',
                    SHELL: shell
                })
            });

            return ptyProcess;

        } catch (e) {
            console.error(`❌ Failed to run distribution:`, e.message);
            throw e;
        }
    }

    /**
     * Docker コンテナでディストリビューションを実行
     */
    async runDistroWithDocker(distroKey, command = null) {
        const distro = this.distributions[distroKey];
        const shell = command ? command : distro.shell;

        try {
            console.log(`🐳 Starting Docker container for ${distro.name}...`);

            // Interactive TTY モード でコンテナを実行
            const container = spawn('docker', [
                'run',
                '--rm',
                '-it',
                '-e', 'TERM=xterm-256color',
                distro.image,
                shell
            ], {
                stdio: 'inherit'
            });

            return container;

        } catch (e) {
            console.error(`❌ Failed to start Docker container:`, e.message);
            throw e;
        }
    }

    /**
     * chroot用にマウントをセットアップ
     */
    setupChrootMounts(distroPath) {
        const requiredMounts = [
            { source: '/dev', target: 'dev' },
            { source: '/proc', target: 'proc' },
            { source: '/sys', target: 'sys' },
            { source: '/tmp', target: 'tmp' }
        ];

        for (let mount of requiredMounts) {
            const targetPath = join(distroPath, mount.target);
            
            if (!existsSync(targetPath)) {
                mkdirSync(targetPath, { recursive: true });
            }

            try {
                execSync(`mount --bind ${mount.source} ${targetPath}`, { stdio: 'ignore' });
            } catch (e) {
                console.warn(`⚠️  Could not mount ${mount.source} (may require sudo)`);
            }
        }
    }

    /**
     * ディストリビューションメタデータを保存
     */
    saveDistroMetadata(key, distro, path) {
        const metadata = {
            key: key,
            name: distro.name,
            image: distro.image,
            shell: distro.shell,
            clonedAt: new Date().toISOString(),
            rootPath: path,
            size: this.getDirectorySize(path)
        };

        writeFileSync(
            join(path, '.distro-meta.json'),
            JSON.stringify(metadata, null, 2)
        );
    }

    /**
     * ディレクトリサイズを計算
     */
    getDirectorySize(path) {
        try {
            const output = execSync(`du -sb "${path}" 2>/dev/null || echo "0"`).toString().trim();
            const size = parseInt(output.split('\t')[0]);
            return size;
        } catch (e) {
            return 0;
        }
    }

    /**
     * クローンされたディストリビューション一覧を取得
     */
    listClonedDistributions() {
        if (!existsSync(this.baseDir)) {
            return [];
        }

        const cloned = [];
        const dirs = execSync(`ls -d ${this.baseDir}/*/ 2>/dev/null || true`).toString().trim().split('\n').filter(d => d);

        for (let dir of dirs) {
            const key = dir.split('/').pop().replace(/\/$/, '');
            const metaPath = join(dir, '.distro-meta.json');
            
            if (existsSync(metaPath)) {
                try {
                    const metadata = JSON.parse(readFileSync(metaPath, 'utf8'));
                    cloned.push(metadata);
                } catch (e) {
                    cloned.push({ key, name: key, clonedAt: 'unknown' });
                }
            }
        }

        return cloned;
    }

    /**
     * すべての利用可能なディストリビューション情報を取得
     */
    getAvailableDistributions() {
        return this.distributions;
    }

    /**
     * ディストリビューションを削除
     */
    async removeDistribution(distroKey) {
        const distroPath = join(this.baseDir, distroKey);

        if (!existsSync(distroPath)) {
            throw new Error(`Distribution not found: ${distroKey}`);
        }

        try {
            // マウントを解除
            try {
                execSync(`umount -R "${distroPath}" 2>/dev/null || true`);
            } catch (e) {
                // Ignore unmount errors
            }

            // ディレクトリを削除
            execSync(`rm -rf "${distroPath}"`);
            console.log(`✅ Distribution ${distroKey} removed`);

        } catch (e) {
            throw new Error(`Failed to remove distribution: ${e.message}`);
        }
    }

    /**
     * システムの現在の状態をスナップショット
     */
    async snapshotCurrentSystem() {
        const snapshotPath = join(this.baseDir, 'system-snapshot');
        
        console.log(`📸 Creating snapshot of current system...`);

        try {
            if (existsSync(snapshotPath)) {
                console.log(`⚠️  Snapshot already exists. Use removeDistribution('system-snapshot') to remove.`);
                return snapshotPath;
            }

            mkdirSync(snapshotPath, { recursive: true });

            // 重要なシステムディレクトリをコピー
            const importantDirs = [
                '/etc',
                '/usr',
                '/bin',
                '/sbin',
                '/lib',
                '/lib64',
                '/opt',
                '/home'
            ];

            for (let dir of importantDirs) {
                if (existsSync(dir)) {
                    console.log(`📋 Copying ${dir}...`);
                    const target = join(snapshotPath, dir.substring(1));
                    mkdirSync(join(snapshotPath, dir.substring(1)), { recursive: true });
                    execSync(`cp -r ${dir}/* ${target}/ 2>/dev/null || true`);
                }
            }

            // メタデータを保存
            const metadata = {
                key: 'system-snapshot',
                name: 'Current System Snapshot',
                snapshotAt: new Date().toISOString(),
                hostname: execSync('hostname').toString().trim(),
                kernel: execSync('uname -r').toString().trim(),
                distro: execSync('cat /etc/os-release 2>/dev/null || echo "Unknown"').toString().trim()
            };

            writeFileSync(
                join(snapshotPath, '.distro-meta.json'),
                JSON.stringify(metadata, null, 2)
            );

            console.log(`✅ System snapshot created at ${snapshotPath}`);
            return snapshotPath;

        } catch (e) {
            console.error(`❌ Failed to create snapshot:`, e.message);
            throw e;
        }
    }
}

export default DistributionManager;
