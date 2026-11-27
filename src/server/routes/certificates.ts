import { Router, Request, Response } from 'express';
import { db } from '../db.ts';
import { AI_COURSE_ID, calculatePreCourseHours } from '../../db/seed-data.ts';
import { generateCertificatePDF } from '../certificate-generator.ts';

export const certificatesRouter = Router();

function getPublicBaseUrl(req: Request): string {
  const configuredUrl = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL;
  if (configuredUrl) return configuredUrl.replace(/\/+$/, '');

  const forwardedProto = req.headers['x-forwarded-proto'];
  const protocol = (Array.isArray(forwardedProto)
    ? forwardedProto[0]
    : forwardedProto?.split(',')[0]?.trim()) || req.protocol || 'http';
  const host = req.get('host') || 'localhost:3000';
  return `${protocol}://${host}`.replace(/\/+$/, '');
}

function getSessionToken(req: Request): string | undefined {
  return req.cookies?.lms_session;
}

function countValidApprovals(
  approvals: Array<{ disciplineId: string; approved: boolean; finalGrade?: number }>,
  allowedDisciplineIds: Set<string>
): number {
  return new Set(
    approvals
      .filter((approval) => {
        const grade = Number(approval.finalGrade);
        return (
          allowedDisciplineIds.has(approval.disciplineId) &&
          approval.approved === true &&
          Number.isFinite(grade) &&
          grade >= 7.0
        );
      })
      .map((a) => a.disciplineId)
  ).size;
}

/** 1. Verificação pública de autenticidade. */
certificatesRouter.get('/verify/:code', async (req: Request, res: Response) => {
  try {
    const code = String(req.params.code || '').trim();
    if (!code) {
      return res.status(400).json({ valid: false, error: 'Código de autenticidade não informado.' });
    }

    const cert = await db.verifyCertificate(code);
    if (!cert) {
      return res.status(404).json({
        valid: false,
        message: 'Código de autenticidade não localizado na base de registros acadêmicos.',
      });
    }

    return res.json({
      valid: cert.status === 'valido',
      certificate: {
        validationCode: cert.validationCode,
        userName: cert.userName,
        courseId: cert.courseId || AI_COURSE_ID,
        courseTitle: cert.courseTitle,
        totalHours: Number(cert.totalHours) || 200,
        completionDate: cert.completionDate,
        status: cert.status,
        issuedAt: cert.issuedAt,
      },
      institution: 'CAMPUS IA - Plataforma Educacional',
    });
  } catch (error: unknown) {
    console.error('[CERTIFICATES] Falha na verificação pública:', error);
    return res.status(500).json({ valid: false, error: 'Não foi possível verificar o certificado neste momento.' });
  }
});

/** 2. Consulta de certificado e elegibilidade do estudante autenticado por curso. */
certificatesRouter.get('/my', async (req: Request, res: Response) => {
  try {
    const token = getSessionToken(req);
    if (!token) return res.status(401).json({ error: 'Autenticação necessária.' });

    const user = await db.getSession(token);
    if (!user) return res.status(401).json({ error: 'Sessão inválida ou expirada.' });

    const rawCourseId = typeof req.query.courseId === 'string' && req.query.courseId.trim()
      ? req.query.courseId.trim()
      : AI_COURSE_ID;
    const courseId = db.resolveCourseIdSync(rawCourseId);

    const courseDetails = await db.getCourseDetails(courseId);
    if (!courseDetails) {
      return res.status(404).json({ error: 'Curso não localizado.' });
    }

    const [existingCert, approvals, allCertificates] = await Promise.all([
      db.getUserCertificate(user.id, courseId),
      db.getUserApprovals(user.id, courseId),
      db.getUserCertificates(user.id),
    ]);

    const allowedDiscIds = new Set(courseDetails.disciplines.map((d) => d.id));
    const approvedCount = countValidApprovals(approvals, allowedDiscIds);
    const totalDisciplinesCount = courseDetails.disciplines.length;
    const totalHours = calculatePreCourseHours(totalDisciplinesCount);
    const isEligible = totalDisciplinesCount > 0 && approvedCount >= totalDisciplinesCount;
    const displayCourseTitle =
      courseId === AI_COURSE_ID
        ? 'Pré-Curso de Inteligência Artificial'
        : courseDetails.course.title;

    return res.json({
      courseId,
      hasCertificate: Boolean(existingCert),
      certificate: existingCert || null,
      allCertificates,
      eligible: isEligible,
      approvedDisciplinesCount: approvedCount,
      totalDisciplinesCount,
      courseTitle: displayCourseTitle,
      totalHours,
      studentName: user.name,
      registrationNumber: user.registration_number,
      requirements: [
        `Carga horária total do pré-curso de ${totalHours} horas (${totalDisciplinesCount} disciplinas × 10h) distribuída em ${courseDetails.modules.length} módulos`,
        `Aprovação nos ${totalDisciplinesCount} componentes curriculares com nota mínima 7,0`,
        'Cumprimento das etapas de aprendizagem e avaliações finais registradas no servidor',
      ],
    });
  } catch (error: unknown) {
    console.error('[CERTIFICATES] Falha ao consultar certificado do aluno:', error);
    return res.status(500).json({ error: 'Não foi possível consultar os dados do certificado.' });
  }
});

