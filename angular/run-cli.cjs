const { spawnSync } = require('child_process');
const path = require('path');

const angularCli = path.join(__dirname, 'node_modules', '@angular', 'cli', 'bin', 'ng.js');
const nodeExecutable = process.env.npm_node_execpath || process.execPath;
const result = spawnSync(nodeExecutable, [angularCli, ...process.argv.slice(2)], {
  stdio: 'inherit',
});

if (result.error) {
  console.error(result.error);
  process.exitCode = 1;
} else {
  process.exitCode = result.status === null ? 1 : result.status;
}
