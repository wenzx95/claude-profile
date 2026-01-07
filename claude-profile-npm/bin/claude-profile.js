#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const os = require('os');
const { program } = require('commander');

// 配置路径
const PROFILES_DIR = path.join(os.homedir(), '.claude-profiles');
const CONFIG_FILE = path.join(os.homedir(), '.claude', 'settings.json');
const CURRENT_PROFILE_FILE = path.join(PROFILES_DIR, '.current');

// 颜色输出函数
const colors = {
  green: (text) => `\x1b[32m${text}\x1b[0m`,
  blue: (text) => `\x1b[34m${text}\x1b[0m`,
  yellow: (text) => `\x1b[33m${text}\x1b[0m`,
  red: (text) => `\x1b[31m${text}\x1b[0m`,
  dim: (text) => `\x1b[2m${text}\x1b[0m`,
};

// 初始化配置目录
function initProfilesDir() {
  if (!fs.existsSync(PROFILES_DIR)) {
    fs.mkdirSync(PROFILES_DIR, { recursive: true });
  }
}

// 列出所有配置文件
function listProfiles() {
  initProfilesDir();

  console.log('');
  console.log(colors.blue('Claude 配置文件列表:'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  let currentProfile = '';
  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    currentProfile = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
    console.log(colors.green(`当前配置: ${currentProfile}`));
  } else {
    console.log(colors.yellow('未找到当前配置文件信息'));
  }

  console.log('');
  console.log('可用配置文件:');

  const files = fs.readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json'));

  if (files.length === 0) {
    console.log(colors.yellow('  (暂无配置文件，使用 \'claude-profile add <名称>\' 添加)'));
  } else {
    files.forEach(file => {
      const profileName = path.basename(file, '.json');
      const profilePath = path.join(PROFILES_DIR, file);
      const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));

      const isCurrent = profileName === currentProfile;
      const bullet = isCurrent ? colors.green('●') : '○';
      const currentLabel = isCurrent ? colors.green(' (当前)') : '';

      console.log(`  ${bullet} ${profileName}${currentLabel}`);

      // 显示配置摘要
      if (profile.env) {
        if (profile.env.ANTHROPIC_BASE_URL) {
          console.log(`    URL: ${profile.env.ANTHROPIC_BASE_URL}`);
        }
      }
      if (profile.model) {
        console.log(`    模型: ${profile.model}`);
      }
      console.log('');
    });
  }

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}

// 添加新配置文件
function addProfile(profileName, options) {
  initProfilesDir();

  if (!profileName) {
    console.error(colors.red('错误: 请指定配置文件名称'));
    console.error('使用: claude-profile add <名称>');
    process.exit(1);
  }

  const profileFile = path.join(PROFILES_DIR, `${profileName}.json`);

  if (fs.existsSync(profileFile)) {
    console.error(colors.red(`错误: 配置文件 '${profileName}' 已存在`));
    console.error("如要修改，请使用: claude-profile edit " + profileName);
    process.exit(1);
  }

  let { key, url, model } = options;

  // 如果没有提供参数，交互式输入
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const question = (prompt) => new Promise(resolve => rl.question(prompt, resolve));

  async function getInput() {
    console.log('');
    console.log(colors.blue(`添加新配置文件: ${profileName}`));
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    if (!key) {
      key = await question('API Key (例如: sk-xxx): ');
      if (!key) {
        console.error(colors.red('错误: API Key 不能为空'));
        rl.close();
        process.exit(1);
      }
    }

    if (!url) {
      url = await question('Base URL (默认: https://api.anthropic.com): ');
      if (!url) {
        url = 'https://api.anthropic.com';
      }
    }

    if (!model) {
      console.log('');
      console.log('常用模型:');
      console.log('  1. claude-sonnet-4-5-20250929 (推荐)');
      console.log('  2. claude-opus-4-5-20251101');
      console.log('  3. claude-haiku-4-5-20251101');
      console.log('');

      model = await question('模型 (默认: claude-sonnet-4-5-20250929): ');
      if (!model) {
        model = 'claude-sonnet-4-5-20250929';
      }
    }

    rl.close();
  }

  getInput().then(() => {
    // 创建配置文件
    const config = {
      env: {
        ANTHROPIC_AUTH_TOKEN: key,
        ANTHROPIC_BASE_URL: url,
        API_TIMEOUT_MS: '3000000',
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1'
      },
      model: model
    };

    fs.writeFileSync(profileFile, JSON.stringify(config, null, 2));

    console.log('');
    console.log(colors.green(`✓ 配置文件 '${profileName}' 已创建`));
    console.log(`  API Key: ${key.substring(0, 10)}...`);
    console.log(`  Base URL: ${url}`);
    console.log(`  模型: ${model}`);
    console.log('');
    console.log(`使用 'claude-profile switch ${profileName}' 切换到此配置`);
  });
}