/** 3. Emissão do certificado independente por curso após validação acadêmica no backend. */
certificatesRouter.post('/issue', async (req: Request, res: Response) => {
  try {
    const token = getSessionToken(req);
    if (!token) return res.status(401).json({ error: 'Autenticação necessária para emitir o certificado.' });

    const user = await db.getSession(token);
    if (!user) return res.status(401).json({ error: 'Sessão inválida ou expirada.' });

    const rawCourseId =
      (typeof req.body?.courseId === 'string' && req.body.courseId.trim()) ||
      (typeof req.query.courseId === 'string' && req.query.courseId.trim()) ||
      AI_COURSE_ID;
    const courseId = db.resolveCourseIdSync(rawCourseId);

    const result = await db.issueCertificate(user.id, courseId);
    if (!result.success || !result.certificate) {
      return res.status(400).json({
        success: false,
        error: result.reason || 'Requisitos acadêmicos incompletos para emissão do certificado.',
      });
    }

    return res.json({
      success: true,
      certificate: result.certificate,
      message: 'Certificado emitido e registrado com sucesso!',
    });
  } catch (error: unknown) {
    console.error('[CERTIFICATES] Falha ao emitir certificado:', error);
    return res.status(500).json({ error: 'Não foi possível emitir o certificado neste momento.' });
  }
});

/** 4. Download do PDF: proprietário ou equipe autorizada. */
certificatesRouter.get('/download/:code', async (req: Request, res: Response) => {
  try {
    const token = getSessionToken(req);
    if (!token) return res.status(401).json({ error: 'Autenticação necessária para acessar o documento.' });

    const user = await db.getSession(token);
    if (!user) return res.status(401).json({ error: 'Sessão inválida ou expirada.' });

    const code = String(req.params.code || '').trim();
    if (!code) return res.status(400).json({ error: 'Código de certificado não fornecido.' });

    const cert = await db.verifyCertificate(code);
    if (!cert) return res.status(404).json({ error: 'Certificado não localizado na base de registros acadêmicos.' });

    const isOwner = cert.userId === user.id;
    const isStaff = user.role === 'professor' || user.role === 'administrador';
    if (!isOwner && !isStaff) {
      return res.status(403).json({ error: 'Acesso negado: você não tem permissão para acessar este certificado.' });
    }

    const certStudent = await db.findUserById(cert.userId);
    if (!certStudent) return res.status(404).json({ error: 'Estudante vinculado ao certificado não localizado.' });

    const courseDetails = await db.getCourseDetails(cert.courseId || AI_COURSE_ID);
    const dynamicHours = Number(cert.totalHours) || courseDetails?.totalHours || 200;

    const pdfBuffer = await generateCertificatePDF({
      certificate: { ...cert, totalHours: dynamicHours },
      studentRegistrationNumber: certStudent.registration_number,
      baseUrl: getPublicBaseUrl(req),
    });

    const safeCode = cert.validationCode.replace(/[^a-zA-Z0-9_-]/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Certificado-CAMPUS-IA-${safeCode}.pdf"`);
    res.setHeader('Content-Length', String(pdfBuffer.length));
    res.setHeader('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(pdfBuffer);
  } catch (error: unknown) {
    console.error('[CERTIFICATES] Falha ao gerar/baixar PDF:', error);
    return res.status(500).json({ error: 'Não foi possível gerar o PDF do certificado neste momento.' });
  }
});
