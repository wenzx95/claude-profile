#!/bin/bash

# @wenzx95/claude-profile 发布脚本

set -e

echo "=========================================="
echo "  @wenzx95/claude-profile 发布工具"
echo "=========================================="
echo ""

# 检查是否登录 npm
echo "检查 npm 登录状态..."
if ! npm whoami &> /dev/null; then
    echo "未登录 npm，请先登录："
    npm login
    echo ""
fi

echo "当前 npm 用户: $(npm whoami)"
echo ""

# 检查包名
PACKAGE_NAME=$(node -p "require('./package.json').name")
VERSION=$(node -p "require('./package.json').version")

echo "准备发布包: $PACKAGE_NAME"
echo "版本: $VERSION"
echo ""

# 确认发布
read -p "确认发布? (y/N): " confirm
if [[ "$confirm" != "y" && "$confirm" != "Y" ]]; then
    echo "已取消发布"
    exit 0
fi

echo ""
echo "开始发布..."
echo ""

# 运行测试
echo "运行测试..."
npm test

echo ""
echo "发布到 npm..."
npm publish --access public

echo ""
echo "=========================================="
echo "✓ 发布成功！"
echo "=========================================="
echo ""
echo "使用方法:"
echo "  npx $PACKAGE_NAME list"
echo "  npx $PACKAGE_NAME add myconfig"
echo "  npx $PACKAGE_NAME switch myconfig"
echo ""
echo "或全局安装:"
echo "  npm install -g $PACKAGE_NAME"
echo "  claude-profile list"
echo ""
