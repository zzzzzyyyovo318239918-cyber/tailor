import { startMcpStdio } from './dist/mcp.js';
import { resolveTailorHome } from './dist/store.js';

const env = process.env;
const cwd = process.cwd();
const home = resolveTailorHome(undefined, env, cwd);
startMcpStdio({ env, cwd, home, host: 'antigravity' }).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
