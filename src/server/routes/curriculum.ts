import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import {
  AI_COURSE_ID,
  PRE_COURSE_DISCIPLINE_HOURS,
  calculatePreCourseHours,
  findDisciplineByIdOrSlug,
} from '../../db/seed-data.ts';
import { getDisciplineQuiz } from '../../db/fixation-quizzes.ts';
import { db } from '../db.ts';
import { Discipline } from '../../types/index.ts';

export const curriculumRouter = Router();

// Helper para resolução flexível por ID (disc-01 / ac-disc-01), código (INF-101 / AC-101) ou pasta
function resolveDiscipline(idOrSlug: string): Discipline | undefined {
  if (!idOrSlug) return undefined;
  return db.findDiscipline(idOrSlug) || findDisciplineByIdOrSlug(idOrSlug);
}

// Listar todos os cursos ativos com carga horária calculada automaticamente (N × 10h) e progresso individual opcional
curriculumRouter.get('/courses', async (req: Request, res: Response) => {
  try {
    const token = req.cookies?.['lms_session'];
    const user = token ? await db.getSession(token) : null;
    const includeInactive = req.query.includeInactive === 'true' && (user?.role === 'administrador' || user?.role === 'professor');
    const courses = await db.listCoursesWithMetrics(user?.id, includeInactive);
    return res.json({
      count: courses.length,
      disciplineHoursRule: PRE_COURSE_DISCIPLINE_HOURS,
      courses,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Erro ao listar cursos.' });
  }
});

// Detalhes completos de um curso específico (módulos, disciplinas e carga horária calculada)
curriculumRouter.get('/courses/:courseId', async (req: Request, res: Response) => {
  try {
    const details = await db.getCourseDetails(req.params.courseId);
    if (!details) {
      return res.status(404).json({ error: 'Curso não localizado na plataforma.' });
    }
    return res.json(details);
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Erro ao carregar detalhes do curso.' });
  }
});

// Listar Módulos Acadêmicos (filtrável por ?courseId=, padrão 'curso-ia')
curriculumRouter.get('/modules', async (req: Request, res: Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' && req.query.courseId.trim()
      ? req.query.courseId.trim()
      : AI_COURSE_ID;

    const details = await db.getCourseDetails(courseId);
    if (!details) {
      return res.status(404).json({ error: 'Curso não localizado.' });
    }

    const byModule: Record<number, number> = {};
    for (const mod of details.modules) {
      byModule[mod.id] = mod.total_hours;
    }

    return res.json({
      course: details.course,
      modules: details.modules,
      totalHours: details.totalHours,
      modulesBreakdown: {
        modulo1: byModule[1] ?? 0,
        modulo2: byModule[2] ?? 0,
        modulo3: byModule[3] ?? 0,
        sum: details.totalHours,
        byModule,
      },
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Erro ao listar módulos.' });
  }
});

// Listar Componentes Curriculares em ordem oficial (filtrável por ?courseId=, padrão 'curso-ia')
curriculumRouter.get('/disciplines', async (req: Request, res: Response) => {
  try {
    const rawCourseId = typeof req.query.courseId === 'string' ? req.query.courseId.trim() : AI_COURSE_ID;

    if (rawCourseId === 'all') {
      const all = db.getAllDisciplines();
      return res.json({
        courseId: 'all',
        count: all.length,
        totalHours: calculatePreCourseHours(all.length),
        disciplineHours: PRE_COURSE_DISCIPLINE_HOURS,
        disciplines: all,
      });
    }

    const details = await db.getCourseDetails(rawCourseId || AI_COURSE_ID);
    if (!details) {
      return res.status(404).json({ error: 'Curso não localizado.' });
    }

    return res.json({
      courseId: details.course.id,
      count: details.disciplines.length,
      totalHours: details.totalHours,
      disciplineHours: PRE_COURSE_DISCIPLINE_HOURS,
      disciplines: details.disciplines,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Erro ao listar disciplinas.' });
  }
});

// Detalhes de um Componente Curricular específico
curriculumRouter.get('/disciplines/:id', async (req: Request, res: Response) => {
  const discipline = resolveDiscipline(req.params.id);
  if (!discipline) {
    return res.status(404).json({ error: 'Componente curricular não localizado.' });
  }

  const lessons = db.getDisciplineLessonsDynamic(discipline.id);
  const courseDetails = await db.getCourseDetails(discipline.courseId || AI_COURSE_ID);

  // Retorna detalhes protegendo gabaritos
  return res.json({
    discipline,
    lessons,
    module: courseDetails?.modules.find((m) => m.id === discipline.moduleId),
    course: courseDetails?.course,
  });
});

// Aulas de um Componente Curricular
curriculumRouter.get('/disciplines/:id/lessons', (req: Request, res: Response) => {
  const discipline = resolveDiscipline(req.params.id);
  if (!discipline) {
    return res.status(404).json({ error: 'Componente curricular não localizado.' });
  }

  const lessons = db.getDisciplineLessonsDynamic(discipline.id);
  return res.json({ lessons });
});

// ==============================================================
// ARQUIVOS INDIVIDUAIS DA DISCIPLINA (ACERVO FÍSICO LOCAL)
// ==============================================================
curriculumRouter.get('/disciplines/:id/files', (req: Request, res: Response) => {
  const discipline = resolveDiscipline(req.params.id);
  if (!discipline) {
    return res.status(404).json({ error: 'Componente curricular não localizado.' });
  }

  const folderPath = path.resolve(process.cwd(), 'public' + discipline.localMaterialPath);
  if (!fs.existsSync(folderPath)) {
    return res.json({
      disciplineId: discipline.id,
      disciplineCode: discipline.code,
      disciplineTitle: discipline.title,
      files: [],
    });
  }

  try {
    const fileNames = fs.readdirSync(folderPath);
    const files = fileNames
      .filter((name) => !name.startsWith('.'))
      .map((name) => {
        const fullFilePath = path.join(folderPath, name);
        const stats = fs.statSync(fullFilePath);
        const ext = path.extname(name).toLowerCase();

        let type: 'pdf' | 'text' | 'markdown' | 'video' = 'text';
        if (ext === '.pdf') type = 'pdf';
        else if (ext === '.md') type = 'markdown';
        else if (ext === '.txt') type = 'text';
        else if (ext === '.mp4' || ext === '.webm' || ext === '.mov' || ext === '.mkv') type = 'video';

        // Título amigável e descrição pedagógica
        let label = name;
        let description = 'Arquivo técnico disponível no acervo acadêmico.';

        if (ext === '.mp4' || ext === '.webm' || ext === '.mov' || ext === '.mkv') {
          label = `Vídeo-Aula (${name})`;
          description = 'Arquivo de vídeo oficial da aula para reprodução multimídia direta.';
        } else if (name.startsWith('slides-') && ext === '.pdf') {
          label = `Slides de Apresentação (${name.replace('.pdf', '')} — PDF)`;
          description = 'Lâminas conceituais, diagramas de fluxo e esquemas visuais da aula.';
        } else if ((name.startsWith('apostila-aula-') || name.startsWith('apostila-d')) && ext === '.pdf') {
          label = `Apostila Didática da Aula (${name.replace('.pdf', '')} — PDF)`;
          description = 'Fundamentação teórica, protocolos e exercícios práticos da aula.';
        } else if ((name.startsWith('apostila-aula-') || name.startsWith('apostila-d')) && ext === '.txt') {
          label = `Apostila em Texto Integral (${name.replace('.txt', '')} — TXT)`;
          description = 'Versão textual pura formatada para leitura direta no navegador e acessibilidade.';
        } else if (name.startsWith('apostila-') && ext === '.pdf') {
          label = `Livro Técnico Completo da Disciplina (${discipline.code} — PDF)`;
          description = `Compêndio pedagógico integral com todas as seções e bibliografia de ${discipline.title}.`;
        } else if (name.startsWith('material-estudo') && ext === '.txt') {
          label = 'Material Oficial de Estudo (TXT)';
          description = 'Anotações conceituais estruturadas, objetivos pedagógicos e resumo temático da disciplina.';
        } else if (name === 'README.md') {
          label = 'Ementa & Plano de Ensino Oficial (Markdown)';
          description = 'Diretrizes curriculares, competências técnicas e plano instrucional.';
        }

        const formattedSize =
          stats.size > 1024 * 1024
            ? `${(stats.size / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.round(stats.size / 1024)} KB`;

        return {
          name,
          url: `${discipline.localMaterialPath}/${name}`,
          downloadUrl: `/api/v1/curriculum/disciplines/${discipline.id}/download?filename=${encodeURIComponent(name)}`,
          size: stats.size,
          formattedSize,
          type,
          label,
          description,
        };
      })
      .sort((a, b) => {
        const getWeight = (file: { name: string; type: string }) => {
          if (file.type === 'video') return 0;
          if (file.name.startsWith('slides-')) return 1;
          if ((file.name.startsWith('apostila-aula-') || file.name.startsWith('apostila-d')) && file.name.endsWith('.pdf')) return 2;
          if ((file.name.startsWith('apostila-aula-') || file.name.startsWith('apostila-d')) && file.name.endsWith('.txt')) return 3;
          if (file.name.startsWith('apostila-') && file.name.endsWith('.pdf')) return 4;
          if (file.name.startsWith('material-estudo')) return 5;
          return 6;
        };

        const weightA = getWeight(a);
        const weightB = getWeight(b);
        if (weightA !== weightB) return weightA - weightB;
        return a.name.localeCompare(b.name);
      });

    return res.json({
      disciplineId: discipline.id,
      disciplineCode: discipline.code,
      disciplineTitle: discipline.title,
      localMaterialPath: discipline.localMaterialPath,
      totalFiles: files.length,
      files,
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Erro ao inspecionar arquivos da disciplina: ' + err.message });
  }
});

// ==============================================================
// DOWNLOAD DIRETO DE ARQUIVO DA DISCIPLINA
// ==============================================================
curriculumRouter.get('/disciplines/:id/download', (req: Request, res: Response) => {
  const discipline = resolveDiscipline(req.params.id);
  if (!discipline) {
    return res.status(404).json({ error: 'Componente curricular não localizado.' });
  }

  const rawFilename = (req.query.filename || req.query.file) as string;
  if (!rawFilename) {
    return res.status(400).json({ error: 'Parâmetro filename obrigatório.' });
  }

  // Prevenção de Path Traversal
  const safeFilename = path.basename(rawFilename);
  const folderPath = path.resolve(process.cwd(), 'public' + discipline.localMaterialPath);
  const fullFilePath = path.join(folderPath, safeFilename);

  if (!fullFilePath.startsWith(folderPath) || !fs.existsSync(fullFilePath)) {
    return res.status(404).json({ error: `Arquivo '${safeFilename}' não encontrado no acervo da disciplina.` });
  }

  return res.download(fullFilePath, safeFilename, (err) => {
    if (err && !res.headersSent) {
      res.status(500).json({ error: 'Erro ao transferir arquivo: ' + err.message });
    }
  });
});

// ==============================================================
// LEITURA DO CONTEÚDO DE ARQUIVO TEXTUAL/MARKDOWN DA DISCIPLINA
// ==============================================================
curriculumRouter.get('/disciplines/:id/file-content', (req: Request, res: Response) => {
  const discipline = resolveDiscipline(req.params.id);
  if (!discipline) {
    return res.status(404).json({ error: 'Componente curricular não localizado.' });
  }

  const rawFilename = req.query.filename as string;
  if (!rawFilename) {
    return res.status(400).json({ error: 'Parâmetro filename obrigatório.' });
  }

  const safeFilename = path.basename(rawFilename);
  const folderPath = path.resolve(process.cwd(), 'public' + discipline.localMaterialPath);
  const fullFilePath = path.join(folderPath, safeFilename);

  if (!fullFilePath.startsWith(folderPath) || !fs.existsSync(fullFilePath)) {
    return res.status(404).json({ error: 'Arquivo não encontrado no acervo da disciplina.' });
  }

  const ext = path.extname(safeFilename).toLowerCase();
  const fileUrl = `${discipline.localMaterialPath}/${safeFilename}`;

  if (ext === '.pdf') {
    return res.json({
      filename: safeFilename,
      url: fileUrl,
      type: 'pdf',
      isBinary: true,
    });
  }

  try {
    const content = fs.readFileSync(fullFilePath, 'utf8');
    const lines = content.split('\n');
    return res.json({
      filename: safeFilename,
      url: fileUrl,
      type: ext === '.md' ? 'markdown' : 'text',
      content,
      linesCount: lines.length,
      charactersCount: content.length,
    });
  } catch (err: any) {
    return res.status(500).json({ error: 'Erro ao ler arquivo: ' + err.message });
  }
});

// ==============================================================
// QUESTÕES DE FIXAÇÃO PERSONALIZADAS PARA QUALQUER AULA/CURSO
// ==============================================================
curriculumRouter.get('/disciplines/:id/lessons/:lessonId/quiz', (req: Request, res: Response) => {
  const discipline = resolveDiscipline(req.params.id);
  if (!discipline) {
    return res.status(404).json({ error: 'Componente curricular não localizado.' });
  }

  const lessons = db.getDisciplineLessonsDynamic(discipline.id);
  const currentLesson = lessons.find((l) => l.id === req.params.lessonId) || lessons[0];

  const questions = getLessonQuizQuestions(discipline, currentLesson);

  return res.json({
    disciplineId: discipline.id,
    courseId: discipline.courseId || AI_COURSE_ID,
    lessonId: currentLesson.id,
    lessonTitle: currentLesson.title,
    questions,
  });
});

function getLessonQuizQuestions(discipline: Discipline, lesson: any) {
  const quiz = getDisciplineQuiz(discipline?.id) || getDisciplineQuiz(discipline?.code) || getDisciplineQuiz(lesson?.id);
  if (quiz && quiz.questions && quiz.questions.length > 0) {
    return quiz.questions;
  }

  const isClinical = (discipline.courseId || AI_COURSE_ID) === 'curso-analises-clinicas';

  return [
    {
      question: `1. No contexto do componente ${discipline.title}, qual é o princípio orientador fundamental da organização modular e estruturada?`,
      options: isClinical
        ? [
            'Garantir padronização via POPs, biossegurança, rastreabilidade da amostra e confiabilidade analítica.',
            'Eliminar a necessidade de validação, identificação de amostras e controles internos.',
            'Substituir normas técnicas por procedimentos improvisados sem registro.',
          ]
        : [
            'Garantir desacoplamento dos módulos, reprodutibilidade técnica e manutenção escalável dos modelos.',
            'Eliminar a necessidade de validação e testes dos dados.',
            'Tornar o pipeline dependente estritamente de uma única ferramenta proprietária.',
          ],
    },
    {
      question: `2. Considerando as competências técnicas da ${lesson?.title || discipline.title}, qual a diretriz mandatória de segurança e integridade operacional?`,
      options: isClinical
        ? [
            'Seguir rigorosamente EPIs, NR-32, controle interno da qualidade e sigilo ético dos dados do paciente.',
            'Expor resultados clínicos e dados sensíveis de pacientes em ambientes não autorizados.',
            'Descartar materiais biológicos sem segregação em lixo comum.',
          ]
        : [
            'Executar todas as chamadas críticas no servidor com tratamento rigoroso de exceções e credenciais protegidas.',
            'Expor credenciais de banco e chaves de APIs no cliente frontend.',
            'Permitir que agentes de IA alterem estados do sistema sem controle de acesso.',
          ],
    },
    {
      question: `3. Por que a verificação de requisitos e progressão acadêmica é implementada no backend da plataforma CAMPUS IA?`,
      options: [
        'Para assegurar a integridade do percurso formativo e impedir bypass de etapas no cliente.',
        'Apenas para aumentar a latência de rede nas requisições HTTP.',
        'Porque os navegadores não suportam verificação condicional de regras.',
      ],
    },
  ];
}
