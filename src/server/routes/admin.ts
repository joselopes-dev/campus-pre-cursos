import { Router, Request, Response, NextFunction } from 'express';
import { db } from '../db.ts';
import { AI_COURSE_ID, PRE_COURSE_DISCIPLINE_HOURS } from '../../db/seed-data.ts';
import { User } from '../../types/index.ts';

export const adminRouter = Router();

/**
 * Middleware estrito de controle de acesso (RBAC):
 * Garante que apenas usuários com papel 'professor' ou 'administrador' acessem os recursos.
 * Alunos que tentarem acessar receberão HTTP 403 Forbidden.
 */
async function requireStaffRole(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies['lms_session'];
    if (!token) {
      return res.status(401).json({ error: 'Acesso não autorizado: autenticação obrigatória.' });
    }

    const user = await db.getSession(token);
    if (!user) {
      return res.status(401).json({ error: 'Sessão inválida ou expirada.' });
    }

    if (user.role !== 'professor' && user.role !== 'administrador') {
      return res.status(403).json({
        error: 'Acesso negado: este módulo administrativo é estritamente restrito a professores e administradores institucionais.',
        role: user.role,
      });
    }

    (req as any).user = user;
    next();
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}

// Aplica o middleware a todas as rotas administrativas
adminRouter.use(requireStaffRole);

/**
 * 1. Listagem de estudantes cadastrados com progresso consolidado por curso
 */
