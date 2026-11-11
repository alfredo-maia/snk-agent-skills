#!/usr/bin/env node
// Instala as skills/agentes Sankhya em um projeto, para uma ou mais ferramentas de IA, sem
// sobrescrever nada que seja do projeto.
//
// Uso: npx github:Social-Distribuidora/snk-agent-skills [pasta] <ferramenta...> [opções]
//      node scripts/install.mjs [pasta] <ferramenta...> [opções]
//
// Garantias:
//  - Nenhuma pasta é apagada; tudo é feito arquivo a arquivo.
//  - Cada arquivo instalado é registrado (hash) em .snk-agent-skills/manifest.json. Um arquivo só é
//    atualizado/removido se ainda estiver idêntico ao que foi instalado. Arquivos do projeto ou
//    editados localmente são CONFLITO: a skill inteira é pulada e nada é alterado nela.
//  - AGENTS.md, GEMINI.md, CLAUDE.md e .junie/AGENTS.md nunca são substituídos: as regras entram
//    em um bloco delimitado, e o restante do arquivo é preservado.
//  - Links simbólicos nunca são seguidos para escrita.
//  - --force sobrescreve conflitos, mas antes copia o original para .snk-agent-skills/backups/.

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const STATE_DIR = '.snk-agent-skills';
const MANIFEST = `${STATE_DIR}/manifest.json`;
const LEGACY_MARKER = 'GERADO AUTOMATICAMENTE por scripts/sync-agents.mjs';
const BLOCK_START = '<!-- snk-agent-skills:inicio (gerenciado automaticamente; edite fora deste bloco) -->';
const BLOCK_END = '<!-- snk-agent-skills:fim -->';

// dirs: cada entrada (pasta de skill ou arquivo) é uma unidade instalada por inteiro ou pulada.
// blocks: arquivos de instrução que recebem as regras dentro de um bloco delimitado.
const TOOLS = {
  claude: { dirs: ['.claude/skills', '.claude/agents', '.claude/commands'], blocks: ['.claude/CLAUDE.md'] },
  codex: { dirs: ['.agents/skills'], blocks: ['AGENTS.md'] },
  antigravity: { dirs: ['.agents/skills'], blocks: ['AGENTS.md'] },
  gemini: { dirs: ['.gemini/skills', '.gemini/agents', '.gemini/commands'], blocks: ['GEMINI.md'] },
  cursor: { dirs: ['.cursor/skills', '.cursor/agents', '.cursor/commands', '.cursor/rules'], blocks: [] },
  intellij: { dirs: ['.junie/skills'], blocks: ['.junie/AGENTS.md'] },
};

const USAGE = `Uso: npx github:Social-Distribuidora/snk-agent-skills [pasta-do-projeto] <ferramenta...> [opções]

Ferramentas: claude, codex, antigravity, gemini, cursor, intellij, all
Sem pasta, instala no diretório atual.

Opções:
  --dry-run     mostra o que seria feito, sem alterar nada
  --force       sobrescreve conflitos (o original vai para ${STATE_DIR}/backups/)
  --uninstall   remove o que foi instalado (só arquivos não alterados) e os blocos de regras
  --help        esta ajuda

Exemplos:
  npx github:Social-Distribuidora/snk-agent-skills cursor
  npx github:Social-Distribuidora/snk-agent-skills codex intellij --dry-run
  npx github:Social-Distribuidora/snk-agent-skills --uninstall`;

// ---------- argumentos ----------

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--') || a === '-h'));
const positional = args.filter((a) => !flags.has(a));
for (const f of flags) {
  if (!['--dry-run', '--force', '--uninstall', '--help', '-h'].includes(f)) fail(`Opção desconhecida: ${f}\n\n${USAGE}`);
}
if (flags.has('--help') || flags.has('-h')) {
  console.log(USAGE);
  process.exit(0);
}
const dryRun = flags.has('--dry-run');
const force = flags.has('--force');
const uninstall = flags.has('--uninstall');

