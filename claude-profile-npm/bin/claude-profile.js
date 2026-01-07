#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const os = require('os');
const readline = require('readline');
const { program } = require('commander');

// 配置路径
const PROFILES_DIR = path.join(os.homedir(), '.claude-profiles');
const CONFIG_FILE = path.join(os.homedir(), '.claude', 'settings.json');
const CURRENT_PROFILE_FILE = path.join(PROFILES_DIR, '.current');

// 颜色输出函数
const colors = {
  green: (text) => '\x1b[32m' + text + '\x1b[0m',
  blue: (text) => '\x1b[34m' + text + '\x1b[0m',
  yellow: (text) => '\x1b[33m' + text + '\x1b[0m',
  red: (text) => '\x1b[31m' + text + '\x1b[0m',
  cyan: (text) => '\x1b[36m' + text + '\x1b[0m',
  dim: (text) => '\x1b[2m' + text + '\x1b[0m',
  bold: (text) => '\x1b[1m' + text + '\x1b[0m',
};

// 创建 readline 接口
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// 问题函数
const question = (prompt) => new Promise(resolve => rl.question(prompt, resolve));

// 初始化配置目录
function initProfilesDir() {
  if (!fs.existsSync(PROFILES_DIR)) {
    fs.mkdirSync(PROFILES_DIR, { recursive: true });
  }
}

// 清屏函数
function clearScreen() {
  console.log('\n'.repeat(50));
}

// 显示标题
function showHeader() {
  console.log('');
  console.log(colors.cyan('╔══════════════════════════════════════════════════════════╗'));
  console.log(colors.cyan('║') + colors.bold('          Claude 配置文件管理工具 - 向导模式              ') + colors.cyan('║'));
  console.log(colors.cyan('╚══════════════════════════════════════════════════════════╝'));
  console.log('');
}

// 显示当前配置信息
function showCurrentInfo() {
  let currentProfile = '';
  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    currentProfile = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
  }

  const files = fs.readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json'));

  if (currentProfile) {
    console.log(colors.green('● 当前配置: ' + currentProfile));
  } else {
    console.log(colors.yellow('● 当前配置: 未设置'));
  }

  console.log(colors.dim('● 配置数量: ' + files.length + ' 个'));
  console.log('');
}

// 显示主菜单
async function showMainMenu() {
  console.log(colors.blue('请选择操作：'));
  console.log('');
  console.log('  ' + colors.green('1.') + ' 查看所有配置');
  console.log('  ' + colors.green('2.') + ' 添加新配置');
  console.log('  ' + colors.green('3.') + ' 切换配置');
  console.log('  ' + colors.green('4.') + ' 删除配置');
  console.log('  ' + colors.green('5.') + ' 查看当前配置详情');
  console.log('  ' + colors.green('6.') + ' 编辑配置');
  console.log('  ' + colors.green('7.') + ' 重命名配置');
  console.log('');
  console.log('  ' + colors.red('0.') + ' 退出');
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const answer = await question(colors.cyan('请输入选项 (0-7): '));
  return answer.trim();
}

// 列出所有配置
async function listProfiles() {
  clearScreen();
  showHeader();

  let currentProfile = '';
  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    currentProfile = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
  }

  console.log(colors.blue('所有配置文件：'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const files = fs.readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json'));

  if (files.length === 0) {
    console.log(colors.yellow('  (暂无配置文件)'));
  } else {
    files.forEach((file, index) => {
      const profileName = path.basename(file, '.json');
      const profilePath = path.join(PROFILES_DIR, file);
      const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));

      const isCurrent = profileName === currentProfile;
      const bullet = isCurrent ? colors.green('●') : '○';
      const currentLabel = isCurrent ? colors.green(' [当前]') : '';
      const num = colors.bold((index + 1) + '. ');

      console.log('  ' + bullet + ' ' + num + profileName + currentLabel);

      // 显示配置摘要
      if (profile.env) {
        if (profile.env.ANTHROPIC_BASE_URL) {
          console.log(colors.dim('     URL: ' + profile.env.ANTHROPIC_BASE_URL));
        }
      }
      if (profile.model) {
        console.log(colors.dim('     模型: ' + profile.model));
      }
    });
  }

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  await question(colors.cyan('\n按 Enter 键返回...'));
}

