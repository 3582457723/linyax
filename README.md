# 🐧 Linyax OS - Real Linux in Browser

**Linyax** は、ブラウザから実際のLinux環境を操作できるプロジェクトです。単なるシミュレーションではなく、**本物のLinuxコマンド**（sudo, apt, gcc, npm, git etc.）が全て動作します。

## 🎯 主な特徴

### ✨ 本物のLinux環境
- **x86_64 Ubuntu/Debian Linux** が実際に動作
- `sudo`, `apt`, `npm`, `git`, `gcc`, `curl` など全てのコマンドが使用可能
- ブラウザからフルシェルアクセス
- WebSocket＋PTY（疑似端末）による双方向通信

### 🌐 ハイブリッド構成
- **フロントエンド**: HTML5 + JavaScript (ブラウザUI)
- **バックエンド**: Node.js + node-pty + WebSocket
- **実行環境**: ホストOS（Ubuntu 24.04 LTS等）の実際のシェル

### 💾 フルLinux機能
- ファイルシステム操作（全て本物）
- パッケージ管理（apt）
- プログラミング環境（gcc, python3, nodejs）
- ネットワーク操作（curl, wget, dig）
- コンテナ支援（docker, if installed）
- システム管理（systemctl, journalctl）

## 🚀 クイックスタート

### 必要な環境
- Linux or macOS（WSL2でのWindows対応）
- Node.js 16.x 以上
- npm

### インストール

```bash
# リポジトリをクローン
git clone https://github.com/yourusername/linyax.git
cd linyax

# 依存パッケージをインストール
npm install
```

### 起動

```bash
# サーバーとクライアントを起動
npm start

# または
node server.js
```

### アクセス

ブラウザで以下のURLにアクセス：
```
http://localhost:8080
```

## 📋 使用例

```bash
# ファイル操作
ls -la
cd /home
pwd
cat /etc/os-release

# パッケージ管理
sudo apt update
sudo apt install curl
sudo apt list --installed

# プログラミング
gcc --version
python3 --version
node --version
npm install -g http-server

# ネットワーク
curl https://example.com
wget https://example.com/file.txt
dig google.com
ping google.com

# システム情報
uname -a
uptime
ps aux
free -h
df -h

# Git操作
git clone https://github.com/example/repo.git
cd repo
git status
git log

# システム管理（sudo必要）
sudo systemctl status ssh
sudo journalctl -xe
sudo cat /var/log/syslog
```

## 🏗️ アーキテクチャ

```
┌─────────────────────────────────────────────┐
│         ブラウザ (html/js)                  │
│     TerminalClient + UI Components          │
└─────────────────┬───────────────────────────┘
                  │ WebSocket (ws://)
                  │ + JSON messages
┌─────────────────▼───────────────────────────┐
│        Node.js Backend (server.js)          │
│   ├─ Express HTTP Server                    │
│   ├─ WebSocket Server (port 8081)          │
│   ├─ PTY Manager (node-pty)                  │
│   └─ Process spawning                       │
└─────────────────┬───────────────────────────┘
                  │ spawn()
                  │
┌─────────────────▼───────────────────────────┐
│      ホストOS のシェル (/bin/bash)          │
│   実際のLinuxカーネル & システムコマンド     │
│   完全な権限でコマンド実行                   │
└─────────────────────────────────────────────┘
```

## 📁 ファイル構成

```
linyax/
├── server.js              # Node.js WebSocket & Express サーバー
├── index.html             # メインHTMLページ
├── style.css              # ターミナルスタイル
├── main.js                # ブラウザUIロジック
├── terminal-client.js     # WebSocket クライアント
├── shell.js               # シミュレーションシェル（フォールバック用）
├── vfs.js                 # 仮想ファイルシステム（フォールバック用）
├── vm.js                  # 仮想マシン（フォールバック用）
├── network.js             # 仮想ネットワーク（フォールバック用）
├── utils.js               # ユーティリティ関数
├── package.json           # Node.js依存パッケージ
└── README.md              # このファイル
```

## 🔧 設定

### ポート設定

`server.js`で変更可能：

```javascript
const PORT = process.env.PORT || 8080;        // HTTP
const WS_PORT = process.env.WS_PORT || 8081;  // WebSocket
```