const isTool = (a) => a === 'all' || a in TOOLS;
const [destArg, ...requested] = positional.length === 0 || isTool(positional[0]) ? ['.', ...positional] : positional;
if (!uninstall && requested.length === 0) fail(USAGE);
const unknown = requested.filter((t) => !isTool(t));
if (unknown.length) fail(`Ferramenta desconhecida: ${unknown.join(', ')}\n\n${USAGE}`);
const tools = requested.includes('all') ? Object.keys(TOOLS) : [...new Set(requested)];

const DEST = path.resolve(destArg);
if (!fs.existsSync(DEST) || !fs.statSync(DEST).isDirectory()) fail(`Pasta de destino não existe: ${DEST}`);
if (DEST === ROOT) fail('O destino é o próprio repositório de skills.');
if (DEST === os.homedir() && !force) {
  fail(`O destino é a sua pasta de usuário (${DEST}), o que instalaria as skills de forma global.\nRode dentro da pasta do projeto, ou use --force se for intencional.`);
}

// ---------- utilidades ----------

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

// Normaliza CRLF para que checkouts com autocrlf no Windows não pareçam alterações locais.
const norm = (buf) => buf.toString('utf8').replace(/\r\n/g, '\n');
const hash = (text) => crypto.createHash('sha256').update(text).digest('hex');
const abs = (rel) => path.join(DEST, rel);

// Algum componente do caminho (dentro do projeto) é link simbólico? Nunca escrevemos através de links.
function hasSymlink(rel) {
  let cur = DEST;
  for (const part of rel.split('/')) {
    cur = path.join(cur, part);
    let st;
    try { st = fs.lstatSync(cur); } catch { return false; }
    if (st.isSymbolicLink()) return true;
  }
  return false;
}

function listFiles(dirAbs, base = '') {
  return fs.readdirSync(dirAbs, { withFileTypes: true }).flatMap((e) => {
    const rel = base ? `${base}/${e.name}` : e.name;
    return e.isDirectory() ? listFiles(path.join(dirAbs, e.name), rel) : [rel];
  });
}

