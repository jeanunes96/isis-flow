import { readFile } from 'node:fs/promises';

const report = JSON.parse((await readFile(process.argv[2], 'utf8')).replace(/^\uFEFF/, ''));
if (report.problems?.some(problem => problem.level === 'error')) throw new Error('A auditoria falhou e precisa ser executada novamente.');
if (!Array.isArray(report.projects) || report.projects.length === 0) throw new Error('Auditoria sem projetos verificáveis.');
const failures = [];
for (const project of report.projects ?? []) {
  for (const framework of project.frameworks ?? []) {
    for (const dependency of [...(framework.topLevelPackages ?? []), ...(framework.transitivePackages ?? [])]) {
      for (const issue of dependency.vulnerabilities ?? []) {
        if (['Critical', 'High'].includes(issue.severity)) failures.push(`${dependency.id} ${issue.severity}`);
      }
    }
  }
}
if (failures.length) throw new Error(`Vulnerabilidades bloqueiam publicação\n${failures.join('\n')}`);
console.log('Nenhuma vulnerabilidade alta ou crítica reportada.');