// 切换配置文件
function switchProfile(profileName) {
  initProfilesDir();

  if (!profileName) {
    console.error(colors.red('错误: 请指定配置文件名称'));
    console.error("使用 'claude-profile list' 查看可用配置");
    process.exit(1);
  }

  const profileFile = path.join(PROFILES_DIR, `${profileName}.json`);

  if (!fs.existsSync(profileFile)) {
    console.error(colors.red(`错误: 配置文件 '${profileName}' 不存在`));
    console.error("使用 'claude-profile list' 查看可用配置");
    process.exit(1);
  }

  // 备份当前配置
  if (fs.existsSync(CONFIG_FILE)) {
    const backupFile = `${CONFIG_FILE}.backup.${new Date().toISOString().replace(/[:.]/g, '-')}`;
    fs.copyFileSync(CONFIG_FILE, backupFile);
  }

  // 复制配置文件
  fs.copyFileSync(profileFile, CONFIG_FILE);

  // 记录当前配置
  fs.writeFileSync(CURRENT_PROFILE_FILE, profileName);

  // 显示配置信息
  const profile = JSON.parse(fs.readFileSync(profileFile, 'utf8'));
  const baseUrl = profile.env?.ANTHROPIC_BASE_URL || 'N/A';
  const model = profile.model || 'N/A';

  console.log('');
  console.log(colors.green(`✓ 已切换到配置文件: ${profileName}`));
  console.log(`  Base URL: ${baseUrl}`);
  console.log(`  模型: ${model}`);
  console.log('');
  console.log(colors.yellow('请重启 Claude Code 以使更改生效'));
}

// 显示当前配置
function showCurrent() {
  console.log('');
  console.log(colors.blue('当前配置:'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    const currentProfile = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
    console.log(colors.green(`配置文件: ${currentProfile}`));
  } else {
    console.log(colors.yellow('配置文件: (未命名或手动配置)'));
  }

  console.log('');

  if (fs.existsSync(CONFIG_FILE)) {
    const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));

    if (config.env?.ANTHROPIC_AUTH_TOKEN) {
      const key = config.env.ANTHROPIC_AUTH_TOKEN;
      console.log(`API Key: ${key.substring(0, 10)}...`);
    }

    if (config.env?.ANTHROPIC_BASE_URL) {
      console.log(`Base URL: ${config.env.ANTHROPIC_BASE_URL}`);
    }

    if (config.model) {
      console.log(`模型: ${config.model}`);
    }
  } else {
    console.log(colors.red('未找到配置文件'));
  }

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}

// 删除配置文件
function deleteProfile(profileName) {
  initProfilesDir();

  if (!profileName) {
    console.error(colors.red('错误: 请指定要删除的配置文件名称'));
    process.exit(1);
  }

  const profileFile = path.join(PROFILES_DIR, `${profileName}.json`);

  if (!fs.existsSync(profileFile)) {
    console.error(colors.red(`错误: 配置文件 '${profileName}' 不存在`));
    process.exit(1);
  }

  // 检查是否是当前配置
  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    const currentProfile = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
    if (currentProfile === profileName) {
      console.log(colors.yellow('警告: 这是当前正在使用的配置文件'));
      fs.unlinkSync(CURRENT_PROFILE_FILE);
    }
  }

  fs.unlinkSync(profileFile);
  console.log(colors.green(`✓ 配置文件 '${profileName}' 已删除`));
}

