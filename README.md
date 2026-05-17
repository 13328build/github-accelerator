# 🚀 GitHub Accelerator

香港服务器 GitHub 加速代理，解决国内访问 GitHub 慢的问题。

## 功能

- ✅ **Git 操作加速** — clone/push/pull 走代理中转
- ✅ **Web 页面加速** — 浏览器访问 github.com
- ✅ **Raw 文件加速** — raw.githubusercontent.com
- ✅ **Release 下载加速** — 大文件高速下载
- ✅ **零依赖** — 纯 Node.js 标准库
- ✅ **流式传输** — 不缓存，实时转发

## 支持域名

| 代理域名 | 目标域名 | 用途 |
|---------|---------|------|
| gh.xxx.com | github.com | 主站 / Git 操作 |
| raw.xxx.com | raw.githubusercontent.com | 文件内容 |
| - | objects.githubusercontent.com | Release 下载 |
| - | api.github.com | API 请求 |
| - | codeload.github.com | 源码下载 |

## 一键安装（在你的香港服务器上）

```bash
# 1. 上传项目文件到服务器
scp -r github-accelerator/ root@你的服务器IP:/opt/

# 2. SSH 登录服务器
ssh root@你的服务器IP

# 3. 运行安装脚本
cd /opt/github-accelerator
bash install.sh
```

## 手动安装

```bash
# 复制文件
mkdir -p /opt/github-accelerator
cp server.js /opt/github-accelerator/

# 直接运行测试
node /opt/github-accelerator/server.js

# 或装为系统服务
cp github-accelerator.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now github-accelerator
```

## 使用方式

### 方式一：域名 + HTTPS（推荐）

1. 添加 DNS 记录：
   ```
   gh.你的域名.com → 香港服务器IP
   ```

2. 安装 Nginx + SSL：
   ```bash
   apt install nginx certbot python3-certbot-nginx
   
   # 编辑 nginx.conf，把 server_name 改为你的域名
   cp nginx.conf /etc/nginx/conf.d/github-accelerator.conf
   
   # 测试 Nginx 配置
   nginx -t && systemctl reload nginx
   
   # 申请 HTTPS 证书
   certbot --nginx -d gh.你的域名.com
   ```

3. 在本地电脑配置 Git：
   ```bash
   bash git-proxy-setup.sh gh.你的域名.com
   ```

4. 现在可以愉快地 clone 了：
   ```bash
   git clone https://github.com/torvalds/linux.git
   # 自动走代理 → https://gh.你的域名.com/https://github.com/torvalds/linux.git
   ```

### 方式二：直接用 IP（HTTP 测试）

```bash
# 在本地电脑配置
git config --global url."http://你的服务器IP:9000/https://github.com/".insteadOf "https://github.com/"

# 测试
git clone https://github.com/user/repo.git
```

### 方式三：Git 全局代理

```bash
# 所有 git 操作都走代理（包括 GitLab 等）
git config --global http.proxy http://你的服务器IP:9000
git config --global https.proxy http://你的服务器IP:9000
```

## 配置

环境变量：

| 变量 | 默认值 | 说明 |
|-----|-------|------|
| `PORT` | 9000 | 监听端口 |
| `HOST` | 0.0.0.0 | 监听地址 |

## 性能优化

```bash
# 增大系统文件描述符限制
echo "* soft nofile 65535" >> /etc/security/limits.conf
echo "* hard nofile 65535" >> /etc/security/limits.conf

# 增大网络缓冲区
cat >> /etc/sysctl.conf << EOF
net.core.rmem_max = 16777216
net.core.wmem_max = 16777216
net.ipv4.tcp_rmem = 4096 87380 16777216
net.ipv4.tcp_wmem = 4096 65536 16777216
net.ipv4.tcp_congestion_control = bbr
EOF
sysctl -p
```

## 安全建议

- 建议加 Nginx 反代 + HTTPS
- 可以用 Nginx 的 `allow/deny` 限制访问 IP
- 不建议开放给所有人使用（会被滥用）
