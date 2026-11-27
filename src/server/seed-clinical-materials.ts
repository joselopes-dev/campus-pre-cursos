import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CLINICAL_DISCIPLINES, CLINICAL_COURSE } from '../db/clinical-analysis-seed.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicRoot = path.resolve(__dirname, '../../public');

/**
 * Gera um PDF 1.4 válido com fonte Helvetica e WinAnsiEncoding sem dependências externas.
 */
function generateValidPDF(title: string, courseHeader: string, pages: Array<{ header: string; text: string }>): Buffer {
  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj');

  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  objects.push(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>\nendobj`);

  const normalizeAscii = (input: string) =>
    input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\x20-\x7E\n]/g, ' ');

  pages.forEach((page, i) => {
    const pageObjNum = 3 + i * 3;
    const contentObjNum = 4 + i * 3;
    const fontObjNum = 5 + i * 3;

    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents ${contentObjNum} 0 R /Resources << /Font << /F1 ${fontObjNum} 0 R >> >> >>\nendobj`
    );

    const headerL1 = normalizeAscii(courseHeader);
    const headerL2 = 'MATERIAL DIDATICO INSTITUCIONAL — PRE-CURSO CAMPUS IA (10H POR DISCIPLINA)';
    const headerL3 = 'Referencia Documental: Matriz Curricular CETAM | Uso Educacional Preparatorio';
    const fullText = normalizeAscii(
      `[${title.toUpperCase()} - PAGINA ${i + 1}]\n${headerL1}\n${headerL2}\n${headerL3}\n\n${page.header}\n\n${page.text}`
    );

    const lines = fullText.split('\n').filter((l) => l.trim().length > 0);
    let streamText = 'BT\n/F1 11 Tf\n45 740 Td\n15 TL\n';

    lines.forEach((line) => {
      const words = line.split(' ');
      let currentLine = '';
      words.forEach((w) => {
        if (!currentLine) {
          currentLine = w;
        } else if ((currentLine + ' ' + w).length <= 75) {
          currentLine += ' ' + w;
        } else {
          const escaped = currentLine.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
          streamText += `(${escaped}) '\n`;
          currentLine = w;
        }
      });
      if (currentLine) {
        const escaped = currentLine.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
        streamText += `(${escaped}) '\n`;
      }
    });
    streamText += 'ET';

    const streamLen = Buffer.byteLength(streamText, 'utf8');
    objects.push(`${contentObjNum} 0 obj\n<< /Length ${streamLen} >>\nstream\n${streamText}\nendstream\nendobj`);
    objects.push(`${fontObjNum} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj`);
  });

  let body = '%PDF-1.4\n';
  const offsets: number[] = [0];

  objects.forEach((obj) => {
    offsets.push(Buffer.byteLength(body, 'utf8'));
    body += obj + '\n';
  });

  const xrefOffset = Buffer.byteLength(body, 'utf8');
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    const offsetStr = String(offsets[i]).padStart(10, '0');
    xref += `${offsetStr} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(body + xref + trailer, 'utf8');
}

export function seedAllClinicalMaterials() {
  const totalPreCourseHours = CLINICAL_DISCIPLINES.length * 10;
  console.log(
    `🧬 Gerando materiais didáticos oficiais para ${CLINICAL_COURSE.shortTitle} (${CLINICAL_DISCIPLINES.length} disciplinas x 10h = ${totalPreCourseHours}h)...`
  );

  CLINICAL_DISCIPLINES.forEach((disc) => {
    const relDir = disc.localMaterialPath.replace(/^\/+/, '');
    const fullDirPath = path.join(publicRoot, relDir);
    if (!fs.existsSync(fullDirPath)) {
      fs.mkdirSync(fullDirPath, { recursive: true });
    }

    const discNum = String(disc.order).padStart(2, '0');
    const isSingleStage = disc.id === 'ac-disc-20';

    const pages = [
      {
        header: `Secao 1: Contextualizacao e Ementa Tecnica — ${disc.title}`,
        text: `${disc.summary} No Pre-Curso CAMPUS IA, esta unidade curricular possui carga horaria padronizada de 10 horas, preparando o estudante com fundamentos teoricos, terminologia tecnica e boas praticas laboratoriais antes ou em paralelo a formacao oficial da matriz CETAM.`,
      },
      {
        header: 'Secao 2: Competencias Profissionais e Procedimentos Operacionais (POP)',
        text: `Competencias centrais desta unidade: ${disc.competencies.join('; ')}. Todo procedimento laboratorial deve seguir Procedimentos Operacionais Padrao (POPs), respeitando as fases pre-analitica, analitica e pos-analitica, bem como rastreabilidade documental e normas sanitarias vigentes (RDC ANVISA e NR-32).`,
      },
      {
        header: isSingleStage
          ? 'Secao 3: Preparacao para Estagio Supervisionado — Etapa Unica (10h)'
          : 'Secao 3: Controle de Qualidade, Biosseguranca e Correlacao Clinica',
        text: isSingleStage
          ? 'Esta unidade da Etapa Unica (10 horas no pre-curso) consolida simulacoes de bancada, fluxo de triagem de amostras, biosseguranca e registros de controle de qualidade. Ressalta-se a distincao documental entre este componente preparatorio de 10h e o estagio curricular supervisionado presencial da matriz oficial CETAM.'
          : 'A seguranca do paciente e a confiabilidade diagnostica dependem de identificacao correta em dois passos, uso rigoroso de EPIs e EPCs, calibracao periodica de equipamentos, monitoramento de controles internos (CIQ / regras de Westgard) e sigilo profissional em conformidade com a LGPD.',
      },
    ];

    const courseBanner = `${CLINICAL_COURSE.title} (${totalPreCourseHours} HORAS)`;
    const pdfBuffer = generateValidPDF(`${disc.code}: ${disc.title}`, courseBanner, pages);

    const aulaPdfName = `apostila-aula-${discNum}.pdf`;
    fs.writeFileSync(path.join(fullDirPath, aulaPdfName), pdfBuffer);

    const slidesPages = pages.map((p, idx) => ({
      header: `LAMINA DIDATICA ${idx + 1}: ${p.header.toUpperCase()}`,
      text: `SINTESE TECNICA:\n${p.text}`,
    }));
    const slidesBuffer = generateValidPDF(`SLIDES ${disc.code}: ${disc.title}`, courseBanner, slidesPages);
    const slidesPdfName = `slides-aula-${discNum}.pdf`;
    fs.writeFileSync(path.join(fullDirPath, slidesPdfName), slidesBuffer);

    let txtContent = `# ${disc.code} — ${disc.title.toUpperCase()}\n`;
    txtContent += `# ${CLINICAL_COURSE.title} (${totalPreCourseHours} HORAS NO PRÉ-CURSO)\n`;
    txtContent += `# MÓDULO: ${disc.moduleTitle || `Módulo ${disc.moduleId}`} | CARGA HORÁRIA PRÉ-CURSO: ${disc.hours} HORAS\n`;
    txtContent += `# REFERÊNCIA DOCUMENTAL: Matriz Curricular CETAM (não confundir carga horária oficial com a carga de 10h por disciplina do pré-curso).\n\n`;
    pages.forEach((p, idx) => {
      txtContent += `--- Página ${idx + 1}: ${p.header}\n${p.text}\n\n`;
    });

    fs.writeFileSync(path.join(fullDirPath, 'material-estudo.txt'), txtContent, 'utf8');
    fs.writeFileSync(path.join(fullDirPath, `apostila-aula-${discNum}.txt`), txtContent, 'utf8');

    const readmeContent =
      `# ${disc.code} — ${disc.title}\n\n` +
      `${CLINICAL_COURSE.title}.\n` +
      `Módulo: ${disc.moduleTitle || `Módulo ${disc.moduleId}`} | Carga Horária Pré-Curso: 10 horas.\n` +
      `Total do Pré-Curso: ${CLINICAL_DISCIPLINES.length} unidades × 10h = ${totalPreCourseHours} horas.\n\n` +
      `### Arquivos disponíveis no diretório:\n` +
      `- \`video-aula-${discNum}.mp4\`: Vídeo expositivo da aula (em produção institucional)\n` +
      `- \`${slidesPdfName}\`: Lâminas de apresentação em PDF da aula\n` +
      `- \`${aulaPdfName}\`: Apostila didática em PDF da aula\n` +
      `- \`apostila-aula-${discNum}.txt\`: Versão textual da apostila da aula\n` +
      `- \`material-estudo.txt\`: Texto oficial para estudo e indexação semântica (Tutor IA RAG)\n`;
    fs.writeFileSync(path.join(fullDirPath, 'README.md'), readmeContent, 'utf8');
  });

  console.log(`🎉 Materiais didáticos de Análises Clínicas (${CLINICAL_DISCIPLINES.length} disciplinas) gerados com sucesso!`);
}

if (process.argv[1] && process.argv[1].includes('seed-clinical-materials')) {
  seedAllClinicalMaterials();
}
