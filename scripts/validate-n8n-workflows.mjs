#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const files = fs.readdirSync(root).filter((name) => name.toLowerCase().endsWith('.json'));
if (!files.length) { console.error('FAIL: no top-level workflow JSON exports found.'); process.exit(1); }
let errors = 0, warnings = 0, nodeTotal = 0;
const exportedIds = new Map(), workflowRefs = [];
function fail(file, message) { errors++; console.error('FAIL ' + file + ': ' + message); }
function warn(file, message) { warnings++; console.warn('WARN ' + file + ': ' + message); }
for (const file of files) {
  let workflow;
  try { workflow = JSON.parse(fs.readFileSync(path.join(root, file), 'utf8')); }
  catch (error) { fail(file, 'invalid JSON (' + error.message + ')'); continue; }
  if (!workflow || typeof workflow !== 'object' || !Array.isArray(workflow.nodes)) { fail(file, 'missing workflow object or nodes array'); continue; }
  if (!workflow.name || typeof workflow.name !== 'string') fail(file, 'missing workflow name');
  if (!workflow.id || typeof workflow.id !== 'string') warn(file, 'missing exported workflow id; import may assign a new id');
  else if (exportedIds.has(workflow.id)) fail(file, 'duplicate workflow id also used by ' + exportedIds.get(workflow.id));
  else exportedIds.set(workflow.id, file);
  const serialized = JSON.stringify(workflow);
  const secretPatterns = [
    /(?:sk-[A-Za-z0-9_-]{20,})/,
    /(?:gh[pousr]_[A-Za-z0-9]{30,})/,
    /(?:AKIA[0-9A-Z]{16})/,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /(?:api[_-]?key|access[_-]?token|client[_-]?secret)\\s*[:=]\\s*["'][^"']{16,}["']/i
  ];
  for (const pattern of secretPatterns) {
    if (pattern.test(serialized)) { fail(file, 'possible hard-coded credential detected; inspect before committing'); break; }
  }
  const names = new Set(), ids = new Set();
  for (const node of workflow.nodes) {
    nodeTotal++;
    if (!node || typeof node !== 'object') { fail(file, 'node entry is not an object'); continue; }
    if (!node.name || typeof node.name !== 'string') fail(file, 'node missing name');
    else if (names.has(node.name)) fail(file, 'duplicate node name: ' + node.name);
    else names.add(node.name);
    if (!node.id || typeof node.id !== 'string') fail(file, 'node ' + (node.name || '(unnamed)') + ' missing id');
    else if (ids.has(node.id)) fail(file, 'duplicate node id: ' + node.id);
    else ids.add(node.id);
    if (node.type === 'n8n-nodes-base.webhook') {
      const auth = node.parameters && node.parameters.authentication;
      if (!auth || auth === 'none') warn(file, 'Webhook node ' + node.name + ' has no workflow-level authentication; protect it at the edge for isolated testing and require verified identity before production');
    }
    if (node.type === 'n8n-nodes-base.executeWorkflow') {
      const value = node.parameters && node.parameters.workflowId && (node.parameters.workflowId.value || node.parameters.workflowId);
      if (typeof value === 'string' && value.trim()) workflowRefs.push({ file, node: node.name, id: value });
      else warn(file, 'Execute Workflow node ' + node.name + ' has no static workflow id');
    }
  }
  for (const [source, ports] of Object.entries(workflow.connections || {})) {
    if (!names.has(source)) fail(file, 'connection source does not exist: ' + source);
    for (const [connectionType, groups] of Object.entries(ports || {})) {
      if (!Array.isArray(groups)) { fail(file, 'connection group for ' + source + '.' + connectionType + ' is not an array'); continue; }
      for (const group of groups) {
        if (!Array.isArray(group)) { fail(file, 'connection branch for ' + source + '.' + connectionType + ' is not an array'); continue; }
        for (const edge of group) if (!edge || typeof edge.node !== 'string' || !names.has(edge.node)) fail(file, 'dangling connection from ' + source + ' to ' + (edge && edge.node || '(missing target)'));
      }
    }
  }
  if (workflow.active === true) warn(file, 'export is marked active; keep staging exports inactive until release approval');
}
for (const ref of workflowRefs) if (!exportedIds.has(ref.id)) warn(ref.file, 'Execute Workflow node ' + ref.node + ' references ' + ref.id + ', not an id in this export set; reconcile against target n8n before import');
console.log('Checked ' + files.length + ' workflow JSON files and ' + nodeTotal + ' nodes; ' + errors + ' error(s), ' + warnings + ' warning(s).');
if (errors) process.exit(1);
