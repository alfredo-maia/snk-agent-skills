#!/usr/bin/env node
// Converte skills, agentes e comandos do Claude Code (.claude/) para Codex/Antigravity, Gemini CLI, Cursor e Junie.
// Fonte única de verdade: .claude/. Tudo que este script gera é sobrescrito a cada execução.
//
// Uso: node scripts/sync-agents.mjs
//
// Saídas:
//   Codex / Antigravity -> AGENTS.md (raiz) + .agents/skills/<skill>/SKILL.md
//   Gemini              -> GEMINI.md (raiz) + .gemini/skills/ + .gemini/agents/ + .gemini/commands/*.toml
//   Cursor              -> .cursor/rules/sankhya-orquestracao.mdc + .cursor/skills/ + .cursor/agents/ + .cursor/commands/
//   Junie (IntelliJ)    -> .junie/AGENTS.md + .junie/skills/

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, '.claude');

// Skills de terceiros/específicas do Claude Code que não devem ser convertidas.
const SKIP_SKILLS = new Set(['skill-creator']);

const TARGETS = {
  codex: { skillsDir: '.agents/skills' },
  gemini: { skillsDir: '.gemini/skills', agentsDir: '.gemini/agents', commandsDir: '.gemini/commands' },
  cursor: { skillsDir: '.cursor/skills', agentsDir: '.cursor/agents', commandsDir: '.cursor/commands' },
  junie: { skillsDir: '.junie/skills' },
};

const HEADER_NOTE = '<!-- GERADO AUTOMATICAMENTE por scripts/sync-agents.mjs a partir de .claude/ — não edite aqui. -->';

// ---------- utilidades ----------

const read = (p) => fs.readFileSync(p, 'utf8');

function write(rel, content) {
  const abs = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, 'utf8');
}

function rmrf(rel) {
  fs.rmSync(path.join(ROOT, rel), { recursive: true, force: true });
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, entry.name);
    const d = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^(\w[\w-]*):\s*(.*)$/);
    if (kv) meta[kv[1]] = kv[2].trim();
  }
  return { meta, body: m[2] };
}

const yamlStr = (s) => JSON.stringify(s); // string JSON é YAML válido e escapa aspas

// Adapta referências específicas do Claude Code para a ferramenta de destino.
function adaptText(text, target) {
  const skillsDir = TARGETS[target].skillsDir;
  return text
    .replaceAll('.claude/skills/', `${skillsDir}/`)
    .replace(/com a ferramenta `Skill`, passando a tarefa como argumento/g,
      `lendo o arquivo \`${skillsDir}/<skill>/SKILL.md\` (e as \`references/\` que ele indicar)`)
    .replace(/usando as ferramentas necessárias \(Read, Edit, Write, Bash, Grep, etc\.\)/g,
      'usando as ferramentas de leitura, edição, busca e shell disponíveis')
    .replace(/\(Claude Code\)/g, '')
    .replace(/o Claude Code/g, 'o agente');
}

// ---------- carga das fontes ----------

function loadSkills() {
  const dir = path.join(SRC, 'skills');
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => !SKIP_SKILLS.has(e.name) && fs.statSync(path.join(dir, e.name)).isDirectory())
    .map((e) => ({ name: e.name, dir: path.join(dir, e.name), hasSkillMd: fs.existsSync(path.join(dir, e.name, 'SKILL.md')) }));
}

function loadMarkdownDir(sub) {
  const dir = path.join(SRC, sub);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const { meta, body } = parseFrontmatter(read(path.join(dir, f)));
      return { name: meta.name || path.basename(f, '.md'), meta, body };
    });
}

const skills = loadSkills();
const agents = loadMarkdownDir('agents');
const commands = loadMarkdownDir('commands');
const umbrella = agents.find((a) => a.name === 'sankhya-agent');

// ---------- skills (todas as ferramentas) ----------

function buildSkills(target) {
  const out = TARGETS[target].skillsDir;
  // Remove só o que geramos: .agents/skills também guarda skills instaladas pelo `skills` CLI
  // (skills-lock.json), e .claude/skills/skill-creator é um link para lá.
  for (const s of skills) rmrf(`${out}/${s.name}`);
  for (const s of skills) {
    copyDir(s.dir, path.join(ROOT, out, s.name));
    const skillMd = path.join(ROOT, out, s.name, 'SKILL.md');
    if (fs.existsSync(skillMd)) fs.writeFileSync(skillMd, adaptText(read(skillMd), target), 'utf8');
  }
  // O guarda-chuva é um agente no Claude; nas outras ferramentas ele também vira skill,
  // garantindo o roteamento mesmo onde subagentes não existem (Codex) ou são experimentais.
  if (umbrella) {
    write(`${out}/sankhya-agent/SKILL.md`, [
      '---',
      'name: sankhya-agent',
      `description: ${yamlStr(umbrella.meta.description)}`,
      '---',
      '',
      adaptText(umbrella.body, target)
        .replace(/Ao receber uma tarefa, você roda em contexto isolado \(não vê o histórico da conversa que o chamou\), então toda informação necessária deve vir do prompt recebido — se algo essencial estiver faltando, peça de volta em vez de presumir\./,
          'Use esta skill como ponto de partida para identificar o domínio e carregar a skill especializada correspondente.')
        .trimStart(),
    ].join('\n'));
  }
}

