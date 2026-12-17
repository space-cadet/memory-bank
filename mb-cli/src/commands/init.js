import { mkdir, writeFile } from 'fs/promises';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_TEMPLATE_ROOT = path.join(__dirname, '..', '..', 'templates', 'memory-bank', 'database');
const MB_TEMPLATE_ROOT = path.join(__dirname, '..', '..', 'templates', 'memory-bank');
const PROTOCOL_CANDIDATE_ROOTS = [
  path.join(__dirname, '..', '..', 'memory-bank', 'protocols'),
  path.join(__dirname, '..', '..', 'templates', 'memory-bank', 'protocols')
];
const PROTOCOL_FILES = [
  'task-implementation-workflow.md',
  'error-handling-workflow.md',
  'file-update-workflow.md',
  'session-management-workflow.md',
  'memory-bank-update-workflow.md'
];
const SKILLS_CANDIDATE_ROOTS = [
  path.join(__dirname, '..', '..', 'templates', 'skills'),
  path.join(__dirname, '..', '..', '..', 'skills')
];
const SKILL_DIRS = [
  'mb-docs',
  'mb-init',
  'mb-load',
  'mb-scan',
  'mb-update',
  'mem-format',
  'mem-load',
  'mem-scan',
  'mem-update'
];
const INTEGRATED_RULES_FILE = 'integrated-rules-v6.12.md';
const INTEGRATED_RULES_CANDIDATE_PATHS = [
  path.join(__dirname, '..', '..', 'memory-bank', INTEGRATED_RULES_FILE),
  path.join(__dirname, '..', '..', 'templates', INTEGRATED_RULES_FILE)
];

// Directory and file configurations
const DIRS = [
  'memory-bank',
  'memory-bank/tasks',
  'memory-bank/sessions',
  'memory-bank/protocols',
  'memory-bank/templates',
  'memory-bank/database',
  'memory-bank/database/lib',
  'memory-bank/implementation-details',
  'memory-bank/archive'
];

const CORE_FILES = [
  'activeContext.md',
  'changelog.md',
  'edit_history.md',
  'errorLog.md',
  'progress.md',
  'projectbrief.md',
  'productContext.md',
  'session_cache.md',
  'systemPatterns.md',
  'tasks.md',
  'techContext.md',
  'README.md'
];

const TEMPLATE_FILES = [
  'activeContext.md',
  'changelog.md',
  'commit_message_template.md',
  'component_index.md',
  'edit_history.md',
  'errorLog.md',
  'progress.md',
  'projectbrief.md',
  'session_cache.md',
  'tasks.md',
  'task-template.md'
];

const DATABASE_FILES = [
  'package.json',
  'pnpm-workspace.yaml',
  'README.md',
  'schema.sql'
];

const PARSER_SCRIPTS = [
  'parse-edits.js',
  'parse-tasks.js',
  'parse-sessions.js',
  'parse-session-cache.js',
  'run-all.sh',
  'query.js',
  'query-tasks.js',
  'test-workflow.js'
];

const WORKFLOW_LIB_FILES = [
  'lib/sqlite.js',
  'lib/inserts.js',
  'lib/regenerate.js',
  'lib/workflow.js'
];

const VIEWER_FILES = [
  'server.js',
  'schema.sql',
  'init-schema.js',
  'test-schema.js',
  'generate-test-data.js'
];

const VIEWER_PUBLIC_FILES = [
  'public/index.html',
  'public/js/app.js',
  'public/js/router.js',
  'public/js/api.js',
  'public/js/ui.js',
  'public/js/setup.js',
  'public/css/style.css'
];

