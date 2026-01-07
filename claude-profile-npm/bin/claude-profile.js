#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const os = require('os');
const inquirer = require('inquirer');
const { program } = require('commander');

// 扩展 inquirer 以支持 ESC 键事件
function enhanceInquirerForEscapeKey() {
  // 保存原始 prompt 类型
  const originalPrompt = inquirer.prompt;
  const originalListPrompt = inquirer.prompt.prompts['list'];
  const originalInputPrompt = inquirer.prompt.prompts['input'];
  const originalConfirmPrompt = inquirer.prompt.prompts['confirm'];

  // 装饰 list 类型 prompt，添加 ESC 键支持
  class EnhancedListPrompt extends originalListPrompt {
    _run(cb) {
      const self = this;
      this.done = cb;

      const events = require('/Users/tendollar/Code/changeModel/claude-profile-npm/node_modules/inquirer/lib/utils/events')(this.rl);

      // 监听 ESC 键事件
      events.keypress.pipe(
        require('rxjs/operators').filter(({ key }) => key && key.name === 'escape'),
        require('rxjs/operators').takeUntil(events.line)
      ).forEach(() => {
        this.screen.done();
        require('cli-cursor').show();
        // 抛出特殊的错误来表示 ESC 键被按下
        const err = new Error('ESC key pressed');
        err.isEscape = true;
        this.done(err);
      });

      events.normalizedUpKey.pipe(require('rxjs/operators').takeUntil(events.line)).forEach(this.onUpKey.bind(this));
      events.normalizedDownKey.pipe(require('rxjs/operators').takeUntil(events.line)).forEach(this.onDownKey.bind(this));
      events.numberKey.pipe(require('rxjs/operators').takeUntil(events.line)).forEach(this.onNumberKey.bind(this));
      events.line
        .pipe(
          require('rxjs/operators').take(1),
          require('rxjs/operators').map(this.getCurrentValue.bind(this)),
          require('rxjs/operators').flatMap((value) =>
            require('run-async')(self.opt.filter)(value, self.answers).catch((err) => err)
          )
        )
        .forEach(this.onSubmit.bind(this));

      require('cli-cursor').hide();
      this.render();

      return this;
    }
  }

  // 装饰 input 类型 prompt，添加 ESC 键支持
  class EnhancedInputPrompt extends originalInputPrompt {
    _run(cb) {
      const self = this;
      this.done = cb;

      const events = require('/Users/tendollar/Code/changeModel/claude-profile-npm/node_modules/inquirer/lib/utils/events')(this.rl);

      // 监听 ESC 键事件
      events.keypress.pipe(
        require('rxjs/operators').filter(({ key }) => key && key.name === 'escape'),
        require('rxjs/operators').takeUntil(events.line)
      ).forEach(() => {
        this.screen.done();
        // 抛出特殊的错误来表示 ESC 键被按下
        const err = new Error('ESC key pressed');
        err.isEscape = true;
        this.done(err);
      });

      const submit = events.line.pipe(require('rxjs/operators').map(this.filterInput.bind(this)));
      const validation = this.handleSubmitEvents(submit);
      validation.success.forEach(this.onEnd.bind(this));
      validation.error.forEach(this.onError.bind(this));
      events.keypress.pipe(require('rxjs/operators').takeUntil(validation.success)).forEach(this.onKeypress.bind(this));

      this.render();
      return this;
    }
  }

  // 装饰 confirm 类型 prompt，添加 ESC 键支持
  class EnhancedConfirmPrompt extends originalConfirmPrompt {
    _run(cb) {
      const self = this;
      this.done = cb;

      const events = require('/Users/tendollar/Code/changeModel/claude-profile-npm/node_modules/inquirer/lib/utils/events')(this.rl);

      // 监听 ESC 键事件
      events.keypress.pipe(
        require('rxjs/operators').filter(({ key }) => key && key.name === 'escape'),
        require('rxjs/operators').takeUntil(events.line)
      ).forEach(() => {
        this.screen.done();
        // 抛出特殊的错误来表示 ESC 键被按下
        const err = new Error('ESC key pressed');
        err.isEscape = true;
        this.done(err);
      });

      events.keypress.pipe(require('rxjs/operators').takeUntil(events.line)).forEach(this.onKeypress.bind(this));
      events.line.pipe(require('rxjs/operators').take(1)).forEach(this.onEnd.bind(this));

      this.render();
      return this;
    }
  }

  // 重新注册装饰后的 prompt 类型
  inquirer.prompt.registerPrompt('list', EnhancedListPrompt);
  inquirer.prompt.registerPrompt('input', EnhancedInputPrompt);
  inquirer.prompt.registerPrompt('confirm', EnhancedConfirmPrompt);

  // 装饰 prompt 函数，以便更好地处理 ESC 键事件
  const enhancedPrompt = function(questions, answers) {
    return originalPrompt(questions, answers).catch(err => {
      if (err && err.isEscape) {
        // 重新抛出以允许上层代码识别
        throw err;
      }
      return Promise.reject(err);
    });
  };

  // 复制原始 prompt 函数的属性
  Object.assign(enhancedPrompt, originalPrompt);
  inquirer.prompt = enhancedPrompt;
}