// ---------- subagentes (Gemini e Cursor) ----------

function buildAgents(target) {
  const out = TARGETS[target].agentsDir;
  rmrf(out);
  for (const a of agents) {
    write(`${out}/${a.name}.md`, [
      '---',
      `name: ${a.name}`,
      `description: ${yamlStr(a.meta.description)}`,
      ...(target === 'gemini' ? ['kind: local'] : []),
      '---',
      '',
      adaptText(a.body, target).trimStart(),
    ].join('\n'));
  }
}

// ---------- comandos ----------

function buildCommands(target) {
  const out = TARGETS[target].commandsDir;
  rmrf(out);
  for (const c of commands) {
    const body = adaptText(c.body, target).trim();
    if (target === 'gemini') {
      const firstLine = body.split(/\r?\n/).find((l) => l.trim()) || c.name;
      const description = (c.meta.description || firstLine.replace(/^#+\s*/, '').replace(/^Command \/ Prompt:\s*/, '')).trim();
      if (body.includes("'''")) throw new Error(`Comando ${c.name} contém ''' e quebraria o TOML`);
      write(`${out}/${c.name}.toml`, [
        `# GERADO AUTOMATICAMENTE por scripts/sync-agents.mjs a partir de .claude/commands/${c.name}.md`,
        `description = ${JSON.stringify(description)}`,
        "prompt = '''",
        body,
        '',
        'Argumentos/contexto do usuário: {{args}}',
        "'''",
        '',
      ].join('\n'));
    } else {
      write(`${out}/${c.name}.md`, `${body}\n`);
    }
  }
}

// ---------- arquivos de contexto raiz ----------

function skillList(target) {
  const dir = TARGETS[target].skillsDir;
  return skills
    .filter((s) => s.hasSkillMd)
    .map((s) => `- \`${s.name}\` — \`${dir}/${s.name}/SKILL.md\``)
    .join('\n');
}

function orchestration(target) {
  const dir = TARGETS[target].skillsDir;
  const viaAgent = {
    codex: `leia primeiro a skill guarda-chuva \`${dir}/sankhya-agent/SKILL.md\``,
    gemini: `delegue ao subagente \`sankhya-agent\` (\`.gemini/agents/sankhya-agent.md\`) quando subagentes estiverem habilitados; caso contrário, ative a skill \`sankhya-agent\` (\`${dir}/sankhya-agent/SKILL.md\`)`,
    junie: `leia primeiro a skill guarda-chuva \`${dir}/sankhya-agent/SKILL.md\``,
    cursor: `delegue ao subagente \`sankhya-agent\` (\`.cursor/agents/sankhya-agent.md\`) ou carregue a skill \`sankhya-agent\` (\`${dir}/sankhya-agent/SKILL.md\`)`,
  }[target];
  return `# ☔ Diretrizes de Orquestração do Ecossistema Sankhya

## 📌 Orquestração Automática por Guarda-Chuva (\`sankhya-agent\`)
- **Ativação obrigatória e automática, sem exceção:** para qualquer solicitação, dúvida ou tarefa relacionada ao ecossistema **SankhyaOm / Sankhya-W** (desenvolvimento Java, SQL, Add-on Studio, API Gateway, Dicionário de Dados, Administração WildFly, Code Review ou Documentação), ${viaAgent} — **independentemente de o usuário pedir explicitamente**. Não pergunte se deve usá-lo nem espere confirmação.
- O \`sankhya-agent\` identifica o domínio e carrega a skill especializada correspondente (lendo o \`SKILL.md\` dela e as \`references/\` indicadas) antes de responder ou escrever código.

## 📂 Skills disponíveis
${skillList(target)}

## 📘 Contexto do repositório
Quando o projeto contiver o código-fonte do Sankhya (ex.: \`apis/\`, \`sankhya-js/\`, \`sankhyaw/\`, ou um \`CONTEXT.md\` na raiz), ele é a fonte de verdade — extraia o comportamento real do código, não de memória.
`;
}

function buildRootFiles() {
  write('AGENTS.md', `${HEADER_NOTE}\n\n${orchestration('codex')}`);
  write('GEMINI.md', `${HEADER_NOTE}\n\n${orchestration('gemini')}`);
  write('.junie/AGENTS.md', `${HEADER_NOTE}\n\n${orchestration('junie')}`);
  write('.cursor/rules/sankhya-orquestracao.mdc', [
    '---',
    'description: Orquestração do ecossistema Sankhya via sankhya-agent',
    'alwaysApply: true',
    '---',
    HEADER_NOTE,
    '',
    orchestration('cursor'),
  ].join('\n'));
  rmrf('.agents/AGENTS.md'); // versão antiga, fora do local lido pelo Codex (raiz do repo)
}

// ---------- execução ----------

for (const t of Object.keys(TARGETS)) buildSkills(t);
buildAgents('gemini');
buildAgents('cursor');
buildCommands('gemini');
buildCommands('cursor');
buildRootFiles();

console.log(`Skills: ${skills.map((s) => s.name).join(', ')} (+ sankhya-agent como skill)`);
console.log(`Agentes: ${agents.map((a) => a.name).join(', ')}`);
console.log(`Comandos: ${commands.map((c) => c.name).join(', ')}`);
console.log('Gerado: AGENTS.md, GEMINI.md, .agents/, .gemini/, .cursor/, .junie/');