// Utility: Get current timestamp in user's timezone
function getCurrentTimestamp() {
  const now = new Date();
  const formatted = now.toLocaleString('en-US', { 
    year: 'numeric', 
    month: '2-digit', 
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  
  let timeZoneName = 'UTC';
  try {
    const formatter = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' });
    const parts = formatter.formatToParts ? formatter.formatToParts(now) : [];
    const tzPart = parts.find(part => part.type === 'timeZoneName');
    if (tzPart) {
      timeZoneName = tzPart.value;
    }
  } catch (e) {
    timeZoneName = 'UTC';
  }
  
  return formatted.replace(/(\d+)\/(\d+)\/(\d+),\s(\d+):(\d+):(\d+)/, '$3-$2-$1 $4:$5:$6') + ' ' + timeZoneName;
}

// Utility: Scan existing memory bank content
function scanExistingContent(targetDir) {
  const mbDir = path.join(targetDir, 'memory-bank');
  
  const scan = {
    exists: fs.existsSync(mbDir),
    dirsExist: [],
    coreFilesExist: [],
    protocolFilesExist: [],
    templateFilesExist: [],
    skillsExist: [],
    agentsMdExists: fs.existsSync(path.join(targetDir, 'AGENTS.md')),
    databaseFilesExist: [],
    databaseScriptsExist: [],
    viewerFilesExist: [],
    viewerPublicFilesExist: []
  };

  if (!scan.exists) {
    return scan;
  }

  // Check directories
  for (const dir of DIRS) {
    const dirPath = path.join(targetDir, dir);
    if (fs.existsSync(dirPath)) {
      scan.dirsExist.push(dir);
    }
  }

  // Check core files
  for (const file of CORE_FILES) {
    const filePath = path.join(mbDir, file);
    if (fs.existsSync(filePath)) {
      scan.coreFilesExist.push(file);
    }
  }

  // Check integrated rules file in memory-bank root
  const integratedRulesPath = path.join(mbDir, INTEGRATED_RULES_FILE);
  if (fs.existsSync(integratedRulesPath)) {
    scan.coreFilesExist.push(INTEGRATED_RULES_FILE);
  }

  // Check template files
  for (const file of TEMPLATE_FILES) {
    const filePath = path.join(mbDir, 'templates', file);
    if (fs.existsSync(filePath)) {
      scan.templateFilesExist.push(file);
    }
  }

  // Check protocol files
  for (const file of PROTOCOL_FILES) {
    const filePath = path.join(mbDir, 'protocols', file);
    if (fs.existsSync(filePath)) {
      scan.protocolFilesExist.push(file);
    }
  }

  // Check skill directories in .agents/skills/
  for (const skill of SKILL_DIRS) {
    const skillPath = path.join(targetDir, '.agents', 'skills', skill, 'SKILL.md');
    if (fs.existsSync(skillPath)) {
      scan.skillsExist.push(skill);
    }
  }

  // Check database files
  for (const file of DATABASE_FILES) {
    const filePath = path.join(mbDir, 'database', file);
    if (fs.existsSync(filePath)) {
      scan.databaseFilesExist.push(file);
    }
  }

  // Check database scripts
  for (const file of PARSER_SCRIPTS) {
    const filePath = path.join(mbDir, 'database', file);
    if (fs.existsSync(filePath)) {
      scan.databaseScriptsExist.push(file);
    }
  }

  // Check viewer files
  for (const file of VIEWER_FILES) {
    const filePath = path.join(mbDir, 'database', file);
    if (fs.existsSync(filePath)) {
      scan.viewerFilesExist.push(file);
    }
  }

  // Check workflow lib files
  for (const file of WORKFLOW_LIB_FILES) {
    const filePath = path.join(mbDir, 'database', file);
    if (fs.existsSync(filePath)) {
      scan.databaseScriptsExist.push(file);
    }
  }

  // Check viewer public files
  for (const file of VIEWER_PUBLIC_FILES) {
    const filePath = path.join(mbDir, 'database', file);
    if (fs.existsSync(filePath)) {
      scan.viewerPublicFilesExist.push(file);
    }
  }

  return scan;
}

// Utility: Display scan results and prompt user
async function promptForSelectiveInit(scan) {
  const components = [
    { name: 'core', label: 'Core files (tasks.md, session_cache.md, AGENTS.md, etc.)', exists: scan.coreFilesExist.length + (scan.agentsMdExists ? 1 : 0) },
    { name: 'templates', label: 'Template files', exists: scan.templateFilesExist.length },
    { name: 'skills', label: 'Agent skills (.agents/skills/mb-* and mem-*)', exists: scan.skillsExist.length },
    { name: 'database', label: 'Database setup and parser scripts', exists: scan.databaseFilesExist.length + scan.databaseScriptsExist.length },
    { name: 'viewer', label: 'Database viewer (server + UI)', exists: scan.viewerFilesExist.length + scan.viewerPublicFilesExist.length }
  ];

  console.log('\nExisting Memory Bank detected!\n');
  console.log('Components:');
  
  for (const comp of components) {
    if (comp.exists > 0) {
      console.log(`  ✓ ${comp.label} (${comp.exists} files exist)`);
    } else {
      console.log(`  ⬜ ${comp.label} (missing)`);
    }
  }

  console.log('\nOptions for selective initialization:');
  console.log('  --interactive    Interactive setup menu');
  console.log('  --full           Initialize all components (overwrites existing)');
  console.log('  --core           Initialize only core files');
  console.log('  --templates      Initialize only template files');
  console.log('  --skills         Initialize only agent skills (.agents/skills/)');
  console.log('  --database       Initialize only database files');
  console.log('  --setup-viewer   Initialize only viewer files');
  console.log('  --skip-existing  Initialize only missing files (default)');
  console.log('  --force          Override all existing files\n');
}

// Determine which components to initialize based on options and existing content
function determineComponentsToInit(scan, options) {
  const components = {
    core: false,
    events: false,
    templates: false,
    skills: false,
    database: false,
    viewer: false,
    directories: true
  };

  if (options.full) {
    return { ...components, core: true, templates: true, skills: true, database: true, viewer: true };
  }

  if (options.core || options.events || options.templates || options.skills || options.database || options.setupViewer) {
    if (options.core) components.core = true;
    if (options.events) components.events = true;
    if (options.templates) components.templates = true;
    if (options.skills) components.skills = true;
    if (options.database) components.database = true;
    if (options.setupViewer) components.viewer = true;
    if (components.events && !components.core && !components.templates && !components.database && !components.viewer) {
      components.directories = false;
    }
    return components;
  }

  if (!scan.exists || options.skipExisting) {
    return { ...components, core: true, templates: true, skills: true, database: true, viewer: true };
  }

  const expectedCoreArtifactCount = CORE_FILES.length + 1 + PROTOCOL_FILES.length;
  components.core = (scan.coreFilesExist.length + scan.protocolFilesExist.length) < expectedCoreArtifactCount || !scan.agentsMdExists;
  components.templates = scan.templateFilesExist.length < TEMPLATE_FILES.length;
  components.skills = scan.skillsExist.length < SKILL_DIRS.length;
  components.database = (scan.databaseFilesExist.length + scan.databaseScriptsExist.length) < (DATABASE_FILES.length + PARSER_SCRIPTS.length + WORKFLOW_LIB_FILES.length);
  components.viewer = (scan.viewerFilesExist.length + scan.viewerPublicFilesExist.length) < (VIEWER_FILES.length + VIEWER_PUBLIC_FILES.length);

  return components;
}

// Interactive setup menu
async function promptForInteractiveSetup(scan, options) {
  const readline = await import('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const question = (prompt) => new Promise((resolve) => {
    rl.question(prompt, resolve);
  });

  console.log('\n╔════════════════════════════════════════╗');
  console.log('║  Memory Bank Interactive Setup         ║');
  console.log('╚════════════════════════════════════════╝\n');

  console.log('What would you like to do?\n');
  console.log('1. Initialize memory bank structure (directories + core files)');
  console.log('2. Set up database (parser scripts + viewer)');
  console.log('3. Set up just the viewer (if database exists)');
  console.log('4. Parse memory bank files into database');
  console.log('5. Start viewer server');
  console.log('6. Full setup (everything)');
  console.log('7. Cancel\n');

  const choice = await question('Enter your choice (1-7): ');
  rl.close();

  const components = {
    core: false,
    templates: false,
    skills: false,
    database: false,
    setupViewer: false,
    directories: false,
    parse: false,
    startViewer: false
  };

  switch (choice.trim()) {
    case '1':
      components.directories = true;
      components.core = true;
      components.templates = true;
      components.skills = true;
      break;
    case '2':
      components.directories = true;
      components.database = true;
      components.setupViewer = true;
      break;
    case '3':
      components.setupViewer = true;
      break;
    case '4':
      components.parse = true;
      break;
    case '5':
      components.startViewer = true;
      break;
    case '6':
      components.directories = true;
      components.core = true;
      components.templates = true;
      components.skills = true;
      components.database = true;
      components.setupViewer = true;
      break;
    case '7':
      console.log('Setup cancelled.');
      return null;
    default:
      console.log('Invalid choice. Please try again.');
      return await promptForInteractiveSetup(scan, options);
  }

  return components;
}

export async function initCommand(options) {
  const cwd = process.cwd();
  let targetDir = cwd;

  // Prevent nested memory-bank directories when running `mb init` from inside
  // an existing memory-bank/ or memory-bank/database/ directory.
  const cwdBase = path.basename(cwd);
  const cwdParent = path.dirname(cwd);
  const cwdParentBase = path.basename(cwdParent);

  if (cwdBase === 'database' && cwdParentBase === 'memory-bank') {
    targetDir = path.dirname(cwdParent);
  } else if (cwdBase === 'memory-bank') {
    targetDir = path.dirname(cwd);
  }

  const mbDir = path.join(targetDir, 'memory-bank');
  
  console.log(`Memory Bank Initialization ${options.dryRun ? '(DRY RUN)' : ''}`);
  if (targetDir !== cwd) {
    console.log(`Target directory: ${targetDir} (auto-detected from cwd: ${cwd})\n`);
  } else {
    console.log(`Target directory: ${targetDir}\n`);
  }

  const scan = scanExistingContent(targetDir);

  // Handle interactive mode
  if (options.interactive) {
    const interactiveComponents = await promptForInteractiveSetup(scan, options);
    if (!interactiveComponents) {
      return;
    }
    // Merge interactive components with options
    Object.assign(options, interactiveComponents);
  }

  if (scan.exists && !options.force && !options.core && !options.events && !options.templates && !options.skills && !options.database && !options.setupViewer && !options.skipExisting && !options.full && !options.interactive) {
    await promptForSelectiveInit(scan);
    return;
  }

  const components = determineComponentsToInit(scan, options);

  try {
    // Handle parse-only operation
    if (options.parse) {
      console.log('Parsing memory bank files into database...\n');
      
      const mbDir = path.join(targetDir, 'memory-bank');
      const dbDir = path.join(mbDir, 'database');
      const editHistoryPath = path.join(mbDir, 'edit_history.md');
      const tasksPath = path.join(mbDir, 'tasks.md');
      const sessionsDir = path.join(mbDir, 'sessions');
      const sessionCachePath = path.join(mbDir, 'session_cache.md');
      
      // Validate required files exist
      const missingFiles = [];
      if (!fs.existsSync(editHistoryPath)) missingFiles.push('edit_history.md');
      if (!fs.existsSync(tasksPath)) missingFiles.push('tasks.md');
      if (!fs.existsSync(sessionCachePath)) missingFiles.push('session_cache.md');
      if (!fs.existsSync(sessionsDir)) missingFiles.push('sessions/ directory');
      
      if (missingFiles.length > 0) {
        console.error(`❌ Error: Missing required files:`);
        missingFiles.forEach(f => console.error(`   - ${f}`));
        console.error(`\nExpected location: ${mbDir}\n`);
        process.exit(1);
      }
      
      // Validate database directory and parser scripts exist
      if (!fs.existsSync(dbDir)) {
        console.error(`❌ Error: Database directory not found at ${dbDir}`);
        console.error('Please run: mb init --database\n');
        process.exit(1);
      }
      
      const parserScripts = ['parse-edits.js', 'parse-tasks.js', 'parse-sessions.js', 'parse-session-cache.js'];
      const missingScripts = parserScripts.filter(script => !fs.existsSync(path.join(dbDir, script)));
      
      if (missingScripts.length > 0) {
        console.error(`❌ Error: Missing parser scripts:`);
        missingScripts.forEach(s => console.error(`   - ${s}`));
        console.error(`\nPlease run: mb init --database\n`);
        process.exit(1);
      }
      
      console.log(`✓ Found edit_history.md`);
      console.log(`✓ Found tasks.md`);
      console.log(`✓ Found session_cache.md`);
      console.log(`✓ Found sessions/ directory`);
      console.log(`✓ Found parser scripts\n`);
      
      // Check if dependencies are installed
      const nodeModulesPath = path.join(dbDir, 'node_modules');
      if (!fs.existsSync(nodeModulesPath)) {
        console.log('Installing dependencies...');
        const { spawnSync } = await import('child_process');
        const installResult = spawnSync('pnpm', ['install'], {
          cwd: dbDir,
          stdio: 'inherit',
          shell: true
        });
        
        if (installResult.status !== 0) {
          console.error('❌ Failed to install dependencies\n');
          process.exit(1);
        }
        console.log('✓ Dependencies installed\n');
      }
      
      // Execute parsers
      console.log('Running parsers...\n');
      const { spawnSync } = await import('child_process');
      
      const parsers = [
        { script: 'parse-edits.js', name: 'Edit History' },
        { script: 'parse-tasks.js', name: 'Tasks' },
        { script: 'parse-sessions.js', name: 'Sessions' },
        { script: 'parse-session-cache.js', name: 'Session Cache' }
      ];
      
      let allSuccess = true;
      for (const parser of parsers) {
        console.log(`\n${'='.repeat(60)}`);
        console.log(`Parsing ${parser.name}...`);
        console.log('='.repeat(60) + '\n');
        
        const result = spawnSync('node', [parser.script], {
          cwd: dbDir,
          stdio: 'inherit',
          shell: true
        });
        
        if (result.status !== 0) {
          console.error(`\n❌ Failed to parse ${parser.name}`);
          allSuccess = false;
        }
      }
      
      if (allSuccess) {
        console.log('\n' + '='.repeat(60));
        console.log('✓ All parsers completed successfully!');
        console.log('='.repeat(60));
        console.log(`\nDatabase location: ${path.join(dbDir, 'memory_bank.db')}`);
        console.log('\nTo start the viewer:');
        console.log(`  cd ${dbDir}`);
        console.log('  node server.js\n');
      } else {
        console.error('\n❌ Some parsers failed. Check the output above for details.\n');
        process.exit(1);
      }
      
      return;
    }

    // Handle startViewer-only operation
    if (options.startViewer) {
      console.log('Starting viewer server...\n');
      
      const dbDir = path.join(targetDir, 'memory-bank', 'database');
      const serverPath = path.join(dbDir, 'server.js');
      const dbPath = path.join(dbDir, 'memory_bank.db');
      
      if (!fs.existsSync(serverPath)) {
        console.error(`❌ Error: server.js not found at ${serverPath}`);
        process.exit(1);
      }
      if (!fs.existsSync(dbPath)) {
        console.error(`❌ Error: memory_bank.db not found at ${dbPath}`);
        console.error('Please run the parsers first:');
        console.error(`  cd ${dbDir}`);
        console.error('  ./run-all.sh\n');
        process.exit(1);
      }
      
      console.log(`✓ Found server.js`);
      console.log(`✓ Found memory_bank.db`);
      console.log('\nTo start the viewer, run:');
      console.log(`  cd ${dbDir}`);
      console.log('  node server.js\n');
      return;
    }

    console.log('The following will be initialized:\n');

    let summary = [];
    let targetPaths = new Set([targetDir]);
    
    if (components.core) summary.push('Core memory bank files (including AGENTS.md)');
    if (components.events) summary.push('Event-sourced Memory Bank (events/, .cache/ gitignore, knowledge docs, AGENTS.md)');
    if (components.templates) summary.push('Template files');
    if (components.skills) summary.push('Agent skills (.agents/skills/)');
    if (components.database) {
      summary.push('Database setup with SQLite parser scripts');
      targetPaths.add(path.join(targetDir, 'memory-bank', 'database'));
    }
    if (components.viewer) summary.push('Database viewer (server + UI)');
    
    if (summary.length > 0) {
      console.log('Components to initialize: ' + summary.join(', '));
      console.log(`Target ${targetPaths.size > 1 ? 'directories' : 'directory'}: ${Array.from(targetPaths).join(', ')}\n`);
    }

    if (!options.force && !process.argv.includes('--skip-confirmation')) {
      const readline = await import('readline');
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
      });

      const confirmed = await new Promise((resolve) => {
        rl.question('Proceed with initialization? (yes/no): ', (answer) => {
          rl.close();
          resolve(answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y');
        });
      });

      if (!confirmed) {
        console.log('Initialization cancelled.');
        return;
      }
    }

    console.log('Starting initialization...\n');

    // 1. Create directories
    if (components.directories) {
      console.log('Directories:');
      for (const dir of DIRS) {
        const dirPath = path.join(targetDir, dir);
        const exists = fs.existsSync(dirPath);
        const status = exists ? '✓' : '+';
        console.log(`  [${status}] ${dir}/`);
        if (!options.dryRun && !exists) {
          await mkdir(dirPath, { recursive: true });
        }
      }
      console.log('');
    }

    // 2. Create core files
    if (components.core) {
      console.log('Core files in memory-bank/:');
      for (const file of CORE_FILES) {
        const filePath = path.join(mbDir, file);
        const exists = fs.existsSync(filePath);
        const status = exists ? '✓' : '+';
        console.log(`  [${status}] ${file}`);
        if (!options.dryRun && (!exists || options.force || options.full)) {
          if (file === 'README.md') {
            await writeReadmeFile(filePath);
          } else if (file === 'tasks.md') {
            await writeTasksFile(filePath);
          } else if (file === 'projectbrief.md') {
            await writeProjectBriefFile(filePath);
          } else if (file === 'session_cache.md') {
            await writeSessionCacheFile(filePath);
          } else {
            await writeEmptyFile(filePath);
          }
        }
      }

      const agentsMdPath = path.join(targetDir, 'AGENTS.md');
      const agentsMdExists = fs.existsSync(agentsMdPath);
      console.log(`  [${agentsMdExists ? '✓' : '+'}] ../AGENTS.md`);
      if (!options.dryRun && (!agentsMdExists || options.force || options.full)) {
        await writeAgentsMdFile(agentsMdPath);
      }

      const integratedRulesTargetPath = path.join(mbDir, INTEGRATED_RULES_FILE);
      const integratedRulesExists = fs.existsSync(integratedRulesTargetPath);
      const integratedRulesStatus = integratedRulesExists ? '✓' : '+';
      console.log(`  [${integratedRulesStatus}] ${INTEGRATED_RULES_FILE}`);
      if (!options.dryRun && (!integratedRulesExists || options.force || options.full)) {
        const integratedRulesSource = INTEGRATED_RULES_CANDIDATE_PATHS.find((candidate) => fs.existsSync(candidate));
        if (integratedRulesSource) {
          const content = fs.readFileSync(integratedRulesSource, 'utf8');
          await writeFile(integratedRulesTargetPath, content, { flag: 'w' });
        } else {
          console.warn(`  ⚠️  Warning: Source file not found: ${INTEGRATED_RULES_FILE}`);
        }
      }

      console.log('\nProtocol files in memory-bank/protocols/:');
      for (const file of PROTOCOL_FILES) {
        const filePath = path.join(mbDir, 'protocols', file);
        const exists = fs.existsSync(filePath);
        const status = exists ? '✓' : '+';
        console.log(`  [${status}] ${file}`);
        if (!options.dryRun && (!exists || options.force || options.full)) {
          const sourceFile = PROTOCOL_CANDIDATE_ROOTS
            .map((root) => path.join(root, file))
            .find((candidate) => fs.existsSync(candidate));
          if (sourceFile) {
            const content = fs.readFileSync(sourceFile, 'utf8');
            await writeFile(filePath, content, { flag: 'w' });
          } else {
            console.warn(`  ⚠️  Warning: Source file not found: ${file}`);
          }
        }
      }
      console.log('');
    }

    // 3. Create template files
    if (components.templates) {
      console.log('Template files in memory-bank/templates/:');
      for (const file of TEMPLATE_FILES) {
        const filePath = path.join(mbDir, 'templates', file);
        const exists = fs.existsSync(filePath);
        const status = exists ? '✓' : '+';
        console.log(`  [${status}] ${file}`);
        if (!options.dryRun && (!exists || options.force || options.full)) {
          const sourceFile = path.join(MB_TEMPLATE_ROOT, 'templates', file);
          if (fs.existsSync(sourceFile)) {
            const content = fs.readFileSync(sourceFile, 'utf8');
            await writeFile(filePath, content, { flag: 'w' });
          } else {
            console.warn(`  ⚠️  Warning: Source file not found: ${file}`);
          }
        }
      }
      console.log('');
    }

    // 3b. Install agent skills (mb-* and mem-*)
    if (components.skills) {
      const skillsTargetRoot = path.join(targetDir, '.agents', 'skills');
      console.log('Agent skills in .agents/skills/:');
      for (const skill of SKILL_DIRS) {
        const sourceDir = SKILLS_CANDIDATE_ROOTS
          .map((root) => path.join(root, skill))
          .find((candidate) => fs.existsSync(candidate));
        const targetSkillDir = path.join(skillsTargetRoot, skill);
        const exists = fs.existsSync(path.join(targetSkillDir, 'SKILL.md'));
        const status = exists ? '✓' : '+';
        console.log(`  [${status}] ${skill}/`);
        if (!options.dryRun && (!exists || options.force || options.full)) {
          if (sourceDir) {
            await copyDirectoryRecursive(sourceDir, targetSkillDir);
          } else {
            console.warn(`  ⚠️  Warning: Skill source directory not found: ${skill}`);
          }
        }
      }
      console.log('');
    }

    // 4. Create database files
    if (components.database) {
      console.log('Database files in memory-bank/database/:');
      for (const file of DATABASE_FILES) {
        const filePath = path.join(mbDir, 'database', file);
        const exists = fs.existsSync(filePath);
        const status = exists ? '✓' : '+';
        console.log(`  [${status}] ${file}`);
        if (!options.dryRun && (!exists || options.force || options.full)) {
          const sourceFile = path.join(DB_TEMPLATE_ROOT, file);
          if (fs.existsSync(sourceFile)) {
            const content = fs.readFileSync(sourceFile, 'utf8');
            await writeFile(filePath, content, { flag: 'w' });
          } else {
            console.warn(`  ⚠️  Warning: Source file not found: ${file}`);
          }
        }
      }

      console.log('\nDatabase parser scripts in memory-bank/database/:');
      for (const file of PARSER_SCRIPTS) {
        const filePath = path.join(mbDir, 'database', file);
        const exists = fs.existsSync(filePath);
        const status = exists ? '✓' : '+';
        console.log(`  [${status}] ${file}`);
        if (!options.dryRun && (!exists || options.force || options.full)) {
          const sourceFile = path.join(DB_TEMPLATE_ROOT, file);
          if (fs.existsSync(sourceFile)) {
            const content = fs.readFileSync(sourceFile, 'utf8');
            await writeFile(filePath, content, { flag: 'w' });
          } else {
            console.warn(`  ⚠️  Warning: Source file not found: ${file}`);
          }
        }
      }

      console.log('\nWorkflow library files in memory-bank/database/lib/:')
      for (const file of WORKFLOW_LIB_FILES) {
        const filePath = path.join(mbDir, 'database', file);
        const dirPath = path.dirname(filePath);
        const exists = fs.existsSync(filePath);
        const status = exists ? '✓' : '+';
        console.log(`  [${status}] ${file}`);
        if (!options.dryRun && (!exists || options.force || options.full)) {
          const sourceFile = path.join(DB_TEMPLATE_ROOT, file);
          if (fs.existsSync(sourceFile)) {
            if (!fs.existsSync(dirPath)) {
              await mkdir(dirPath, { recursive: true });
            }
            const content = fs.readFileSync(sourceFile, 'utf8');
            await writeFile(filePath, content, { flag: 'w' });
          } else {
            console.warn(`  ⚠️  Warning: Source file not found: ${file}`);
          }
        }
      }
      console.log('');
    }

    // 5. Create viewer files
    if (components.viewer) {
      console.log('Viewer files in memory-bank/database/:');
      for (const file of VIEWER_FILES) {
        const filePath = path.join(mbDir, 'database', file);
        const exists = fs.existsSync(filePath);
        const status = exists ? '✓' : '+';
        console.log(`  [${status}] ${file}`);
        if (!options.dryRun && (!exists || options.force || options.full)) {
          const sourceFile = path.join(DB_TEMPLATE_ROOT, file);
          if (fs.existsSync(sourceFile)) {
            const content = fs.readFileSync(sourceFile, 'utf8');
            await writeFile(filePath, content, { flag: 'w' });
          } else {
            console.warn(`  ⚠️  Warning: Source file not found: ${file}`);
          }
        }
      }

      console.log('\nViewer UI files in memory-bank/database/:');
      for (const file of VIEWER_PUBLIC_FILES) {
        const filePath = path.join(mbDir, 'database', file);
        const dirPath = path.dirname(filePath);
        const exists = fs.existsSync(filePath);
        const status = exists ? '✓' : '+';
        console.log(`  [${status}] ${file}`);
        if (!options.dryRun && (!exists || options.force || options.full)) {
          const sourceFile = path.join(DB_TEMPLATE_ROOT, file);
          if (fs.existsSync(sourceFile)) {
            if (!fs.existsSync(dirPath)) {
              await mkdir(dirPath, { recursive: true });
            }
            const content = fs.readFileSync(sourceFile, 'utf8');
            await writeFile(filePath, content, { flag: 'w' });
          } else {
            console.warn(`  ⚠️  Warning: Source file not found: ${file}`);
          }
        }
      }
      console.log('');
    }

    if (components.events) {
      const eventDirs = [
        'memory-bank',
        'memory-bank/events',
        'memory-bank/tasks',
        'memory-bank/sessions',
        'memory-bank/implementation-details'
      ];
      console.log('Event-sourced Memory Bank directories:');
      for (const dir of eventDirs) {
        const dirPath = path.join(targetDir, dir);
        const exists = fs.existsSync(dirPath);
        console.log(`  [${exists ? '✓' : '+'}] ${dir}/`);
        if (!options.dryRun && !exists) {
          await mkdir(dirPath, { recursive: true });
        }
      }

      const knowledgeFiles = ['projectbrief.md', 'techContext.md', 'systemPatterns.md'];
      console.log('\nKnowledge-layer docs in memory-bank/:');
      for (const file of knowledgeFiles) {
        const filePath = path.join(mbDir, file);
        const exists = fs.existsSync(filePath);
        console.log(`  [${exists ? '✓' : '+'}] ${file}`);
        if (!options.dryRun && (!exists || options.force)) {
          if (file === 'projectbrief.md') {
            await writeProjectBriefFile(filePath);
          } else {
            const title = file === 'techContext.md' ? 'Technical Context' : 'System Patterns';
            await writeFile(filePath, `# ${title}\n\n*Initialized: ${getCurrentTimestamp()}*\n`, { flag: 'w' });
          }
        }
      }

      const agentsMdPath = path.join(targetDir, 'AGENTS.md');
      const agentsExists = fs.existsSync(agentsMdPath);
      console.log(`\nProject instructions:\n  [${agentsExists ? '✓' : '+'}] AGENTS.md`);
      if (!options.dryRun && (!agentsExists || options.force)) {
        await writeAgentsMdFile(agentsMdPath);
      }

      const gitignorePath = path.join(targetDir, '.gitignore');
      const cacheEntry = 'memory-bank/.cache/';
      const existingGitignore = fs.existsSync(gitignorePath) ? fs.readFileSync(gitignorePath, 'utf8') : '';
      const hasCacheIgnore = existingGitignore.split(/\r?\n/).some((line) => line.trim() === cacheEntry);
      console.log(`\nGitignore:\n  [${hasCacheIgnore ? '✓' : '+'}] ${cacheEntry} in .gitignore`);
      if (!options.dryRun && !hasCacheIgnore) {
        const prefix = existingGitignore.length > 0 && !existingGitignore.endsWith('\n') ? '\n' : '';
        await writeFile(gitignorePath, `${existingGitignore}${prefix}${cacheEntry}\n`, { flag: 'w' });
      }
      console.log('');
    }

    if (options.dryRun) {
      console.log('DRY RUN: No files were actually created');
    } else {
      console.log('Memory Bank initialization completed successfully!');
      if (scan.exists && !options.full && !options.force) {
        console.log('\nLegend: [+] created | [✓] skipped (already exists)');
      }

      if (components.database || components.viewer) {
        console.log('\n' + '='.repeat(60));
        console.log('DATABASE & VIEWER SETUP');
        console.log('='.repeat(60));
        console.log('\nNext steps:');
        console.log(`  cd ${path.join(mbDir, 'database')}`);
        console.log('\n1. Install dependencies:');
        console.log('   pnpm install');
        console.log('\n2. Parse your memory bank files:');
        console.log('   ./run-all.sh             # Parse all memory bank files');
        console.log('   # Or run parser scripts individually');
        console.log('   # node parse-edits.js');
        console.log('   # node parse-tasks.js');
        console.log('   # node parse-sessions.js');
        console.log('   # node parse-session-cache.js');
        console.log('\n3. Start the viewer server:');
        console.log('   node server.js');
        console.log('   Open: http://localhost:3000');
      }
    }
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

async function writeDatabaseReadmeFile(filePath) {
  const timestamp = getCurrentTimestamp();
  const content = `# Memory Bank Database

*Initialized: ${timestamp}*

## Overview

This directory contains the SQLite database for your Memory Bank using sql.js (WASM SQLite).

## Quick Start

### 1. Install Dependencies
\`\`\`bash
pnpm install
\`\`\`

### 2. Parse Memory Bank Files

Parse edit history:
\`\`\`bash
node parse-edits.js
\`\`\`

Parse tasks:
\`\`\`bash
node parse-tasks.js
\`\`\`

Or parse all memory bank files at once:
\`\`\`bash
./run-all.sh
\`\`\`

**Supported Formats:**

Edit history entries support both formats:
- With timezone: \`#### 19:43:25 IST - T3: Description\`
- Without timezone: \`#### 03:37 - T13: Description\` (defaults to UTC)

File modifications:
- \`- Created \\\`file\\\` - description\`
- \`- Modified \\\`file\\\` - description\`
- \`- Updated \\\`file\\\` - description\`

Tasks table format (flexible column count):
- Basic: \`| T1 | Title | 🔄 | HIGH | 2025-11-03 | Dependencies |\`
- With status details: \`| T1 | Title | 🔄 (70%) | HIGH | 2025-11-03 | - | Extra info |\`
- Status icons: 🔄 (in progress), ✅ (completed), ⏸️ (paused)

### 3. Query the Database

View statistics:
\`\`\`bash
node query.js stats
\`\`\`

View all entries:
\`\`\`bash
node query.js all 50
\`\`\`

Query by task:
\`\`\`bash
node query.js task T3
\`\`\`

Search files:
\`\`\`bash
node query.js files schema.prisma
\`\`\`

### 4. View Tasks

\`\`\`bash
node query-tasks.js
\`\`\`

## Files

- **parse-edits.js** - Parser for edit_history.md
- **parse-tasks.js** - Parser for tasks.md
- **query.js** - Interactive query tool for edit history
- **query-tasks.js** - Task query tool
- **memory_bank.db** - SQLite database (generated after parsing)

## Database Structure

The database contains two main tables:

**edit_entries** - Records from edit_history.md
- date, time, timezone, timestamp
- task_id (optional)
- task_description

**edit_modifications** - File changes within each entry
- action (Created, Modified, Updated)
- file_path
- description

**task_items** - Records from tasks.md
- id (task ID like T1, T2)
- title, status, priority
- started date
- details

**task_dependencies** - Relationships between tasks
- task_id -> depends_on

## Using with SQLite Tools

The memory_bank.db file is a standard SQLite database and can be opened with:
- DB Browser for SQLite (https://sqlitebrowser.org/)
- sqlite3 command-line tool: \`sqlite3 memory_bank.db\`
- VS Code SQLite extensions
- Any SQLite viewer

## Next Steps

1. Install dependencies: \`pnpm install\`
2. Parse your markdown files: \`./run-all.sh\`
3. Query the database: \`node query.js stats\`
4. Open memory_bank.db in your favorite SQLite viewer
`;
  await writeFile(filePath, content, { flag: 'w' });
}

async function writeReadmeFile(filePath) {
  const timestamp = getCurrentTimestamp();
  const content = `# Memory Bank Project

*Initialized: ${timestamp}*

## Overview

This directory contains your Memory Bank - a system for maintaining project knowledge, tracking tasks, and preserving context across work sessions.

## Getting Started

### 1. Update Core Files

**projectbrief.md** - Project overview
- Project name and description
- Core objectives
- Key constraints or requirements
- Success metrics

**tasks.md** - Task registry
- Create entries for planned tasks
- Use format: Task ID, title, status, priority
- Update as work progresses

**AGENTS.md** (project root) - Agent instructions and development guidelines
- Project coding standards
- Architecture patterns
- Technology stack details
- Important conventions

### 2. Database Setup (if using database features)

After initializing the memory bank, set up the database:

\`\`\`bash
cd memory-bank/database
pnpm install
./run-all.sh
node query.js stats
\`\`\`

### 3. File Structure Reference

\`\`\`
memory-bank/
├── README.md              # This file
├── activeContext.md       # Current task context
├── changelog.md           # Project changes
├── edit_history.md        # File modification log
├── errorLog.md            # Error tracking
├── progress.md            # Implementation status
├── projectbrief.md        # Project overview
├── session_cache.md       # Session tracking
├── tasks.md               # Task registry
├── techContext.md         # Technical details
├── integrated-rules-v6.12.md # Canonical Memory Bank rules
├── tasks/                 # Individual task files
├── sessions/              # Session records
├── templates/             # File templates
├── database/              # Database and parser scripts
├── implementation-details/ # Technical notes
└── archive/               # Completed/archived items
\`\`\`

### 4. Working with the Memory Bank

When using with an AI assistant:

1. Reference memory bank files in prompts
2. Request specific sections when needed
3. Update files after completing work
4. Maintain activeContext.md and session_cache.md

### 5. Next Steps

1. Fill in **projectbrief.md** with your project details
2. Add your first tasks to **tasks.md**
3. Define project-specific guidelines in root **AGENTS.md**
4. If using database: \`cd memory-bank/database && pnpm install && ./run-all.sh\`
5. Start working and update context files as you progress
`;
  await writeFile(filePath, content, { flag: 'w' });
}

async function writeTasksFile(filePath) {
  const timestamp = getCurrentTimestamp();
  const content = `# Task Registry
*Last Updated: ${timestamp}*

## Active Tasks
| ID | Title | Status | Priority | Started | Dependencies |
|----|-------|--------|----------|---------|--------------|

## Completed Tasks
| ID | Title | Completed |
|----|-------|-----------|

## Task Template
When creating new tasks, use this format:

### TXX: Task Title
**Description**: Brief description of what this task accomplishes
**Status**: 🔄 In Progress
**Priority**: HIGH/MEDIUM/LOW
**Started**: YYYY-MM-DD
**Dependencies**: Other task IDs if applicable

## Completion Criteria
- [ ] Criterion 1
- [ ] Criterion 2
- [ ] Criterion 3

## Progress
1. ⬜ Step 1
2. ⬜ Step 2
3. ⬜ Step 3

## Notes
Context and important decisions for this task
`;
  await writeFile(filePath, content, { flag: 'w' });
}

async function writeProjectBriefFile(filePath) {
  const timestamp = getCurrentTimestamp();
  const content = `# Project Brief
*Last Updated: ${timestamp}*

## Project Overview
**Project Name**: [Fill in project name]
**Description**: [Brief description of what this project does]

## Objectives
1. [Primary objective]
2. [Secondary objective]
3. [Additional objectives]

## Key Features
- [Feature 1]
- [Feature 2]
- [Feature 3]

## Tech Stack
- **Language**: [Primary language]
- **Framework**: [Framework if applicable]
- **Database**: [Database choice]
- **Other tools**: [Other relevant tools]

## Constraints & Requirements
- [Constraint/Requirement 1]
- [Constraint/Requirement 2]
- [Constraint/Requirement 3]

## Success Metrics
- [Metric 1]
- [Metric 2]
- [Metric 3]

## Repository
**URL**: [Link to repository if applicable]

## Team/Contributors
- [Name]: [Role]
`;
  await writeFile(filePath, content, { flag: 'w' });
}

async function writeSessionCacheFile(filePath) {
  const timestamp = getCurrentTimestamp();
  const content = `# Session Cache
*Created: ${timestamp}*
*Last Updated: ${timestamp}*

## Current Session
**Started**: ${timestamp}
**Focus Task**: [Task ID]

## Active Tasks
| ID | Title | Status | Progress |
|----|-------|--------|----------|

## Session History
(Sessions will be recorded here as work progresses)

## Next Session Context
[Notes for next session]
`;
  await writeFile(filePath, content, { flag: 'w' });
}

async function writeAgentsMdFile(filePath) {
  const content = `# AGENTS.md

## Project guide

- [Describe the project's purpose, working directories and source files.]
- [List verified commands or review steps for common changes.]
- [Explain local constraints, generated outputs and release procedures.]

Preserve unrelated work. Check the affected behavior. Commit, push, publish or deploy only with user authorization.

## Memory Bank

For ongoing work, consult relevant existing records in memory-bank/ as needed. Missing optional files do not block work. Use memory-bank/integrated-rules-v6.12.md for recordkeeping. Local skills, when installed, live in .agents/skills/.
`;
  await writeFile(filePath, content, { flag: 'w' });
}

async function copyDirectoryRecursive(srcDir, destDir) {
  await mkdir(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === '.DS_Store') continue;
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      await copyDirectoryRecursive(srcPath, destPath);
    } else {
      const content = fs.readFileSync(srcPath);
      await writeFile(destPath, content, { flag: 'w' });
    }
  }
}

// Helper: Create empty files
async function writeEmptyFile(filePath) {
  await writeFile(filePath, '', { flag: 'w' });
}