// 从当前设置导入
function importProfile(profileName) {
  initProfilesDir();

  if (!profileName) {
    console.error(colors.red('错误: 请指定配置文件名称'));
    console.error('使用: claude-profile import <名称>');
    process.exit(1);
  }

  if (!fs.existsSync(CONFIG_FILE)) {
    console.error(colors.red(`错误: 当前配置文件不存在: ${CONFIG_FILE}`));
    process.exit(1);
  }

  const profileFile = path.join(PROFILES_DIR, `${profileName}.json`);

  if (fs.existsSync(profileFile)) {
    console.error(colors.red(`错误: 配置文件 '${profileName}' 已存在`));
    process.exit(1);
  }

  fs.copyFileSync(CONFIG_FILE, profileFile);
  console.log(colors.green(`✓ 当前设置已导入为配置文件: ${profileName}`));
}

// 重命名配置文件
function renameProfile(oldName, newName) {
  initProfilesDir();

  if (!oldName || !newName) {
    console.error(colors.red('错误: 请指定旧名称和新名称'));
    console.error('使用: claude-profile rename <旧名> <新名>');
    process.exit(1);
  }

  const oldFile = path.join(PROFILES_DIR, `${oldName}.json`);
  const newFile = path.join(PROFILES_DIR, `${newName}.json`);

  if (!fs.existsSync(oldFile)) {
    console.error(colors.red(`错误: 配置文件 '${oldName}' 不存在`));
    process.exit(1);
  }

  if (fs.existsSync(newFile)) {
    console.error(colors.red(`错误: 配置文件 '${newName}' 已存在`));
    process.exit(1);
  }

  fs.renameSync(oldFile, newFile);

  // 更新当前配置记录
  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    const current = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
    if (current === oldName) {
      fs.writeFileSync(CURRENT_PROFILE_FILE, newName);
    }
  }

  console.log(colors.green(`✓ 配置文件已重命名: ${oldName} -> ${newName}`));
}

// 编辑配置文件
function editProfile(profileName) {
  initProfilesDir();

  if (!profileName) {
    console.error(colors.red('错误: 请指定配置文件名称'));
    process.exit(1);
  }

  const profileFile = path.join(PROFILES_DIR, `${profileName}.json`);

  if (!fs.existsSync(profileFile)) {
    console.error(colors.red(`错误: 配置文件 '${profileName}' 不存在`));
    process.exit(1);
  }

  const editor = process.env.EDITOR || 'vi';
  const { spawn } = require('child_process');

  console.log('');
  console.log(colors.green(`✓ 配置文件 '${profileName}' 已编辑`));
  console.log("如果这是当前配置，请使用 'claude-profile switch " + profileName + "' 重新应用");

  spawn(editor, [profileFile], {
    stdio: 'inherit'
  });
}

// CLI 程序
program
  .name('claude-profile')
  .description('Claude 配置文件管理工具 - 管理多个 API key 和模型配置')
  .version('1.0.0');

program
  .command('list')
  .alias('ls')
  .description('列出所有配置文件')
  .action(listProfiles);

program
  .command('add <name>')
  .alias('new')
  .description('添加新配置文件')
  .option('-k, --key <key>', 'API Key')
  .option('-u, --url <url>', 'Base URL')
  .option('-m, --model <model>', '模型名称')
  .action(addProfile);

program
  .command('switch <name>')
  .alias('use')
  .description('切换到指定配置文件')
  .action(switchProfile);

program
  .command('delete <name>')
  .alias('rm')
  .description('删除配置文件')
  .action(deleteProfile);

program
  .command('show')
  .alias('current')
  .description('显示当前配置')
  .action(showCurrent);

program
  .command('edit <name>')
  .description('编辑现有配置文件')
  .action(editProfile);

program
  .command('import <name>')
  .description('从当前设置导入为新配置')
  .action(importProfile);

program
  .command('rename <oldName> <newName>')
  .description('重命名配置文件')
  .action(renameProfile);

program.parse();