adminRouter.get('/students', async (req: Request, res: Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' && req.query.courseId.trim()
      ? req.query.courseId.trim()
      : AI_COURSE_ID;
    const students = await db.listAllStudents(courseId);
    return res.json({
      courseId: db.resolveCourseIdSync(courseId),
      students,
      total: students.length,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * 2. Prontuário acadêmico detalhado de um estudante específico por curso
 */
adminRouter.get('/students/:id/academic-record', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ error: 'ID do estudante não informado.' });
    }

    const courseId = typeof req.query.courseId === 'string' && req.query.courseId.trim()
      ? req.query.courseId.trim()
      : AI_COURSE_ID;

    const record = await db.getStudentDetailedAcademicRecord(id, courseId);
    if (!record) {
      return res.status(404).json({ error: 'Estudante não localizado na base de registros acadêmicos.' });
    }

    return res.json(record);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * 3. Consulta de certificados emitidos na instituição (filtrável por curso)
 */
adminRouter.get('/certificates', async (req: Request, res: Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' && req.query.courseId.trim() && req.query.courseId !== 'all'
      ? req.query.courseId.trim()
      : undefined;
    const certificates = await db.listAllCertificates(courseId);
    return res.json({
      courseId: courseId || 'all',
      certificates,
      total: certificates.length,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * 4. Gestão Multi-Cursos: Listar todos os cursos (inclusive inativos) com carga horária calculada
 */
adminRouter.get('/courses', async (_req: Request, res: Response) => {
  try {
    const courses = await db.listCoursesWithMetrics(undefined, true);
    return res.json({
      courses,
      total: courses.length,
      disciplineHoursRule: PRE_COURSE_DISCIPLINE_HOURS,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * 5. Criar novo pré-curso na plataforma (estrutura extensível)
 */
adminRouter.post('/courses', async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { title, shortTitle, badge, description, accentColor, officialMatrixReference } = req.body || {};

    if (!title || typeof title !== 'string' || title.trim().length < 3) {
      return res.status(400).json({ error: 'Informe o nome completo do curso (mínimo 3 caracteres).' });
    }
    if (!shortTitle || typeof shortTitle !== 'string' || shortTitle.trim().length < 2) {
      return res.status(400).json({ error: 'Informe o nome curto do curso para exibição no card.' });
    }
    if (!description || typeof description !== 'string' || description.trim().length < 10) {
      return res.status(400).json({ error: 'Informe uma descrição resumida do curso (mínimo 10 caracteres).' });
    }

    const created = await db.createCourse({
      title,
      shortTitle,
      badge,
      description,
      accentColor,
      officialMatrixReference,
    });

    await db.logAudit(user.id, 'COURSE_CREATED', `course:${created.id}`, req.ip, { title: created.title });

    return res.status(201).json({
      success: true,
      course: created,
      message: 'Pré-curso criado com sucesso. Cada disciplina cadastrada terá automaticamente 10 horas.',
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * 6. Editar metadados ou status de ativação de um curso
 */
adminRouter.put('/courses/:courseId', async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { courseId } = req.params;
    const updated = await db.updateCourse(courseId, req.body || {});
    if (!updated) {
      return res.status(404).json({ error: 'Curso não localizado.' });
    }

    await db.logAudit(user.id, 'COURSE_UPDATED', `course:${updated.id}`, req.ip, { title: updated.title });

    return res.json({
      success: true,
      course: updated,
      message: 'Curso atualizado com sucesso.',
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * 7. Adicionar módulo a um curso
 */
adminRouter.post('/courses/:courseId/modules', async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { courseId } = req.params;
    const { title, subtitle, description, isSingleStage } = req.body || {};

    if (!title || typeof title !== 'string' || title.trim().length < 2) {
      return res.status(400).json({ error: 'Informe o título do módulo.' });
    }

    const created = await db.addCourseModule(courseId, { title, subtitle, description, isSingleStage });
    if (!created) {
      return res.status(404).json({ error: 'Curso não localizado.' });
    }

    await db.logAudit(user.id, 'MODULE_CREATED', `course:${courseId}:module:${created.id}`, req.ip, { title: created.title });

    return res.status(201).json({
      success: true,
      module: created,
      message: 'Módulo adicionado ao curso com sucesso.',
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * 8. Adicionar disciplina ao curso (carga horária automaticamente configurada como 10h)
 */
adminRouter.post('/courses/:courseId/disciplines', async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { courseId } = req.params;
    const { moduleId, code, title, summary, competencies } = req.body || {};

    if (!code || typeof code !== 'string' || code.trim().length < 2) {
      return res.status(400).json({ error: 'Informe o código da disciplina (ex.: AC-113).' });
    }
    if (!title || typeof title !== 'string' || title.trim().length < 3) {
      return res.status(400).json({ error: 'Informe o nome da disciplina.' });
    }
    if (!summary || typeof summary !== 'string' || summary.trim().length < 5) {
      return res.status(400).json({ error: 'Informe a ementa/resumo da disciplina.' });
    }

    const created = await db.addCourseDiscipline(courseId, {
      moduleId: Number(moduleId) || 1,
      code,
      title,
      summary,
      competencies: Array.isArray(competencies) ? competencies : undefined,
    });

    if (!created) {
      return res.status(404).json({ error: 'Curso não localizado.' });
    }

    const updatedCourse = await db.getCourseDetails(courseId);
    await db.logAudit(user.id, 'DISCIPLINE_CREATED', `discipline:${created.id}`, req.ip, {
      courseId,
      code: created.code,
      hours: created.hours,
      newTotalHours: updatedCourse?.totalHours,
    });

    return res.status(201).json({
      success: true,
      discipline: created,
      courseTotalHours: updatedCourse?.totalHours,
      courseTotalDisciplines: updatedCourse?.disciplines.length,
      message: `Disciplina "${created.title}" cadastrada com ${PRE_COURSE_DISCIPLINE_HOURS}h automáticas.`,
    });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

/**
 * 9. Listar e vincular professores a um curso
 */
adminRouter.get('/courses/:courseId/teachers', async (req: Request, res: Response) => {
  try {
    const teachers = await db.listCourseTeachers(req.params.courseId);
    return res.json({ teachers });
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});

adminRouter.post('/courses/:courseId/teachers', async (req: Request, res: Response) => {
  try {
    const user: User = (req as any).user;
    const { emailOrUserId, email } = req.body || {};
    const target = String(emailOrUserId || email || '').trim();
    if (!target) {
      return res.status(400).json({ error: 'Informe o e-mail ou ID do professor.' });
    }

    const result = await db.assignTeacherToCourse(req.params.courseId, target);
    if (!result.success) {
      return res.status(400).json(result);
    }

    await db.logAudit(user.id, 'TEACHER_ASSIGNED', `course:${req.params.courseId}`, req.ip, {
      teacherEmail: result.teacher?.email,
    });

    return res.json(result);
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
});