// 添加新配置
async function addProfile() {
  clearScreen();
  showHeader();

  console.log(colors.blue('添加新配置'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');

  const profileName = await question(colors.cyan('配置名称 (例如: official, bigmodel): '));

  if (!profileName || profileName.trim() === '') {
    console.log(colors.red('✓ 配置名称不能为空'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  const profileFile = path.join(PROFILES_DIR, profileName + '.json');

  if (fs.existsSync(profileFile)) {
    console.log(colors.red('✓ 配置文件 \'' + profileName + '\' 已存在'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  console.log('');
  const apiKey = await question(colors.cyan('API Key: '));

  if (!apiKey || apiKey.trim() === '') {
    console.log(colors.red('✓ API Key 不能为空'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  console.log('');
  const baseUrlInput = await question(colors.cyan('Base URL (默认: https://api.anthropic.com): '));
  const finalBaseUrl = baseUrlInput.trim() || 'https://api.anthropic.com';

  console.log('');
  console.log(colors.dim('常用模型:'));
  console.log(colors.dim('  1. claude-sonnet-4-5-20250929 (推荐)'));
  console.log(colors.dim('  2. claude-opus-4-5-20251101'));
  console.log(colors.dim('  3. claude-haiku-4-5-20251101'));
  console.log('');

  const modelInput = await question(colors.cyan('模型 (默认: claude-sonnet-4-5-20250929): '));
  const finalModel = modelInput.trim() || 'claude-sonnet-4-5-20250929';

  // 创建配置文件
  const config = {
    env: {
      ANTHROPIC_AUTH_TOKEN: apiKey,
      ANTHROPIC_BASE_URL: finalBaseUrl,
      API_TIMEOUT_MS: '3000000',
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1'
    },
    model: finalModel
  };

  fs.writeFileSync(profileFile, JSON.stringify(config, null, 2));

  console.log('');
  console.log(colors.green('✓ 配置文件已创建'));
  console.log('  名称: ' + profileName);
  console.log('  API Key: ' + apiKey.substring(0, 10) + '...');
  console.log('  Base URL: ' + finalBaseUrl);
  console.log('  模型: ' + finalModel);

  await question(colors.cyan('\n按 Enter 键返回...'));
}

// 切换配置
async function switchProfile() {
  clearScreen();
  showHeader();

  let currentProfile = '';
  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    currentProfile = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
  }

  const files = fs.readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json'));

  if (files.length === 0) {
    console.log(colors.yellow('没有可用的配置文件'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  console.log(colors.blue('选择要切换的配置：'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  files.forEach((file, index) => {
    const profileName = path.basename(file, '.json');
    const isCurrent = profileName === currentProfile;
    const currentLabel = isCurrent ? colors.green(' [当前]') : '';
    console.log('  ' + colors.bold((index + 1) + '. ') + profileName + currentLabel);
  });

  console.log('  ' + colors.red('0. 返回'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const answer = await question(colors.cyan('\n请选择 (输入编号): '));
  const choice = parseInt(answer.trim());

  if (isNaN(choice) || choice < 0 || choice > files.length) {
    console.log(colors.red('✓ 无效的选择'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  if (choice === 0) {
    return;
  }

  const selectedFile = files[choice - 1];
  const profileName = path.basename(selectedFile, '.json');
  const profileFile = path.join(PROFILES_DIR, selectedFile);

  // 备份当前配置
  if (fs.existsSync(CONFIG_FILE)) {
    const backupFile = CONFIG_FILE + '.backup.' + new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(CONFIG_FILE, backupFile);
  }

  // 复制配置文件
  fs.copyFileSync(profileFile, CONFIG_FILE);

  // 记录当前配置
  fs.writeFileSync(CURRENT_PROFILE_FILE, profileName);

  // 显示配置信息
  const profile = JSON.parse(fs.readFileSync(profileFile, 'utf8'));
  const baseUrl = profile.env && profile.env.ANTHROPIC_BASE_URL ? profile.env.ANTHROPIC_BASE_URL : 'N/A';
  const model = profile.model || 'N/A';

  console.log('');
  console.log(colors.green('✓ 已切换到配置文件: ' + profileName));
  console.log('  Base URL: ' + baseUrl);
  console.log('  模型: ' + model);
  console.log('');
  console.log(colors.yellow('⚠️  请重启 Claude Code 以使更改生效'));

  await question(colors.cyan('\n按 Enter 键返回...'));
}

// 删除配置
async function deleteProfile() {
  clearScreen();
  showHeader();

  let currentProfile = '';
  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    currentProfile = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
  }

  const files = fs.readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json'));

  if (files.length === 0) {
    console.log(colors.yellow('没有可用的配置文件'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  console.log(colors.blue('选择要删除的配置：'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  files.forEach((file, index) => {
    const profileName = path.basename(file, '.json');
    const isCurrent = profileName === currentProfile;
    const currentLabel = isCurrent ? colors.green(' [当前]') : '';
    console.log('  ' + colors.bold((index + 1) + '. ') + profileName + currentLabel);
  });

  console.log('  ' + colors.red('0. 返回'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const answer = await question(colors.cyan('\n请选择 (输入编号): '));
  const choice = parseInt(answer.trim());

  if (isNaN(choice) || choice < 0 || choice > files.length) {
    console.log(colors.red('✓ 无效的选择'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  if (choice === 0) {
    return;
  }

  const selectedFile = files[choice - 1];
  const profileName = path.basename(selectedFile, '.json');
  const profileFile = path.join(PROFILES_DIR, selectedFile);

  // 确认删除
  console.log('');
  const confirm = await question(colors.red('确定要删除配置 \'' + profileName + '\' 吗? (y/N): '));

  if (confirm.toLowerCase() !== 'y') {
    console.log(colors.yellow('已取消'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  // 检查是否是当前配置
  if (currentProfile === profileName) {
    fs.unlinkSync(CURRENT_PROFILE_FILE);
  }

  fs.unlinkSync(profileFile);
  console.log(colors.green('✓ 配置文件 \'' + profileName + '\' 已删除'));

  await question(colors.cyan('\n按 Enter 键返回...'));
}

// 显示当前配置详情
async function showCurrentConfig() {
  clearScreen();
  showHeader();

  console.log(colors.blue('当前配置详情'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    const currentProfile = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
    console.log(colors.green('配置文件: ' + currentProfile));
  } else {
    console.log(colors.yellow('配置文件: (未命名或手动配置)'));
  }

  console.log('');

  if (fs.existsSync(CONFIG_FILE)) {
    const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));

    if (config.env && config.env.ANTHROPIC_AUTH_TOKEN) {
      const key = config.env.ANTHROPIC_AUTH_TOKEN;
      console.log('API Key: ' + key.substring(0, 10) + '...');
    }

    if (config.env && config.env.ANTHROPIC_BASE_URL) {
      console.log('Base URL: ' + config.env.ANTHROPIC_BASE_URL);
    }

    if (config.model) {
      console.log('模型: ' + config.model);
    }
  } else {
    console.log(colors.red('未找到配置文件'));
  }

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  await question(colors.cyan('\n按 Enter 键返回...'));
}

// 编辑配置
async function editProfile() {
  clearScreen();
  showHeader();

  const files = fs.readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json'));

  if (files.length === 0) {
    console.log(colors.yellow('没有可用的配置文件'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  console.log(colors.blue('选择要编辑的配置：'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  files.forEach((file, index) => {
    const profileName = path.basename(file, '.json');
    console.log('  ' + colors.bold((index + 1) + '. ') + profileName);
  });

  console.log('  ' + colors.red('0. 返回'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const answer = await question(colors.cyan('\n请选择 (输入编号): '));
  const choice = parseInt(answer.trim());

  if (isNaN(choice) || choice < 0 || choice > files.length) {
    console.log(colors.red('✓ 无效的选择'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  if (choice === 0) {
    return;
  }

  const selectedFile = files[choice - 1];
  const profileName = path.basename(selectedFile, '.json');
  const profileFile = path.join(PROFILES_DIR, selectedFile);
  const profile = JSON.parse(fs.readFileSync(profileFile, 'utf8'));

  console.log('');
  console.log(colors.blue('编辑配置: ' + profileName));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');

  const currentKeyDisplay = profile.env.ANTHROPIC_AUTH_TOKEN.substring(0, 10) + '...';
  const apiKey = await question(colors.cyan('API Key [' + currentKeyDisplay + ']: '));
  if (apiKey.trim()) {
    profile.env.ANTHROPIC_AUTH_TOKEN = apiKey;
  }

  const baseUrlInput = await question(colors.cyan('Base URL [' + profile.env.ANTHROPIC_BASE_URL + ']: '));
  if (baseUrlInput.trim()) {
    profile.env.ANTHROPIC_BASE_URL = baseUrlInput;
  }

  const modelInput = await question(colors.cyan('模型 [' + profile.model + ']: '));
  if (modelInput.trim()) {
    profile.model = modelInput;
  }

  fs.writeFileSync(profileFile, JSON.stringify(profile, null, 2));

  console.log('');
  console.log(colors.green('✓ 配置已更新'));

  await question(colors.cyan('\n按 Enter 键返回...'));
}

// 重命名配置
async function renameProfile() {
  clearScreen();
  showHeader();

  const files = fs.readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json'));

  if (files.length === 0) {
    console.log(colors.yellow('没有可用的配置文件'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  console.log(colors.blue('选择要重命名的配置：'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  files.forEach((file, index) => {
    const profileName = path.basename(file, '.json');
    console.log('  ' + colors.bold((index + 1) + '. ') + profileName);
  });

  console.log('  ' + colors.red('0. 返回'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  const answer = await question(colors.cyan('\n请选择 (输入编号): '));
  const choice = parseInt(answer.trim());

  if (isNaN(choice) || choice < 0 || choice > files.length) {
    console.log(colors.red('✓ 无效的选择'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  if (choice === 0) {
    return;
  }

  const selectedFile = files[choice - 1];
  const oldName = path.basename(selectedFile, '.json');

  console.log('');
  const newName = await question(colors.cyan('新名称 (当前: ' + oldName + '): '));

  if (!newName || newName.trim() === '') {
    console.log(colors.red('✓ 新名称不能为空'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  const oldFile = path.join(PROFILES_DIR, oldName + '.json');
  const newFile = path.join(PROFILES_DIR, newName + '.json');

  if (fs.existsSync(newFile)) {
    console.log(colors.red('✓ 配置文件 \'' + newName + '\' 已存在'));
    await question(colors.cyan('\n按 Enter 键返回...'));
    return;
  }

  fs.renameSync(oldFile, newFile);

  // 更新当前配置记录
  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    const current = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
    if (current === oldName) {
      fs.writeFileSync(CURRENT_PROFILE_FILE, newName);
    }
  }

  console.log(colors.green('✓ 配置已重命名: ' + oldName + ' -> ' + newName));

  await question(colors.cyan('\n按 Enter 键返回...'));
}

// 向导模式主循环
async function wizardMode() {
  initProfilesDir();

  while (true) {
    clearScreen();
    showHeader();
    showCurrentInfo();

    const choice = await showMainMenu();

    switch (choice.trim()) {
      case '1':
        await listProfiles();
        break;
      case '2':
        await addProfile();
        break;
      case '3':
        await switchProfile();
        break;
      case '4':
        await deleteProfile();
        break;
      case '5':
        await showCurrentConfig();
        break;
      case '6':
        await editProfile();
        break;
      case '7':
        await renameProfile();
        break;
      case '0':
        console.log('');
        console.log(colors.green('再见！'));
        rl.close();
        process.exit(0);
        break;
      default:
        console.log(colors.red('✓ 无效的选择，请重新输入'));
        await question(colors.cyan('\n按 Enter 键继续...'));
    }
  }
}

// 命令行模式功能（保持向后兼容）
function cliListProfiles() {
  initProfilesDir();

  console.log('');
  console.log(colors.blue('Claude 配置文件列表:'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  let currentProfile = '';
  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    currentProfile = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
    console.log(colors.green('当前配置: ' + currentProfile));
  } else {
    console.log(colors.yellow('未找到当前配置文件信息'));
  }

  console.log('');
  console.log('可用配置文件:');

  const files = fs.readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json'));

  if (files.length === 0) {
    console.log(colors.yellow('  (暂无配置文件，使用向导模式添加)'));
  } else {
    files.forEach(file => {
      const profileName = path.basename(file, '.json');
      const profilePath = path.join(PROFILES_DIR, file);
      const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));

      const isCurrent = profileName === currentProfile;
      const bullet = isCurrent ? colors.green('●') : '○';

      console.log('  ' + bullet + ' ' + profileName + (isCurrent ? colors.green(' (当前)') : ''));

      if (profile.env && profile.env.ANTHROPIC_BASE_URL) {
        console.log('    URL: ' + profile.env.ANTHROPIC_BASE_URL);
      }
      if (profile.model) {
        console.log('    模型: ' + profile.model);
      }
      console.log('');
    });
  }

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}

function cliAddProfile(profileName, options) {
  initProfilesDir();

  if (!profileName) {
    console.error(colors.red('错误: 请指定配置文件名称'));
    console.error('使用向导模式交互式添加: claude-profile');
    console.error('或使用: claude-profile add <名称> --key <key> --url <url> --model <model>');
    process.exit(1);
  }

  const profileFile = path.join(PROFILES_DIR, profileName + '.json');

  if (fs.existsSync(profileFile)) {
    console.error(colors.red('错误: 配置文件 \'' + profileName + '\' 已存在'));
    process.exit(1);
  }

  var key = options.key;
  var url = options.url;
  var model = options.model;

  if (!key || !url || !model) {
    console.error(colors.red('错误: 请提供完整的参数'));
    console.error('使用: claude-profile add <名称> --key <key> --url <url> --model <model>');
    console.error('或使用向导模式: claude-profile');
    process.exit(1);
  }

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
  console.log(colors.green('✓ 配置文件 \'' + profileName + '\' 已创建'));
  console.log('  API Key: ' + key.substring(0, 10) + '...');
  console.log('  Base URL: ' + url);
  console.log('  模型: ' + model);
  console.log('');
  console.log('使用 \'claude-profile switch ' + profileName + '\' 或向导模式切换到此配置');
}

function cliSwitchProfile(profileName) {
  initProfilesDir();

  if (!profileName) {
    console.error(colors.red('错误: 请指定配置文件名称'));
    console.error('使用 \'claude-profile list\' 查看可用配置');
    process.exit(1);
  }

  const profileFile = path.join(PROFILES_DIR, profileName + '.json');

  if (!fs.existsSync(profileFile)) {
    console.error(colors.red('错误: 配置文件 \'' + profileName + '\' 不存在'));
    console.error('使用 \'claude-profile list\' 查看可用配置');
    process.exit(1);
  }

  // 备份当前配置
  if (fs.existsSync(CONFIG_FILE)) {
    const backupFile = CONFIG_FILE + '.backup.' + new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(CONFIG_FILE, backupFile);
  }

  // 复制配置文件
  fs.copyFileSync(profileFile, CONFIG_FILE);

  // 记录当前配置
  fs.writeFileSync(CURRENT_PROFILE_FILE, profileName);

  // 显示配置信息
  const profile = JSON.parse(fs.readFileSync(profileFile, 'utf8'));
  const baseUrl = profile.env && profile.env.ANTHROPIC_BASE_URL ? profile.env.ANTHROPIC_BASE_URL : 'N/A';
  const model = profile.model || 'N/A';

  console.log('');
  console.log(colors.green('✓ 已切换到配置文件: ' + profileName));
  console.log('  Base URL: ' + baseUrl);
  console.log('  模型: ' + model);
  console.log('');
  console.log(colors.yellow('请重启 Claude Code 以使更改生效'));
}

function cliShowCurrent() {
  console.log('');
  console.log(colors.blue('当前配置:'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    const currentProfile = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
    console.log(colors.green('配置文件: ' + currentProfile));
  } else {
    console.log(colors.yellow('配置文件: (未命名或手动配置)'));
  }

  console.log('');

  if (fs.existsSync(CONFIG_FILE)) {
    const config = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));

    if (config.env && config.env.ANTHROPIC_AUTH_TOKEN) {
      const key = config.env.ANTHROPIC_AUTH_TOKEN;
      console.log('API Key: ' + key.substring(0, 10) + '...');
    }

    if (config.env && config.env.ANTHROPIC_BASE_URL) {
      console.log('Base URL: ' + config.env.ANTHROPIC_BASE_URL);
    }

    if (config.model) {
      console.log('模型: ' + config.model);
    }
  } else {
    console.log(colors.red('未找到配置文件'));
  }

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
}

function cliDeleteProfile(profileName) {
  initProfilesDir();

  if (!profileName) {
    console.error(colors.red('错误: 请指定要删除的配置文件名称'));
    process.exit(1);
  }

  const profileFile = path.join(PROFILES_DIR, profileName + '.json');

  if (!fs.existsSync(profileFile)) {
    console.error(colors.red('错误: 配置文件 \'' + profileName + '\' 不存在'));
    process.exit(1);
  }

  // 检查是否是当前配置
  if (fs.existsSync(CURRENT_PROFILE_FILE)) {
    const currentProfile = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
    if (currentProfile === profileName) {
      fs.unlinkSync(CURRENT_PROFILE_FILE);
    }
  }

  fs.unlinkSync(profileFile);
  console.log(colors.green('✓ 配置文件 \'' + profileName + '\' 已删除'));
}

function cliRenameProfile(oldName, newName) {
  initProfilesDir();

  if (!oldName || !newName) {
    console.error(colors.red('错误: 请指定旧名称和新名称'));
    console.error('使用: claude-profile rename <旧名> <新名>');
    process.exit(1);
  }

  const oldFile = path.join(PROFILES_DIR, oldName + '.json');
  const newFile = path.join(PROFILES_DIR, newName + '.json');

  if (!fs.existsSync(oldFile)) {
    console.error(colors.red('错误: 配置文件 \'' + oldName + '\' 不存在'));
    process.exit(1);
  }

  if (fs.existsSync(newFile)) {
    console.error(colors.red('错误: 配置文件 \'' + newName + '\' 已存在'));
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

  console.log(colors.green('✓ 配置文件已重命名: ' + oldName + ' -> ' + newName));
}

// CLI 程序配置
program
  .name('claude-profile')
  .description('Claude 配置文件管理工具')
  .version('1.0.0');

program
  .command('list')
  .alias('ls')
  .description('列出所有配置文件')
  .action(cliListProfiles);

program
  .command('add <name>')
  .alias('new')
  .description('添加新配置文件')
  .option('-k, --key <key>', 'API Key')
  .option('-u, --url <url>', 'Base URL')
  .option('-m, --model <model>', '模型名称')
  .action(cliAddProfile);

program
  .command('switch <name>')
  .alias('use')
  .description('切换到指定配置文件')
  .action(cliSwitchProfile);

program
  .command('delete <name>')
  .alias('rm')
  .description('删除配置文件')
  .action(cliDeleteProfile);

program
  .command('show')
  .alias('current')
  .description('显示当前配置')
  .action(cliShowCurrent);

program
  .command('rename <oldName> <newName>')
  .description('重命名配置文件')
  .action(cliRenameProfile);

// 检查是否有命令行参数
var args = process.argv.slice(2);

if (args.length === 0) {
  // 没有参数，启动向导模式
  wizardMode();
} else {
  // 有参数，使用命令行模式
  program.parse();
}