// 初始化 ESC 键支持
enhanceInquirerForEscapeKey();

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

// 主菜单
async function mainMenu() {
  const choices = [
    { name: colors.red('0.') + ' 退出', value: '0' },
    new inquirer.Separator('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'),
    { name: colors.green('1.') + ' 查看所有配置', value: '1' },
    { name: colors.green('2.') + ' 添加新配置', value: '2' },
    { name: colors.green('3.') + ' 切换配置', value: '3' },
    { name: colors.green('4.') + ' 删除配置', value: '4' },
    { name: colors.green('5.') + ' 查看当前配置详情', value: '5' },
    { name: colors.green('6.') + ' 编辑配置', value: '6' },
    { name: colors.green('7.') + ' 重命名配置', value: '7' }
  ];

  try {
    const answer = await inquirer.prompt({
      type: 'list',
      name: 'choice',
      message: colors.blue('请选择操作：') + colors.dim(' (按 ESC 退出)'),
      choices: choices,
      loop: false
    });

    return answer.choice;
  } catch (err) {
    // 捕获 ESC 键事件
    if (err && err.isEscape) {
      console.log('');
      console.log(colors.green('再见！'));
      process.exit(0);
    }
    // 其他错误重新抛出
    throw err;
  }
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

  try {
    await inquirer.prompt({
      type: 'confirm',
      name: 'continue',
      message: colors.cyan('按 Enter 键返回主菜单...') + colors.dim(' (按 ESC 返回)'),
      default: true
    });
  } catch (err) {
    if (err && err.isEscape) {
      // ESC 键返回主菜单，什么都不需要做
    } else {
      throw err;
    }
  }
}

