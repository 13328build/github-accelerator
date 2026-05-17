#!/usr/bin/env node
/**
 * GitHub Accelerator Proxy
 * 香港服务器加速访问 GitHub
 * 
 * 功能：
 * 1. Web 页面代理（github.com）
 * 2. Raw 文件加速（raw.githubusercontent.com）
 * 3. Release 下载加速（objects.githubusercontent.com）
 * 4. Git 操作代理
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');
const zlib = require('zlib');

// ========== 配置 ==========
const CONFIG = {
  port: parseInt(process.env.PORT || '9000'),
  host: process.env.HOST || '0.0.0.0',
  // 限速：每 IP 每秒最大字节（0=不限）
  rateLimit: parseInt(process.env.RATE_LIMIT || '0'),
};

// 目标域名映射
const TARGETS = {
  'github.com': 'github.com',
  'raw.githubusercontent.com': 'raw.githubusercontent.com',
  'gist.github.com': 'gist.github.com',
  'gist.githubusercontent.com': 'gist.githubusercontent.com',
  'objects.githubusercontent.com': 'objects.githubusercontent.com',
  'codeload.github.com': 'codeload.github.com',
  'api.github.com': 'api.github.com',
  'collector.github.com': 'collector.github.com',
  'github.githubassets.com': 'github.githubassets.com',
  'favicons.githubusercontent.com': 'favicons.githubusercontent.com',
  'avatars.githubusercontent.com': 'avatars.githubusercontent.com',
  'avatars0.githubusercontent.com': 'avatars0.githubusercontent.com',
  'avatars1.githubusercontent.com': 'avatars1.githubusercontent.com',
  'avatars2.githubusercontent.com': 'avatars2.githubusercontent.com',
  'avatars3.githubusercontent.com': 'avatars3.githubusercontent.com',
  'camo.githubusercontent.com': 'camo.githubusercontent.com',
};

// 不转发的请求头
const HOP_BY_HOP = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailers', 'transfer-encoding', 'upgrade',
]);

// 统计
let totalRequests = 0;
let totalBytes = 0;
const startTime = Date.now();

// ========== 核心代理 ==========
function proxyRequest(clientReq, clientRes) {
  const host = clientReq.headers.host;
  if (!host) { clientRes.writeHead(400); clientRes.end('Missing Host header'); return; }

  // 解析目标
  const targetHost = host.split(':')[0];
  const target = TARGETS[targetHost];
  if (!target) {
    // 主页面：显示使用说明
    if (targetHost === 'gh.example.com' || !TARGETS[targetHost]) {
      serveInfoPage(clientRes);
      return;
    }
    clientRes.writeHead(404); clientRes.end('Unknown host'); return;
  }

  totalRequests++;

  // 构建目标请求选项
  const targetPath = clientReq.url || '/';
  const options = {
    hostname: target,
    port: 443,
    path: targetPath,
    method: clientReq.method,
    headers: { ...clientReq.headers },
    // 忽略证书验证（某些环境下需要）
    rejectUnauthorized: true,
    timeout: 30000,
  };

  // 修改请求头
  options.headers['host'] = target;
  delete options.headers['x-forwarded-for'];
  delete options.headers['x-real-ip'];

  // 移除 hop-by-hop 头
  for (const h of HOP_BY_HOP) delete options.headers[h];

  const proxyReq = https.request(options, (proxyRes) => {
    const resHeaders = { ...proxyRes.headers };

    // 移除 hop-by-hop 响应头
    for (const h of HOP_BY_HOP) delete resHeaders[h];

    // 添加 CORS 头（方便前端使用）
    resHeaders['access-control-allow-origin'] = '*';
    resHeaders['access-control-allow-methods'] = 'GET, POST, PUT, DELETE, OPTIONS, HEAD, PATCH';
    resHeaders['access-control-allow-headers'] = '*';

    // 修改重定向 URL（把目标域名改回代理域名）
    if (resHeaders['location']) {
      let loc = resHeaders['location'];
      for (const [proxyHost, realHost] of Object.entries(TARGETS)) {
        loc = loc.replace(new RegExp(`https?://${realHost.replace(/\./g, '\\.')}`, 'g'), `https://${proxyHost}`);
      }
      resHeaders['location'] = loc;
    }

    // 删除 content-security-policy（会阻止页面加载）
    delete resHeaders['content-security-policy'];
    delete resHeaders['content-security-policy-report-only'];

    // 添加加速标识
    resHeaders['x-proxy'] = 'github-accelerator';
    resHeaders['x-served-by'] = 'hk-proxy';

    clientRes.writeHead(proxyRes.statusCode, resHeaders);

    // 流式传输
    proxyRes.pipe(clientRes);
    proxyRes.on('data', (chunk) => { totalBytes += chunk.length; });
    proxyRes.on('error', () => { try { clientRes.end(); } catch {} });
  });

  proxyReq.on('error', (err) => {
    console.error(`[ERR] ${target}${targetPath}: ${err.message}`);
    if (!clientRes.headersSent) {
      clientRes.writeHead(502, { 'Content-Type': 'text/plain' });
      clientRes.end(`Proxy Error: ${err.message}`);
    }
  });

  proxyReq.on('timeout', () => {
    proxyReq.destroy();
    if (!clientRes.headersSent) {
      clientRes.writeHead(504, { 'Content-Type': 'text/plain' });
      clientRes.end('Gateway Timeout');
    }
  });

  // 转发请求体
  clientReq.pipe(proxyReq);
  clientReq.on('error', () => { try { proxyReq.destroy(); } catch {} });
}

// ========== 信息页 ==========
function serveInfoPage(res) {
  const uptime = Math.floor((Date.now() - startTime) / 1000);
  const hours = Math.floor(uptime / 3600);
  const mins = Math.floor((uptime % 3600) / 60);

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>GitHub Accelerator</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;
    background:#0d1117;color:#c9d1d9;min-height:100vh;display:flex;align-items:center;justify-content:center}
  .card{background:#161b22;border:1px solid #30363d;border-radius:16px;padding:40px;
    max-width:600px;width:90%;text-align:center}
  h1{font-size:32px;margin-bottom:8px}
  .sub{color:#8b949e;margin-bottom:24px;font-size:14px}
  .logo{font-size:64px;margin-bottom:16px}
  .stats{display:flex;gap:20px;justify-content:center;margin:24px 0;flex-wrap:wrap}
  .stat{background:#0d1117;border:1px solid #30363d;border-radius:10px;padding:16px 24px}
  .stat .num{font-size:24px;font-weight:700;color:#58a6ff}
  .stat .label{font-size:12px;color:#8b949e;margin-top:4px}
  .usage{text-align:left;background:#0d1117;border:1px solid #30363d;border-radius:10px;
    padding:20px;margin:20px 0;font-size:13px;line-height:2}
  .usage code{background:#1f2937;padding:2px 8px;border-radius:4px;color:#7ee787;font-size:12px}
  .usage h3{margin-bottom:10px;color:#58a6ff}
  .domains{font-size:12px;color:#8b949e;margin-top:20px;line-height:1.8}
  a{color:#58a6ff;text-decoration:none}
  a:hover{text-decoration:underline}
</style>
</head>
<body>
<div class="card">
  <div class="logo">🚀</div>
  <h1>GitHub Accelerator</h1>
  <div class="sub">香港节点 · 高速中转</div>
  <div class="stats">
    <div class="stat"><div class="num">${totalRequests}</div><div class="label">总请求</div></div>
    <div class="stat"><div class="num">${(totalBytes/1024/1024).toFixed(1)}MB</div><div class="label">总流量</div></div>
    <div class="stat"><div class="num">${hours}h ${mins}m</div><div class="label">运行时间</div></div>
  </div>
  <div class="usage">
    <h3>📖 使用方法</h3>
    <b>1. Git 克隆加速：</b><br>
    <code>git clone https://gh.example.com/用户名/仓库.git</code><br><br>
    <b>2. Raw 文件加速：</b><br>
    <code>https://gh.example.com/用户名/仓库/分支/文件路径</code><br><br>
    <b>3. Release 下载加速：</b><br>
    <code>https://gh.example.com/用户名/仓库/releases/download/标签/文件名</code><br><br>
    <b>4. 浏览器访问：</b><br>
    把 URL 中的 <code>github.com</code> 替换为本域名即可
  </div>
  <div class="domains">
    支持域名：${Object.keys(TARGETS).join('、')}
  </div>
</div>
</body>
</html>`;

  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-cache',
  });
  res.end(html);
}

// ========== 启动服务 ==========
const server = http.createServer((req, res) => {
  // 处理 OPTIONS 预检
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS, HEAD, PATCH',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Max-Age': '86400',
    });
    res.end();
    return;
  }
  proxyRequest(req, res);
});

// 处理 CONNECT 方法（用于 HTTPS 隧道 / Git 操作）
server.on('connect', (req, clientSocket, head) => {
  const [targetHost, targetPort] = req.url.split(':');
  const target = TARGETS[targetHost];

  if (!target) {
    clientSocket.write('HTTP/1.1 404 Not Found\r\n\r\n');
    clientSocket.destroy();
    return;
  }

  const targetSocket = require('net').connect(443, target, () => {
    clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    targetSocket.write(head);
    targetSocket.pipe(clientSocket);
    clientSocket.pipe(targetSocket);
  });

  targetSocket.on('error', (err) => {
    console.error(`[CONNECT ERR] ${targetHost}: ${err.message}`);
    clientSocket.write('HTTP/1.1 502 Bad Gateway\r\n\r\n');
    clientSocket.destroy();
  });

  clientSocket.on('error', () => { try { targetSocket.destroy(); } catch {} });
});

server.listen(CONFIG.port, CONFIG.host, () => {
  console.log('');
  console.log('  🚀 GitHub Accelerator 已启动');
  console.log(`  📡 http://${CONFIG.host === '0.0.0.0' ? 'localhost' : CONFIG.host}:${CONFIG.port}`);
  console.log('  🌐 支持域名: ' + Object.keys(TARGETS).join(', '));
  console.log('');
  console.log('  使用方法:');
  console.log('  1. 将 github.com 解析到本服务器 IP');
  console.log('  2. 或用 Nginx 反代 + HTTPS');
  console.log('');
});

server.on('error', (err) => {
  if (err.code === 'EACCES') {
    console.error(`端口 ${CONFIG.port} 需要 root 权限，尝试 sudo`);
  } else {
    console.error('服务器错误:', err.message);
  }
  process.exit(1);
});
