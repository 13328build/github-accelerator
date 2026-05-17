#!/bin/bash
# Git 代理配置脚本
# 在你的本地电脑运行此脚本，让 git 走加速代理
#
# 用法：bash git-proxy-setup.sh <代理服务器IP或域名>

PROXY_HOST="${1}"

if [ -z "$PROXY_HOST" ]; then
    echo "用法: bash $0 <代理服务器IP或域名>"
    echo "例: bash $0 gh.yourdomain.com"
    exit 1
fi

echo ""
echo "🔧 配置 Git 使用 GitHub 加速代理..."
echo ""

# 方式一：只代理 GitHub（推荐，不影响其他 git 操作）
git config --global url."https://${PROXY_HOST}/https://github.com/".insteadOf "https://github.com/"
git config --global url."https://${PROXY_HOST}/https://github.com/".insteadOf "git@github.com:"

echo "✅ 已配置 GitHub 加速代理"
echo ""
echo "  现在 clone GitHub 仓库会自动走代理："
echo "  git clone https://github.com/用户名/仓库.git"
echo "  → 实际请求 https://${PROXY_HOST}/https://github.com/用户名/仓库.git"
echo ""
echo "  取消代理："
echo "  git config --global --unset url.\"https://${PROXY_HOST}/https://github.com/\".insteadOf"
echo ""
