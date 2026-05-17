#!/bin/bash
# GitHub Accelerator 一键安装脚本
# 适用于 Ubuntu 系统
set -e

echo ""
echo "  🚀 GitHub Accelerator 安装脚本"
echo "  ================================"
echo ""

# 检查 Node.js
if ! command -v node &> /dev/null; then
    echo "📦 安装 Node.js..."
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
fi

echo "✅ Node.js $(node -v)"

# 创建安装目录
echo "📁 创建安装目录..."
mkdir -p /opt/github-accelerator

# 复制文件
cp server.js /opt/github-accelerator/
chmod +x /opt/github-accelerator/server.js

# 安装 systemd 服务
echo "⚙️  安装系统服务..."
cp github-accelerator.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable github-accelerator
systemctl start github-accelerator

echo ""
echo "  ✅ 安装完成！"
echo ""
echo "  📡 代理服务已运行在端口 9000"
echo ""
echo "  🔧 使用方法："
echo ""
echo "  方式一：直接用 IP 访问（HTTP）"
echo "    把 github.com 替换为你的服务器 IP"
echo "    例：git clone http://你的IP/用户名/仓库.git"
echo ""
echo "  方式二：域名 + HTTPS（推荐）"
echo "    1. 添加 DNS 记录：gh.你的域名.com → 服务器 IP"
echo "    2. 安装 Nginx：apt install nginx"
echo "    3. 复制 nginx.conf 到 /etc/nginx/conf.d/"
echo "    4. 申请 SSL 证书：apt install certbot python3-certbot-nginx"
echo "    5. certbot --nginx -d gh.你的域名.com"
echo ""
echo "  方式三：Git 配置代理"
echo "    git config --global http.proxy http://你的IP:9000"
echo "    git config --global https.proxy http://你的IP:9000"
echo ""
echo "  📊 查看状态：systemctl status github-accelerator"
echo "  📋 查看日志：journalctl -u github-accelerator -f"
echo ""
