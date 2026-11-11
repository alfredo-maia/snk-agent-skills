#!/usr/bin/env node
// Instala as skills/agentes Sankhya em um projeto, para uma ou mais ferramentas de IA.
//
// Uso: node scripts/install.mjs [pasta-do-projeto] <ferramenta...> [--force]
//      npx github:Social-Distribuidora/snk-agent-skills <ferramenta...> [--force]
//   ferramentas: claude, codex, antigravity, gemini, cursor, intellij (Junie), all
//   Sem pasta, instala no diretório atual.
//
// Pastas de skills são substituídas skill a skill (outras skills do projeto são preservadas).
// Arquivos de instrução (AGENTS.md, GEMINI.md, CLAUDE.md...) que já existirem no projeto e não
// tiverem sido gerados por este repositório NÃO são sobrescritos, a menos que se passe --force.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MARKER = 'GERADO AUTOMATICAMENTE por scripts/sync-agents.mjs';

// dirs: conteúdo copiado entrada a entrada; files: arquivos de instrução protegidos.
const TOOLS = {
  claude: { dirs: ['.claude/skills', '.claude/agents', '.claude/commands'], files: ['.claude/CLAUDE.md'] },
  codex: { dirs: ['.agents/skills'], files: ['AGENTS.md'] },
  antigravity: { dirs: ['.agents/skills'], files: ['AGENTS.md'] },
  gemini: { dirs: ['.gemini/skills', '.gemini/agents', '.gemini/commands'], files: ['GEMINI.md'] },
  cursor: { dirs: ['.cursor/skills', '.cursor/agents', '.cursor/commands', '.cursor/rules'], files: [] },
  intellij: { dirs: ['.junie/skills'], files: ['.junie/AGENTS.md'] },
};

const USAGE = `Uso: npx github:Social-Distribuidora/snk-agent-skills [pasta-do-projeto] <ferramenta...> [--force]

Ferramentas: claude, codex, antigravity, gemini, cursor, intellij, all
Sem pasta, instala no diretório atual.

Exemplos:
  npx github:Social-Distribuidora/snk-agent-skills cursor
  npx github:Social-Distribuidora/snk-agent-skills codex intellij
  npx github:Social-Distribuidora/snk-agent-skills C:\\projetos\\meu-projeto all`;

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
  console.log(USAGE);
  process.exit(args.length === 0 ? 1 : 0);
}
const force = args.includes('--force');
const positional = args.filter((a) => a !== '--force');
const isTool = (a) => a === 'all' || a in TOOLS;
const [dest, ...requested] = isTool(positional[0]) ? ['.', ...positional] : positional;

if (requested.length === 0) {
  console.error(USAGE);
  process.exit(1);
}
const destAbs = path.resolve(dest);
if (!fs.existsSync(destAbs)) {
  console.error(`Pasta de destino não existe: ${destAbs}`);
  process.exit(1);
}
if (destAbs === ROOT) {
  console.error('O destino é este próprio repositório.');
  process.exit(1);
}

const tools = requested.includes('all') ? Object.keys(TOOLS) : requested;
for (const t of tools) {
  if (!TOOLS[t]) {
    console.error(`Ferramenta desconhecida: ${t}`);
    process.exit(1);
  }
}

const done = new Set();

function copyEntry(rel) {
  const src = path.join(ROOT, rel);
  const dst = path.join(destAbs, rel);
  fs.rmSync(dst, { recursive: true, force: true });
  fs.cpSync(src, dst, { recursive: true });
}

function installFile(rel) {
  const src = path.join(ROOT, rel);
  const dst = path.join(destAbs, rel);
  if (fs.existsSync(dst) && !force) {
    const current = fs.readFileSync(dst, 'utf8');
    if (current !== fs.readFileSync(src, 'utf8') && !current.includes(MARKER)) {
      console.warn(`  ! ${rel} já existe e é do projeto — não sobrescrito. Mescle manualmente ou use --force.`);
      return;
    }
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  console.log(`  + ${rel}`);
}

for (const t of tools) {
  console.log(`[${t}]`);
  for (const dir of TOOLS[t].dirs) {
    const srcDir = path.join(ROOT, dir);
    if (!fs.existsSync(srcDir)) continue;
    for (const entry of fs.readdirSync(srcDir)) {
      const rel = `${dir}/${entry}`;
      if (done.has(rel)) continue;
      copyEntry(rel);
      done.add(rel);
    }
    console.log(`  + ${dir}/`);
  }
  for (const f of TOOLS[t].files) {
    if (done.has(f)) continue;
    installFile(f);
    done.add(f);
  }
}

console.log(`\nInstalado em ${destAbs}`);