function writeAtomic(rel, content) {
  const target = abs(rel);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const tmp = `${target}.snk-tmp-${process.pid}`;
  fs.writeFileSync(tmp, content);
  fs.renameSync(tmp, target);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
function backup(rel) {
  const to = abs(`${STATE_DIR}/backups/${stamp}/${rel}`);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(abs(rel), to);
}

// Remove pastas que ficaram vazias, subindo até (sem incluir) a raiz do projeto.
function pruneEmpty(rel) {
  let dir = path.dirname(abs(rel));
  while (dir.startsWith(DEST) && dir !== DEST) {
    if (fs.readdirSync(dir).length) break;
    fs.rmdirSync(dir);
    dir = path.dirname(dir);
  }
}

function loadManifest() {
  try {
    return JSON.parse(fs.readFileSync(abs(MANIFEST), 'utf8'));
  } catch {
    return { files: {}, blocks: [], tools: [] };
  }
}

// ---------- blocos de regras em arquivos de instrução ----------

const blockRe = new RegExp(`\\n?${BLOCK_START.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${BLOCK_END}\\n?`);

function blockText(rel) {
  const body = norm(fs.readFileSync(path.join(ROOT, rel))).replace(/^<!--.*-->\n+/, '').trim();
  return `${BLOCK_START}\n${body}\n${BLOCK_END}\n`;
}

// Calcula o novo conteúdo do arquivo de instrução, preservando tudo fora do bloco.
function mergeBlock(rel) {
  const block = blockText(rel);
  if (!fs.existsSync(abs(rel))) return { action: 'criar', content: block };
  const current = norm(fs.readFileSync(abs(rel)));
  if (blockRe.test(current)) {
    const next = current.replace(blockRe, (m) => (m.startsWith('\n') ? '\n' : '') + block);
    return { action: next === current ? 'igual' : 'atualizar bloco', content: next };
  }
  // Instalação anterior (sem bloco) feita por este pacote: o arquivo inteiro era nosso.
  if (current.includes(LEGACY_MARKER)) return { action: 'atualizar bloco', content: block };
  return { action: 'adicionar bloco', content: `${current.replace(/\s*$/, '')}\n\n${block}` };
}

// ---------- desinstalação ----------

if (uninstall) {
  const manifest = loadManifest();
  const kept = [];
  let removed = 0;
  for (const [rel, h] of Object.entries(manifest.files)) {
    if (!fs.existsSync(abs(rel))) continue;
    if (hasSymlink(rel) || hash(norm(fs.readFileSync(abs(rel)))) !== h) { kept.push(rel); continue; }
    if (!dryRun) { fs.rmSync(abs(rel)); pruneEmpty(rel); }
    removed++;
  }
  for (const rel of manifest.blocks) {
    if (!fs.existsSync(abs(rel))) continue;
    const current = norm(fs.readFileSync(abs(rel)));
    const next = current.replace(blockRe, '\n').trim();
    if (dryRun) continue;
    if (next) writeAtomic(rel, `${next}\n`);
    else { fs.rmSync(abs(rel)); pruneEmpty(rel); }
  }
  if (!dryRun) {
    // Mantém registrados só os arquivos preservados, para um próximo --uninstall após revisão.
    if (kept.length === 0) fs.rmSync(abs(MANIFEST), { force: true });
    else writeAtomic(MANIFEST, `${JSON.stringify({ ...manifest, blocks: [], files: Object.fromEntries(kept.map((r) => [r, manifest.files[r]])) }, null, 2)}\n`);
  }
  console.log(`${dryRun ? '[simulação] ' : ''}Removidos: ${removed} arquivo(s); blocos de regras removidos de: ${manifest.blocks.join(', ') || 'nenhum'}`);
  if (kept.length) {
    console.log(`\nMantidos por terem sido alterados no projeto (remova manualmente se quiser):`);
    kept.forEach((r) => console.log(`  ${r}`));
  }
  process.exit(0);
}

// ---------- planejamento ----------

const manifest = loadManifest();
const units = new Map(); // id -> [{ rel, content }]
const blocks = new Set();
for (const t of tools) {
  for (const dir of TOOLS[t].dirs) {
    const srcDir = path.join(ROOT, dir);
    if (!fs.existsSync(srcDir)) continue;
    for (const entry of fs.readdirSync(srcDir)) {
      const id = `${dir}/${entry}`;
      if (units.has(id)) continue;
      const srcAbs = path.join(srcDir, entry);
      const rels = fs.statSync(srcAbs).isDirectory() ? listFiles(srcAbs).map((r) => `${id}/${r}`) : [id];
      units.set(id, rels.map((rel) => ({ rel, content: norm(fs.readFileSync(path.join(ROOT, rel))) })));
    }
  }
  TOOLS[t].blocks.forEach((b) => blocks.add(b));
}

function classify({ rel, content }) {
  if (hasSymlink(rel)) return { status: 'conflito', reason: 'link simbólico — nunca é seguido' };
  if (!fs.existsSync(abs(rel))) return { status: 'criar' };
  if (fs.statSync(abs(rel)).isDirectory()) return { status: 'conflito', reason: 'existe uma pasta com esse nome' };
  const currentHash = hash(norm(fs.readFileSync(abs(rel))));
  if (currentHash === hash(content)) return { status: 'igual' };
  if (manifest.files[rel] === currentHash) return { status: 'atualizar' };
  return { status: 'conflito', reason: manifest.files[rel] ? 'alterado localmente' : 'arquivo do projeto (não instalado por este pacote)' };
}

const plan = [];
for (const [id, files] of units) {
  const items = files.map((f) => ({ ...f, ...classify(f) }));
  // Arquivos que instalamos antes e não existem mais no pacote: remover se intactos.
  const current = new Set(files.map((f) => f.rel));
  for (const [rel, h] of Object.entries(manifest.files)) {
    if ((rel === id || rel.startsWith(`${id}/`)) && !current.has(rel) && fs.existsSync(abs(rel)) && !hasSymlink(rel)) {
      const intact = hash(norm(fs.readFileSync(abs(rel)))) === h;
      items.push({ rel, status: intact ? 'remover' : 'manter', reason: intact ? undefined : 'obsoleto, mas alterado localmente' });
    }
  }
  const conflicts = items.filter((i) => i.status === 'conflito');
  const blocked = conflicts.some((c) => c.reason.startsWith('link')) || (conflicts.length > 0 && !force);
  plan.push({ id, items, conflicts, skip: blocked });
}

// ---------- execução ----------

const count = { criar: 0, atualizar: 0, igual: 0, remover: 0, sobrescrever: 0 };
const newFiles = { ...manifest.files };

for (const unit of plan) {
  if (unit.skip) continue;
  for (const item of unit.items) {
    if (item.status === 'manter') continue;
    if (item.status === 'remover') {
      if (!dryRun) { fs.rmSync(abs(item.rel)); pruneEmpty(item.rel); }
      delete newFiles[item.rel];
      count.remover++;
      continue;
    }
    if (item.status === 'conflito') {
      if (!dryRun) backup(item.rel);
      count.sobrescrever++;
    } else {
      count[item.status]++;
    }
    if (!dryRun && item.status !== 'igual') writeAtomic(item.rel, item.content);
    newFiles[item.rel] = hash(item.content);
  }
}

const blockResults = [];
for (const rel of blocks) {
  if (hasSymlink(rel)) { blockResults.push({ rel, action: 'pulado (link simbólico)' }); continue; }
  const { action, content } = mergeBlock(rel);
  if (!dryRun && action !== 'igual') {
    if (fs.existsSync(abs(rel))) backup(rel);
    writeAtomic(rel, content);
  }
  blockResults.push({ rel, action });
}

if (!dryRun) {
  writeAtomic(MANIFEST, `${JSON.stringify({
    package: PKG.name,
    version: PKG.version,
    updatedAt: new Date().toISOString(),
    tools: [...new Set([...(manifest.tools || []), ...tools])].sort(),
    blocks: [...new Set([...(manifest.blocks || []), ...blocks])].sort(),
    files: Object.fromEntries(Object.entries(newFiles).sort()),
  }, null, 2)}\n`);
  const gi = abs(`${STATE_DIR}/.gitignore`);
  if (!fs.existsSync(gi)) fs.writeFileSync(gi, 'backups/\n');
}

// ---------- relatório ----------

const skipped = plan.filter((u) => u.skip);
const kept = plan.flatMap((u) => u.items.filter((i) => i.status === 'manter'));
console.log(`${dryRun ? '[SIMULAÇÃO — nada foi alterado]\n' : ''}snk-agent-skills ${PKG.version} → ${DEST}`);
console.log(`Ferramentas: ${tools.join(', ')}`);
console.log(`Arquivos: ${count.criar} novos, ${count.atualizar} atualizados, ${count.igual} já atualizados, ${count.remover} obsoletos removidos${count.sobrescrever ? `, ${count.sobrescrever} sobrescritos com backup` : ''}`);
for (const b of blockResults) console.log(`Regras em ${b.rel}: ${b.action}`);
if (blockResults.some((b) => b.action === 'adicionar bloco')) {
  console.log('  (seu conteúdo foi preservado; as regras foram adicionadas ao final, entre marcadores snk-agent-skills)');
}

if (skipped.length) {
  console.log(`\n⚠ ${skipped.length} item(ns) NÃO instalados para não sobrescrever arquivos do projeto:`);
  for (const u of skipped) {
    console.log(`  ${u.id}`);
    for (const c of u.conflicts) console.log(`    - ${c.rel}: ${c.reason}`);
  }
  console.log(`\nO que fazer: renomeie/mova os arquivos acima, ou rode novamente com --force`);
  console.log(`(o original é copiado para ${STATE_DIR}/backups/ antes de ser sobrescrito; links simbólicos nunca são sobrescritos).`);
}
if (kept.length) {
  console.log('\nArquivos obsoletos mantidos por terem sido alterados localmente:');
  kept.forEach((k) => console.log(`  ${k.rel}`));
}
if (!dryRun) {
  console.log(`\nFaça commit de ${STATE_DIR}/manifest.json junto com as skills: ele permite atualizar com segurança depois.`);
}
process.exit(skipped.length ? 2 : 0);