// 添加新配置
async function addProfile() {
  clearScreen();
  showHeader();

  console.log(colors.blue('添加新配置'));
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

  try {
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'name',
        message: colors.cyan('配置名称 (例如: official, bigmodel):') + colors.dim(' (按 ESC 返回)'),
        validate: (value) => value.trim() !== '',
        filter: (value) => value.trim()
      },
      {
        type: 'input',
        name: 'key',
        message: colors.cyan('API Key:') + colors.dim(' (按 ESC 返回)'),
        validate: (value) => value.trim() !== '',
        filter: (value) => value.trim()
      },
      {
        type: 'input',
        name: 'url',
        message: colors.cyan('Base URL (默认: https://api.anthropic.com):') + colors.dim(' (按 ESC 返回)'),
        default: 'https://api.anthropic.com',
        filter: (value) => value.trim() || 'https://api.anthropic.com'
      },
      {
        type: 'list',
        name: 'model',
        message: colors.cyan('模型:') + colors.dim(' (按 ESC 返回)'),
        choices: [
          { name: 'claude-sonnet-4-5-20250929 (推荐)', value: 'claude-sonnet-4-5-20250929' },
          { name: 'claude-opus-4-5-20251101', value: 'claude-opus-4-5-20251101' },
          { name: 'claude-haiku-4-5-20251101', value: 'claude-haiku-4-5-20251101' },
          new inquirer.Separator(),
          { name: '其他 (手动输入)', value: 'custom' }
        ],
        default: 'claude-sonnet-4-5-20250929'
      },
      {
        type: 'input',
        name: 'customModel',
        message: colors.cyan('请输入模型名称:') + colors.dim(' (按 ESC 返回)'),
        when: (answers) => answers.model === 'custom',
        validate: (value) => value.trim() !== '',
        filter: (value) => value.trim()
      }
    ]);

    const profileName = answers.name;
    const apiKey = answers.key;
    const baseUrl = answers.url;
    const model = answers.model === 'custom' ? answers.customModel : answers.model;

    const profileFile = path.join(PROFILES_DIR, profileName + '.json');

    if (fs.existsSync(profileFile)) {
      console.log('');
      console.log(colors.red('✓ 配置文件 \'' + profileName + '\' 已存在'));
      await inquirer.prompt({
        type: 'confirm',
        name: 'continue',
        message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
        default: true
      });
      return;
    }

    const config = {
      env: {
        ANTHROPIC_AUTH_TOKEN: apiKey,
        ANTHROPIC_BASE_URL: baseUrl,
        API_TIMEOUT_MS: '3000000',
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1'
      },
      model: model
    };

    fs.writeFileSync(profileFile, JSON.stringify(config, null, 2));

    console.log('');
    console.log(colors.green('✓ 配置文件已创建'));
    console.log('  名称: ' + profileName);
    console.log('  API Key: ' + apiKey.substring(0, 10) + '...');
    console.log('  Base URL: ' + baseUrl);
    console.log('  模型: ' + model);

    await inquirer.prompt({
      type: 'confirm',
      name: 'continue',
      message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
      default: true
    });
  } catch (err) {
    if (err && err.isEscape) {
      // ESC 键返回主菜单，什么都不需要做
    } else {
      throw err;
    }
  }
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
    await inquirer.prompt({
      type: 'confirm',
      name: 'continue',
      message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
      default: true
    });
    return;
  }

  const choices = files.map(file => {
    const profileName = path.basename(file, '.json');
    const profilePath = path.join(PROFILES_DIR, file);
    const profile = JSON.parse(fs.readFileSync(profilePath, 'utf8'));
    const isCurrent = profileName === currentProfile;

    let label = profileName;
    if (isCurrent) {
      label = colors.green(profileName + ' [当前]');
    }

    return {
      name: label,
      value: profileName
    };
  });

  choices.push(new inquirer.Separator('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  choices.push({ name: colors.red('返回主菜单'), value: 'back' });

  try {
    const answer = await inquirer.prompt({
      type: 'list',
      name: 'profileName',
      message: colors.blue('选择要切换的配置：') + colors.dim(' (按 ESC 返回)'),
      choices: choices,
      loop: false
    });

    if (answer.profileName === 'back') {
      return;
    }

    const profileFile = path.join(PROFILES_DIR, answer.profileName + '.json');

    // 备份当前配置
    if (fs.existsSync(CONFIG_FILE)) {
      const backupFile = CONFIG_FILE + '.backup.' + new Date().toISOString().replace(/[:.]/g, '-');
      fs.copyFileSync(CONFIG_FILE, backupFile);
    }

    // 复制配置文件
    fs.copyFileSync(profileFile, CONFIG_FILE);

    // 记录当前配置
    fs.writeFileSync(CURRENT_PROFILE_FILE, answer.profileName);

    // 显示配置信息
    const profile = JSON.parse(fs.readFileSync(profileFile, 'utf8'));
    const baseUrl = profile.env && profile.env.ANTHROPIC_BASE_URL ? profile.env.ANTHROPIC_BASE_URL : 'N/A';
    const model = profile.model || 'N/A';

    console.log('');
    console.log(colors.green('✓ 已切换到配置文件: ' + answer.profileName));
    console.log('  Base URL: ' + baseUrl);
    console.log('  模型: ' + model);
    console.log('');
    console.log(colors.yellow('⚠️  请重启 Claude Code 以使更改生效'));

    await inquirer.prompt({
      type: 'confirm',
      name: 'continue',
      message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
      default: true
    });
  } catch (err) {
    if (err && err.isEscape) {
      // ESC 键返回主菜单，什么都不需要做
    } else {
      throw err;
    }
  }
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
    await inquirer.prompt({
      type: 'confirm',
      name: 'continue',
      message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
      default: true
    });
    return;
  }

  const choices = files.map(file => {
    const profileName = path.basename(file, '.json');
    const isCurrent = profileName === currentProfile;

    let label = profileName;
    if (isCurrent) {
      label = colors.green(profileName + ' [当前]');
    }

    return {
      name: label,
      value: profileName
    };
  });

  choices.push(new inquirer.Separator('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  choices.push({ name: colors.red('返回主菜单'), value: 'back' });

  try {
    const answer = await inquirer.prompt({
      type: 'list',
      name: 'profileName',
      message: colors.blue('选择要删除的配置：') + colors.dim(' (按 ESC 返回)'),
      choices: choices,
      loop: false
    });

    if (answer.profileName === 'back') {
      return;
    }

    const confirm = await inquirer.prompt({
      type: 'confirm',
      name: 'confirm',
      message: colors.red('确定要删除配置 \'' + answer.profileName + '\' 吗?') + colors.dim(' (按 ESC 取消)'),
      default: false
    });

    if (!confirm.confirm) {
      console.log('');
      console.log(colors.yellow('已取消'));
      await inquirer.prompt({
        type: 'confirm',
        name: 'continue',
        message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
        default: true
      });
      return;
    }

    // 检查是否是当前配置
    if (currentProfile === answer.profileName) {
      fs.unlinkSync(CURRENT_PROFILE_FILE);
    }

    const profileFile = path.join(PROFILES_DIR, answer.profileName + '.json');
    fs.unlinkSync(profileFile);

    console.log('');
    console.log(colors.green('✓ 配置文件 \'' + answer.profileName + '\' 已删除'));

    await inquirer.prompt({
      type: 'confirm',
      name: 'continue',
      message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
      default: true
    });
  } catch (err) {
    if (err && err.isEscape) {
      // ESC 键返回主菜单，什么都不需要做
    } else {
      throw err;
    }
  }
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

  try {
    await inquirer.prompt({
      type: 'confirm',
      name: 'continue',
      message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
      default: true
    });
  } catch (err) {
    if (err && err.isEscape) {
      // ESC 键返回主菜单，什么都不需要做
    } else {
      throw err;
    }
  }
}

// 编辑配置
async function editProfile() {
  clearScreen();
  showHeader();

  const files = fs.readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json'));

  if (files.length === 0) {
    console.log(colors.yellow('没有可用的配置文件'));
    await inquirer.prompt({
      type: 'confirm',
      name: 'continue',
      message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
      default: true
    });
    return;
  }

  const choices = files.map(file => {
    const profileName = path.basename(file, '.json');
    return { name: profileName, value: profileName };
  });

  choices.push(new inquirer.Separator('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  choices.push({ name: colors.red('返回主菜单'), value: 'back' });

  try {
    const answer = await inquirer.prompt({
      type: 'list',
      name: 'profileName',
      message: colors.blue('选择要编辑的配置：') + colors.dim(' (按 ESC 返回)'),
      choices: choices,
      loop: false
    });

    if (answer.profileName === 'back') {
      return;
    }

    const profileFile = path.join(PROFILES_DIR, answer.profileName + '.json');
    const profile = JSON.parse(fs.readFileSync(profileFile, 'utf8'));

    console.log('');
    console.log(colors.blue('编辑配置: ' + answer.profileName));
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');

    const currentKeyDisplay = profile.env.ANTHROPIC_AUTH_TOKEN.substring(0, 10) + '...';

    const updates = await inquirer.prompt([
      {
        type: 'input',
        name: 'apiKey',
        message: colors.cyan('API Key [' + currentKeyDisplay + ']:') + colors.dim(' (按 ESC 取消)'),
        default: '',
        filter: (value) => value.trim()
      },
      {
        type: 'input',
        name: 'baseUrl',
        message: colors.cyan('Base URL [' + profile.env.ANTHROPIC_BASE_URL + ']:') + colors.dim(' (按 ESC 取消)'),
        default: '',
        filter: (value) => value.trim()
      },
      {
        type: 'list',
        name: 'model',
        message: colors.cyan('模型 [' + profile.model + ']:') + colors.dim(' (按 ESC 取消)'),
        choices: [
          { name: '保持不变', value: 'keep' },
          { name: 'claude-sonnet-4-5-20250929 (推荐)', value: 'claude-sonnet-4-5-20250929' },
          { name: 'claude-opus-4-5-20251101', value: 'claude-opus-4-5-20251101' },
          { name: 'claude-haiku-4-5-20251101', value: 'claude-haiku-4-5-20251101' },
          new inquirer.Separator(),
          { name: '其他 (手动输入)', value: 'custom' }
        ],
        default: 'keep'
      },
      {
        type: 'input',
        name: 'customModel',
        message: colors.cyan('请输入模型名称:') + colors.dim(' (按 ESC 取消)'),
        when: (answers) => answers.model === 'custom',
        validate: (value) => value.trim() !== '',
        filter: (value) => value.trim()
      }
    ]);

    if (updates.apiKey) {
      profile.env.ANTHROPIC_AUTH_TOKEN = updates.apiKey;
    }

    if (updates.baseUrl) {
      profile.env.ANTHROPIC_BASE_URL = updates.baseUrl;
    }

    if (updates.model !== 'keep') {
      profile.model = updates.model === 'custom' ? updates.customModel : updates.model;
    }

    fs.writeFileSync(profileFile, JSON.stringify(profile, null, 2));

    console.log('');
    console.log(colors.green('✓ 配置已更新'));

    await inquirer.prompt({
      type: 'confirm',
      name: 'continue',
      message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
      default: true
    });
  } catch (err) {
    if (err && err.isEscape) {
      // ESC 键返回主菜单，什么都不需要做
    } else {
      throw err;
    }
  }
}

// 重命名配置
async function renameProfile() {
  clearScreen();
  showHeader();

  const files = fs.readdirSync(PROFILES_DIR).filter(f => f.endsWith('.json'));

  if (files.length === 0) {
    console.log(colors.yellow('没有可用的配置文件'));
    await inquirer.prompt({
      type: 'confirm',
      name: 'continue',
      message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
      default: true
    });
    return;
  }

  const choices = files.map(file => {
    const profileName = path.basename(file, '.json');
    return { name: profileName, value: profileName };
  });

  choices.push(new inquirer.Separator('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'));
  choices.push({ name: colors.red('返回主菜单'), value: 'back' });

  try {
    const answer = await inquirer.prompt({
      type: 'list',
      name: 'oldName',
      message: colors.blue('选择要重命名的配置：') + colors.dim(' (按 ESC 返回)'),
      choices: choices,
      loop: false
    });

    if (answer.oldName === 'back') {
      return;
    }

    const newName = await inquirer.prompt({
      type: 'input',
      name: 'newName',
      message: colors.cyan('新名称 (当前: ' + answer.oldName + '):') + colors.dim(' (按 ESC 取消)'),
      validate: (value) => value.trim() !== '',
      filter: (value) => value.trim()
    });

    const oldFile = path.join(PROFILES_DIR, answer.oldName + '.json');
    const newFile = path.join(PROFILES_DIR, newName.newName + '.json');

    if (fs.existsSync(newFile)) {
      console.log('');
      console.log(colors.red('✓ 配置文件 \'' + newName.newName + '\' 已存在'));
      await inquirer.prompt({
        type: 'confirm',
        name: 'continue',
        message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
        default: true
      });
      return;
    }

    fs.renameSync(oldFile, newFile);

    // 更新当前配置记录
    if (fs.existsSync(CURRENT_PROFILE_FILE)) {
      const current = fs.readFileSync(CURRENT_PROFILE_FILE, 'utf8').trim();
      if (current === answer.oldName) {
        fs.writeFileSync(CURRENT_PROFILE_FILE, newName.newName);
      }
    }

    console.log('');
    console.log(colors.green('✓ 配置已重命名: ' + answer.oldName + ' -> ' + newName.newName));

    await inquirer.prompt({
      type: 'confirm',
      name: 'continue',
      message: colors.cyan('按 Enter 键返回...') + colors.dim(' (按 ESC 返回)'),
      default: true
    });
  } catch (err) {
    if (err && err.isEscape) {
      // ESC 键返回主菜单，什么都不需要做
    } else {
      throw err;
    }
  }
}

// 向导模式主循环
async function wizardMode() {
  initProfilesDir();

  while (true) {
    clearScreen();
    showHeader();
    showCurrentInfo();

    try {
      const choice = await mainMenu();

      switch (choice) {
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
          process.exit(0);
          break;
        default:
          console.log('');
          console.log(colors.red('✓ 无效的选择，请重新输入'));
          await inquirer.prompt({
            type: 'confirm',
            name: 'continue',
            message: colors.cyan('按 Enter 键继续...') + colors.dim(' (按 ESC 返回主菜单)'),
            default: true
          });
      }
    } catch (err) {
      if (err && err.isEscape) {
        // ESC 键返回主菜单，重新开始循环
        continue;
      } else {
        console.log('');
        console.log(colors.red('✓ 发生错误: ' + err.message));
        await inquirer.prompt({
          type: 'confirm',
          name: 'continue',
          message: colors.cyan('按 Enter 键继续...') + colors.dim(' (按 ESC 退出)'),
          default: true
        });
      }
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

  if (fs.existsSync(CONFIG_FILE)) {
    const backupFile = CONFIG_FILE + '.backup.' + new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(CONFIG_FILE, backupFile);
  }

  fs.copyFileSync(profileFile, CONFIG_FILE);
  fs.writeFileSync(CURRENT_PROFILE_FILE, profileName);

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
  wizardMode();
} else {
  program.parse();
}
