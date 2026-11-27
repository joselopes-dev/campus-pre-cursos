import { Router, Request, Response, NextFunction } from 'express';
import { computeAcademicProgressSummary, db } from '../db.ts';
import { AI_COURSE_ID } from '../../db/seed-data.ts';
import { User } from '../../types/index.ts';

export const progressRouter = Router();

// Middleware de autenticação obrigatória
async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies['lms_session'];
  if (!token) {
    return res.status(401).json({ error: 'Acesso não autorizado: faça login para acessar seu progresso.' });
  }
  const user = await db.getSession(token);
  if (!user) {
    return res.status(401).json({ error: 'Sessão expirada ou inválida.' });
  }
  (req as any).user = user;
  next();
}

progressRouter.use(requireAuth);

// ==============================================================
// 1. VISÃO GERAL DO PROGRESSO DO ALUNO AUTENTICADO (ISOLADO POR CURSO)
// ==============================================================
progressRouter.get('/', async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const rawCourseId = typeof req.query.courseId === 'string' && req.query.courseId.trim()
      ? req.query.courseId.trim()
      : AI_COURSE_ID;
    const courseId = db.resolveCourseIdSync(rawCourseId);

    const [progressList, approvals] = await Promise.all([
      db.getUserProgress(user.id, courseId),
      db.getUserApprovals(user.id, courseId),
    ]);

    const summary = computeAcademicProgressSummary(progressList, approvals, courseId);

    return res.json({
      ...summary,
      rawProgress: progressList,
      approvals,
    });
  } catch (error: any) {
    return res.status(error.status || 500).json({ error: error.message });
  }
});

// ==============================================================
// 2. CONCLUIR ETAPA DA AULA (COM VERIFICAÇÃO RÍGIDA DE DEPENDÊNCIA)
// ==============================================================
progressRouter.post('/step', async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { disciplineId, lessonId, stepNumber } = req.body;

    if (!disciplineId || !lessonId || !stepNumber) {
      return res.status(400).json({ error: 'Parâmetros obrigatórios ausentes: disciplineId, lessonId, stepNumber.' });
    }

    const stepNum = Number(stepNumber);
    const result = await db.completeStep(user.id, disciplineId, lessonId, stepNum);

    if (!result.success) {
      return res.status(403).json(result);
    }

    await db.logAudit(user.id, 'COMPLETE_STEP', 'progress', req.ip, { disciplineId, lessonId, stepNumber: stepNum });

    return res.json(result);
  } catch (error: any) {
    return res.status(error.status || 500).json({ error: error.message });
  }
});

// ==============================================================
// 3. SUBMETER TESTE DE FIXAÇÃO POR AULA (CORREÇÃO NO SERVIDOR)
// ==============================================================
progressRouter.post('/quiz', async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { disciplineId, lessonId, answers } = req.body;

    if (!disciplineId || !lessonId || !Array.isArray(answers)) {
      return res.status(400).json({ error: 'Parâmetros obrigatórios ausentes: disciplineId, lessonId, answers.' });
    }

    const grading = await db.gradeQuiz(user.id, disciplineId, lessonId, answers);

    await db.logAudit(user.id, 'SUBMIT_QUIZ', 'quiz', req.ip, {
      disciplineId,
      lessonId,
      score: grading.score,
      passed: grading.passed,
    });

    return res.json({
      score: grading.score,
      passed: grading.passed,
      minRequiredScore: 7.0,
      feedback: grading.passed
        ? `Parabéns! Você atingiu a nota ${grading.score.toFixed(1)} e liberou a próxima etapa.`
        : `Nota ${grading.score.toFixed(1)} insuficiente (mínimo exigido: 7.0). Revise o material didático e tente novamente.`,
      explanation: grading.explanation,
    });
  } catch (error: any) {
    return res.status(error.status || 500).json({ error: error.message });
  }
});

// ==============================================================
// 4. OBTER QUESTÕES DA AVALIAÇÃO FINAL DO COMPONENTE (10 QUESTÕES)
// ==============================================================
progressRouter.get('/final-exam/:disciplineId', async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { disciplineId } = req.params;

    const lessons = db.getDisciplineLessonsDynamic(disciplineId);
    if (lessons.length === 0) {
      return res.status(404).json({ error: 'Componente curricular não localizado.' });
    }

    const disc = db.findDiscipline(disciplineId);
    const progressList = await db.getUserProgress(user.id, disc?.courseId);

    const allLessonsCompleted = lessons.every((l) =>
      Boolean(progressList.find((p) => p.lessonId === l.id && p.stepNumber === 5 && p.completed))
    );

    if (!allLessonsCompleted) {
      return res.status(403).json({
        error: 'Pré-requisitos pendentes: A Avaliação Final de 10 Questões só é liberada após a conclusão integral de todas as aulas desta disciplina.',
        unlocked: false,
      });
    }

    const questions = await db.getDisciplineFinalExamQuestions(disciplineId);
    const approval = await db.getDisciplineApproval(user.id, disciplineId);

    return res.json({
      unlocked: true,
      disciplineId,
      courseId: disc?.courseId || AI_COURSE_ID,
      totalQuestions: questions.length,
      passingScore: 7.0,
      approval,
      questions,
    });
  } catch (error: any) {
    return res.status(error.status || 500).json({ error: error.message });
  }
});

// ==============================================================
// 5. SUBMETER AVALIAÇÃO FINAL DO COMPONENTE (CORREÇÃO NO SERVIDOR)
// ==============================================================
progressRouter.post('/final-exam/:disciplineId', async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { disciplineId } = req.params;
    const { answers } = req.body;

    if (!Array.isArray(answers) || answers.length !== 10) {
      return res.status(400).json({ error: 'A avaliação final exige exatamente 10 respostas preenchidas.' });
    }

    const result = await db.gradeFinalExam(user.id, disciplineId, answers);
    return res.json(result);
  } catch (error: any) {
    return res.status(error.status || 500).json({ error: error.message });
  }
});