または環境変数で指定：

```bash
PORT=3000 WS_PORT=3001 npm start
```

### ターミナルサイズ

デフォルトは 80x24 文字。変更する場合：

```javascript
// server.js
const ptyProcess = pty.spawn('/bin/bash', [], {
    cols: 120,  // 幅
    rows: 30    // 高さ
});
```

## 🔐 セキュリティ考慮

### ⚠️ 重要な注意

Linyaxは**ローカル開発環境**での使用を強く推奨します。以下の理由：

1. **フルシェルアクセス**: WebSocket経由でホストの完全なシェルにアクセス可能
2. **sudo権限**: 適切に設定すればsudo無しでコマンド実行可能
3. **ファイルシステム全アクセス**: ホストの全ファイルシステムにアクセス可能
4. **ネットワークアクセス**: ホストのネットワークから完全アクセス

### 推奨される使用方法

```bash
# 1. ローカルホストでのみリッスン
localhost:8080

# 2. ファイアウォールで保護
sudo ufw allow from 127.0.0.1 to any port 8080

# 3. 専用ユーザーで実行（optional）
useradd -m -s /bin/bash linyax
sudo -u linyax npm start

# 4. リバースプロキシ（Nginx等）経由でアクセス制限
```

### 本番環境での使用について

- **インターネット公開は非推奨**
- クラウド環境での使用は **VPN/SSH** 経由のみ
- 認証機能の追加実装を検討してください

## 🛠️ トラブルシューティング

### WebSocketに接続できない

```bash
# ポートが開いているか確認
sudo netstat -tuln | grep 8081

# ファイアウォール確認
sudo ufw status

# サーバーログを確認
node server.js  # ターミナル出力を見る
```

### コマンドが実行されない

```bash
# シェルのパスを確認
which bash
# → /bin/bash

# PTYプロセスの状態
ps aux | grep bash
```

### メモリ使用量が多い

```bash
# Node.jsプロセスの確認
ps aux | grep node

# Heapサイズを制限
node --max-old-space-size=512 server.js
```

## 📊 パフォーマンス

| 項目 | 値 |
|------|------|
| WebSocket通信遅延 | < 10ms (ローカル) |
| コマンド実行 | リアルタイム |
| 接続数制限 | 実装による（デフォルト無制限）|
| メモリ使用量 | ~50-100MB (Node.js) |

## 🔄 フォールバック動作

WebSocketサーバーに接続できない場合、自動的に**シミュレーション モード**に切り替わります：

- 💾 IndexedDBベースの仮想ファイルシステム
- 🎮 JavaScriptで実装された仮想CPU/メモリ
- ⌨️ シミュレーションシェル（30+コマンド）
- 🌐 仮想ネットワークスタック（NAT実装）

このため、サーバーが起動していなくてもブラウザだけで基本的な操作が可能です。

## 🚀 拡張機能アイデア

- [ ] ユーザー認証 (JWT/OAuth)
- [ ] マルチタブ終端サポート
- [ ] コマンド履歴の永続化
- [ ] ファイルのアップロード/ダウンロード
- [ ] Xterm.js統合（高度なターミナルレンダリング）
- [ ] セッション録画機能
- [ ] リアルタイム協調編集
- [ ] ダークモードテーマ

## 📝 ライセンス

MIT License

## 🙏 貢献

プルリクエスト歓迎！

## 📧 サポート

問題が発生した場合：
1. Issues セクションを確認
2. デバッグログを確認（ブラウザF12 → Console）
3. Issueを作成

## 更新履歴

### v1.0.0 (2026-05-13)
- ✅ 本物のLinux統合
- ✅ WebSocket通信実装
- ✅ Node-PTY統合
- ✅ リアルタイムシェルアクセス
- ✅ sudo/apt/gcc などのコマンド対応

### v0.9.0 (2026-05-12)
- ✅ ブラウザベースの仮想Linuxシミュレーター
- ✅ IndexedDB永続化
- ✅ 仮想ハードウェアエミュレーション

---

**Made with ❤️ for Linux enthusiasts**

🐧 Linyax - Real Linux in Your Browser 🐧