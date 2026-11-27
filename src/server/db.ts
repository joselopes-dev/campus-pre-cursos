import pg from 'pg';
import crypto from 'crypto';
import {
  COURSES,
  ALL_MODULES,
  ALL_DISCIPLINES,
  AI_COURSE_ID,
  PRE_COURSE_DISCIPLINE_HOURS,
  calculatePreCourseHours,
  getDisciplineLessons,
} from '../db/seed-data.ts';
import { getDisciplineQuiz, getCombinedFixationQuizzes } from '../db/fixation-quizzes.ts';
import { INITIAL_ACADEMIC_WORKS, CLINICAL_ACADEMIC_WORKS } from '../db/academic-works-seed.ts';
import {
  Course,
  Module,
  Discipline,
  User,
  UserRole,
  ExternalIdentity,
  StudentProgress,
  Certificate,
  ChatMessage,
  DisciplineApproval,
  VocationalSession,
  VocationalMessage,
  VocationalDiagnosis,
  AcademicWork,
  FinalExamQuestion,
} from '../types/index.ts';

// Detecção do ambiente de execução Render.com
// No Render, as variáveis RENDER=true e RENDER_SERVICE_ID são injetadas nativamente pela plataforma.
const isRenderEnvironment = Boolean(
  process.env.RENDER === 'true' ||
  Boolean(process.env.RENDER_SERVICE_ID) ||
  process.env.IS_RENDER === 'true' ||
  process.env.FORCE_DB_CONNECT === 'true'
);

// Conexão com o banco de dados PostgreSQL: Ativada EXCLUSIVAMENTE quando executado no Render
const connectionString = process.env.DATABASE_URL;
const isProduction = process.env.NODE_ENV === 'production';
const requiresSsl = Boolean(
  isProduction ||
  connectionString?.includes('render.com') ||
  connectionString?.includes('sslmode=require')
);

let pgPool: pg.Pool | null = null;
let isPostgresConnected = false;
let connectionError: string | null = null;

// Inicializa o pool PostgreSQL EXCLUSIVAMENTE no Render
if (isRenderEnvironment) {
  if (connectionString && !connectionString.includes('localhost:5432/lms_ia')) {
    try {
      console.log('🚀 [DB] Ambiente Render detectado (RENDER=true). Inicializando conexão com PostgreSQL...');
      pgPool = new pg.Pool({
        connectionString,
        ssl: requiresSsl ? { rejectUnauthorized: false } : false,
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 10000,
        keepAlive: true,
      });

      pgPool.on('error', (error) => {
        connectionError = error.message;
        isPostgresConnected = false;
        console.error('⚠️ [DB] Erro inesperado no pool PostgreSQL:', error.message);
      });

      // Verificação inicial assíncrona: não bloqueia nem impede consultas subsequentes.
      void pgPool.query('SELECT 1')
        .then(() => {
          connectionError = null;
          isPostgresConnected = true;
          console.log('✅ [DB] PostgreSQL do Render conectado.');
        })
        .catch((error: Error) => {
          connectionError = error.message;
          isPostgresConnected = false;
          console.error('⚠️ [DB] Falha na conexão inicial:', error.message);
        });
    } catch (err: any) {
      connectionError = err.message;
      console.warn('⚠️ [DB] Falha ao instanciar Pool PostgreSQL no Render:', err.message);
    }
  } else {
    connectionError = 'DATABASE_URL não configurada para o PostgreSQL do Render.';
    console.error(`[DB] ${connectionError}`);
  }
} else {
  console.log('ℹ️ [DB] Ambiente Local / Desenvolvimento: Conexão com banco PostgreSQL desativada (configurada para conectar exclusivamente no Render). Armazenamento em memória ativo.');
}

/**
 * Verificação de disponibilidade: em produção no Render, PostgreSQL é obrigatório.
 * A consulta inicial do Pool é assíncrona; por isso não usamos a flag de ping
 * para bloquear consultas legítimas que já podem ser executadas pelo próprio Pool.
 */
export function assertDatabaseAvailable() {
  if (isRenderEnvironment && (!connectionString || !pgPool)) {
    const error: any = new Error(
      'SERVIÇO INDISPONÍVEL NO RENDER: PostgreSQL não configurado. Verifique DATABASE_URL no Web Service.'
    );
    error.status = 503;
    error.code = 'DATABASE_UNAVAILABLE';
    throw error;
  }
}

function getPgPool(): pg.Pool {
  assertDatabaseAvailable();
  if (!pgPool) {
    const error: any = new Error('Pool PostgreSQL não inicializado.');
    error.status = 503;
    error.code = 'DATABASE_UNAVAILABLE';
    throw error;
  }
  return pgPool;
}

// ==============================================================
// BANCO EM MEMÓRIA CONTROLADO (Apenas para Testes e Dev Local)
// ==============================================================
interface SessionRecord {
  id: string;
  userId: string;
  expiresAt: Date;
  ipAddress?: string;
  userAgent?: string;
}

interface StoredChatMessage extends ChatMessage {
  userId: string;
}

interface StoredVocationalMessage extends VocationalMessage {
  userId: string;
}

let vocationalTablesEnsured = false;
let academicWorksTablesEnsured = false;

async function ensureVocationalTablesOnPostgres() {
  if (!pgPool || vocationalTablesEnsured) return;
  try {
    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS vocational_sessions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        status VARCHAR(24) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed')),
        current_stage INTEGER NOT NULL DEFAULT 1 CHECK (current_stage BETWEEN 1 AND 7),
        diagnosis_json JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_vocational_sessions_user ON vocational_sessions(user_id, updated_at DESC);
      CREATE TABLE IF NOT EXISTS vocational_messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        session_id UUID NOT NULL REFERENCES vocational_sessions(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
        content TEXT NOT NULL,
        stage INTEGER NOT NULL DEFAULT 1,
        is_diagnosis BOOLEAN NOT NULL DEFAULT FALSE,
        diagnosis_json JSONB,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_vocational_messages_session ON vocational_messages(session_id, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_vocational_messages_user ON vocational_messages(user_id, created_at ASC);
    `);
    vocationalTablesEnsured = true;
  } catch (err) {
    console.warn('⚠️ [DB] Erro ao garantir tabelas do Orientador Vocacional no PostgreSQL:', err);
  }
}

async function ensureAcademicWorksTablesOnPostgres() {
  if (!pgPool || academicWorksTablesEnsured) return;
  try {
    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS academic_works (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        course_id VARCHAR(64) NOT NULL DEFAULT 'curso-ia',
        title VARCHAR(255) NOT NULL,
        authors TEXT NOT NULL,
        description TEXT,
        work_url TEXT NOT NULL,
        cover_image_url TEXT,
        cover_image_data BYTEA,
        cover_image_mime VARCHAR(64),
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      ALTER TABLE academic_works ADD COLUMN IF NOT EXISTS course_id VARCHAR(64) NOT NULL DEFAULT 'curso-ia';
      CREATE INDEX IF NOT EXISTS idx_academic_works_created_at ON academic_works(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_academic_works_course ON academic_works(course_id, created_at DESC);
      CREATE TABLE IF NOT EXISTS academic_works_seed_state (
        id INTEGER PRIMARY KEY DEFAULT 1,
        seeded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const seedCheck = await pgPool.query('SELECT id FROM academic_works_seed_state WHERE id = 1');
    if (seedCheck.rows.length === 0) {
      const countRes = await pgPool.query('SELECT COUNT(*)::int AS total FROM academic_works');
      if ((countRes.rows[0]?.total ?? 0) === 0) {
        for (const item of INITIAL_ACADEMIC_WORKS) {
          await pgPool.query(
            `INSERT INTO academic_works (id, course_id, title, authors, description, work_url, cover_image_url, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
             ON CONFLICT (id) DO NOTHING`,
            [item.id, item.courseId || AI_COURSE_ID, item.title, item.authors, item.description, item.workUrl, item.coverImageUrl, item.createdAt]
          );
        }
      }
      await pgPool.query('INSERT INTO academic_works_seed_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING');
    }

    const clinicalCountRes = await pgPool.query(
      `SELECT COUNT(*)::int AS total FROM academic_works WHERE course_id = $1`,
      ['curso-analises-clinicas']
    );
    if ((clinicalCountRes.rows[0]?.total ?? 0) === 0) {
      for (const item of CLINICAL_ACADEMIC_WORKS) {
        await pgPool.query(
          `INSERT INTO academic_works (id, course_id, title, authors, description, work_url, cover_image_url, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
           ON CONFLICT (id) DO NOTHING`,
          [item.id, item.courseId || 'curso-analises-clinicas', item.title, item.authors, item.description, item.workUrl, item.coverImageUrl, item.createdAt]
        );
      }
    }

    academicWorksTablesEnsured = true;
  } catch (err) {
    console.warn('⚠️ [DB] Erro ao garantir tabelas de Trabalhos Acadêmicos no PostgreSQL:', err);
    throw err;
  }
}

interface StoredAcademicWork extends AcademicWork {
  imageBuffer?: Buffer | null;
  imageMime?: string | null;
}

function buildInitialAcademicWorksMap(): Map<string, StoredAcademicWork> {
  const map = new Map<string, StoredAcademicWork>();
  for (const item of [...INITIAL_ACADEMIC_WORKS, ...CLINICAL_ACADEMIC_WORKS]) {
    map.set(item.id, {
      id: item.id,
      courseId: item.courseId || AI_COURSE_ID,
      title: item.title,
      authors: item.authors,
      description: item.description,
      workUrl: item.workUrl,
      coverImageUrl: item.coverImageUrl || null,
      hasCustomImage: Boolean(item.coverImageUrl),
      createdBy: null,
      updatedBy: null,
      createdAt: item.createdAt,
      updatedAt: item.createdAt,
      imageBuffer: null,
      imageMime: null,
    });
  }
  return map;
}

function buildInitialCoursesMap(): Map<string, Course> {
  const map = new Map<string, Course>();
  for (const c of COURSES) {
    map.set(c.id, { ...c, disciplineHours: PRE_COURSE_DISCIPLINE_HOURS });
  }
  return map;
}

function buildInitialModulesMap(): Map<string, Module> {
  const map = new Map<string, Module>();
  for (const m of ALL_MODULES) {
    const cid = m.courseId || AI_COURSE_ID;
    map.set(`${cid}:${m.id}`, { ...m, courseId: cid });
  }
  return map;
}

function buildInitialDisciplinesMap(): Map<string, Discipline> {
  const map = new Map<string, Discipline>();
  for (const d of ALL_DISCIPLINES) {
    map.set(d.id, {
      ...d,
      courseId: d.courseId || AI_COURSE_ID,
      hours: PRE_COURSE_DISCIPLINE_HOURS,
    });
  }
  return map;
}

const memoryStore = {
  courses: buildInitialCoursesMap(),
  courseModules: buildInitialModulesMap(), // key: `${courseId}:${moduleId}`
  disciplines: buildInitialDisciplinesMap(), // key: disciplineId
  courseTeachers: new Map<string, Set<string>>(), // key: courseId -> Set<userId>
  users: new Map<string, User>(),
  externalIdentities: new Map<string, ExternalIdentity>(), // key: `google:${provider_id}`
  sessions: new Map<string, SessionRecord>(),
  progress: new Map<string, StudentProgress>(), // key: `${userId}:${disciplineId}:${lessonId}:${step}`
  chatMessages: [] as StoredChatMessage[],
  vocationalSessions: new Map<string, VocationalSession>(), // key: session.id
  vocationalMessages: [] as StoredVocationalMessage[],
  certificates: new Map<string, Certificate>(),
  disciplineApprovals: new Map<string, DisciplineApproval>(), // key: `${userId}:${disciplineId}`
  academicWorks: buildInitialAcademicWorksMap(),
  auditLogs: [] as Array<{ id: string; userId?: string; action: string; resource: string; ip?: string; details: any; timestamp: string }>,
};

function getCourseDisciplinesFromStore(courseId: string = AI_COURSE_ID): Discipline[] {
  const targetCourse = memoryStore.courses.get(courseId)
    || Array.from(memoryStore.courses.values()).find((c) => c.slug === courseId);
  const resolvedId = targetCourse?.id || AI_COURSE_ID;
  return Array.from(memoryStore.disciplines.values())
    .filter((d) => (d.courseId || AI_COURSE_ID) === resolvedId)
    .sort((a, b) => a.order - b.order)
    .map((d) => ({ ...d, hours: PRE_COURSE_DISCIPLINE_HOURS }));
}

function getCourseModulesFromStore(courseId: string = AI_COURSE_ID): Module[] {
  const targetCourse = memoryStore.courses.get(courseId)
    || Array.from(memoryStore.courses.values()).find((c) => c.slug === courseId);
  const resolvedId = targetCourse?.id || AI_COURSE_ID;
  const courseDiscs = getCourseDisciplinesFromStore(resolvedId);

  return Array.from(memoryStore.courseModules.values())
    .filter((m) => (m.courseId || AI_COURSE_ID) === resolvedId)
    .sort((a, b) => a.order - b.order)
    .map((m) => {
      const modDiscs = courseDiscs.filter((d) => d.moduleId === m.id);
      return {
        ...m,
        courseId: resolvedId,
        disciplinesCount: modDiscs.length,
        total_hours: calculatePreCourseHours(modDiscs.length),
      };
    });
}

function findDisciplineFromStore(disciplineIdOrCode: string): Discipline | undefined {
  if (!disciplineIdOrCode) return undefined;
  const direct = memoryStore.disciplines.get(disciplineIdOrCode);
  if (direct) return direct;
  const key = disciplineIdOrCode.trim().toLowerCase();
  return Array.from(memoryStore.disciplines.values()).find(
    (d) => d.id.toLowerCase() === key || d.code.toLowerCase() === key
  );
}

// Respostas oficiais dos Testes de Fixação (Aulas) mantidas EXCLUSIVAMENTE no servidor
const QUIZ_ANSWERS_SERVER: Record<string, { answers: number[]; explanation: string }> = Object.values(getCombinedFixationQuizzes()).reduce(
  (acc, item) => {
    acc[item.lessonId] = {
      answers: item.correctAnswers,
      explanation: item.explanation,
    };
    acc[item.disciplineId] = {
      answers: item.correctAnswers,
      explanation: item.explanation,
    };
    acc[item.disciplineCode] = {
      answers: item.correctAnswers,
      explanation: item.explanation,
    };
    return acc;
  },
  {} as Record<string, { answers: number[]; explanation: string }>
);

// ==============================================================
// REGRA ÚNICA DE APROVAÇÃO E CÁLCULO DE PROGRESSO POR CURSO (10h/DISCIPLINA)
// ==============================================================
export function isDisciplineApprovalValid(a: DisciplineApproval | undefined | null): a is DisciplineApproval {
  return Boolean(
    a &&
    a.approved &&
    typeof a.finalGrade === 'number' &&
    !Number.isNaN(a.finalGrade) &&
    a.finalGrade >= 7.0
  );
}

export function computeAcademicProgressSummary(
  progressList: StudentProgress[],
  approvals: DisciplineApproval[],
  courseId: string = AI_COURSE_ID
) {
  const courseDisciplines = getCourseDisciplinesFromStore(courseId);
  const resolvedCourseId = courseDisciplines[0]?.courseId || courseId || AI_COURSE_ID;

  let completedDisciplinesCount = 0;
  let inProgressDisciplinesCount = 0;
  let previousDisciplineApproved = false;

  const disciplines = courseDisciplines.map((d, index) => {
    const seededLessons = getDisciplineLessons(d.id);
    const lessons = seededLessons.length > 0 ? seededLessons : [{
      id: `${d.id}-aula-1`,
      disciplineId: d.id,
      order: 1,
      title: `Aula 01: ${d.title}`,
      summary: d.summary,
      steps: [],
    }];
    const activeLessonIds = new Set(lessons.map((l) => l.id));
    const disciplinePossibleSteps = lessons.length * 5; // 5 etapas por aula

    const completedStepKeys = new Set<string>();
    for (const p of progressList) {
      if (
        p.disciplineId === d.id &&
        p.completed &&
        activeLessonIds.has(p.lessonId) &&
        p.stepNumber >= 1 &&
        p.stepNumber <= 5
      ) {
        completedStepKeys.add(`${p.lessonId}:${p.stepNumber}`);
      }
    }

    const completedStepsCount = completedStepKeys.size;
    const percent =
      disciplinePossibleSteps > 0
        ? Math.min(100, Math.round((completedStepsCount / disciplinePossibleSteps) * 100))
        : 0;

    const approval = approvals.find((a) => a.disciplineId === d.id && isDisciplineApprovalValid(a));
    const isApproved = Boolean(approval);

    let status: 'bloqueado' | 'em_andamento' | 'concluido' = 'bloqueado';
    if (isApproved) {
      status = 'concluido';
      completedDisciplinesCount++;
    } else if (index === 0 || previousDisciplineApproved || completedStepsCount > 0) {
      status = 'em_andamento';
      inProgressDisciplinesCount++;
    }

    previousDisciplineApproved = isApproved;

    const allLessonsCompleted =
      lessons.length > 0 &&
      lessons.every((l) => completedStepKeys.has(`${l.id}:5`));

    return {
      disciplineId: d.id,
      courseId: d.courseId || resolvedCourseId,
      code: d.code,
      title: d.title,
      moduleId: d.moduleId,
      hours: PRE_COURSE_DISCIPLINE_HOURS,
      status,
      percent,
      completedStepsCount,
      totalStepsCount: disciplinePossibleSteps,
      totalLessons: lessons.length,
      allLessonsCompleted,
      approved: isApproved,
      finalExamApproved: isApproved,
      finalGrade: approval ? approval.finalGrade : undefined,
    };
  });

  // Cálculo dinâmico obrigatório: QUANTIDADE DE DISCIPLINAS × 10 HORAS
  const totalHoursItemized = calculatePreCourseHours(courseDisciplines.length);
  const hoursCompletedExact = disciplines.reduce((sum, d) => {
    return d.approved ? sum + d.hours : sum;
  }, 0);

  const hoursCompleted = Math.min(totalHoursItemized, Math.round(hoursCompletedExact));
  const overallPercent =
    totalHoursItemized > 0
      ? Math.min(100, Math.round((hoursCompleted / totalHoursItemized) * 100))
      : 0;

  const activeDiscipline =
    disciplines.find((dp) => dp.status === 'em_andamento') ||
    disciplines[disciplines.length - 1] ||
    disciplines[0];

  return {
    courseId: resolvedCourseId,
    overallPercent,
    totalHoursItemized,
    targetHoursOfficial: totalHoursItemized,
    hoursCompleted,
    completedDisciplinesCount,
    inProgressDisciplinesCount,
    totalDisciplinesCount: courseDisciplines.length,
    nextToResume: activeDiscipline
      ? {
          disciplineId: activeDiscipline.disciplineId,
          disciplineTitle: activeDiscipline.title,
        }
      : { disciplineId: '', disciplineTitle: '' },
    disciplines,
  };
}

// ==============================================================
// SERVIÇO DE BANCO DE DADOS
// ==============================================================
export const db = {
  async getHealthStatus() {
    const allDiscs = Array.from(memoryStore.disciplines.values());
    const allCourses = Array.from(memoryStore.courses.values());
    const totalHoursAll = calculatePreCourseHours(allDiscs.length);

    if (!isRenderEnvironment) {
      return {
        status: 'ok',
        engine: 'Armazenamento em Memória Resiliente (Local / Conexão PostgreSQL ativada exclusivamente no Render)',
        productionSafe: true,
        connectOnlyOnRender: true,
        isRenderEnvironment: false,
        postgres: {
          configured: Boolean(connectionString && !connectionString.includes('localhost:5432/lms_ia')),
          connected: false,
          activeOnRenderOnly: true,
          provider: 'Render PostgreSQL (Aguardando Deploy)',
          latencyMs: null,
          error: null,
          sslEnabled: false,
          message: 'Banco de dados configurado para conectar exclusivamente quando executado no Render.com (RENDER=true).',
        },
        stats: {
          totalCourses: allCourses.length,
          totalDisciplines: allDiscs.length,
          totalModules: memoryStore.courseModules.size,
          totalHoursItemized: totalHoursAll,
          targetHours: totalHoursAll,
          registeredUsers: memoryStore.users.size,
        },
      };
    }

    let pgStatus = 'disconnected';
    let latencyMs: number | null = null;

    if (pgPool) {
      try {
        const start = Date.now();
        await pgPool.query('SELECT 1');
        latencyMs = Date.now() - start;
        pgStatus = 'connected';
        isPostgresConnected = true;
      } catch (err: any) {
        pgStatus = 'error';
        isPostgresConnected = false;
        connectionError = err.message;
      }
    }

    const isHealthy = pgStatus === 'connected';
    const providerName = 'Render PostgreSQL';

    return {
      status: isHealthy ? 'ok' : 'degraded',
      engine: pgStatus === 'connected' ? providerName : 'Render PostgreSQL indisponível',
      productionSafe: pgStatus === 'connected',
      connectOnlyOnRender: true,
      isRenderEnvironment: true,
      postgres: {
        configured: Boolean(connectionString && !connectionString.includes('localhost:5432/lms_ia')),
        connected: pgStatus === 'connected',
        provider: providerName,
        latencyMs,
        error: pgStatus === 'error' ? 'Falha de conexão com o Render PostgreSQL' : connectionError,
        sslEnabled: requiresSsl,
      },
      stats: {
        totalCourses: allCourses.length,
        totalDisciplines: allDiscs.length,
        totalModules: memoryStore.courseModules.size,
        totalHoursItemized: totalHoursAll,
        targetHours: totalHoursAll,
        registeredUsers: memoryStore.users.size,
      },
    };
  },

  async findUserById(id: string): Promise<User | null> {
    assertDatabaseAvailable();
    if (isRenderEnvironment) {
      const result = await getPgPool().query('SELECT * FROM users WHERE id = $1', [id]);
      return result.rows[0] || null;
    }
    return memoryStore.users.get(id) || null;
  },

  async findUserByEmail(email: string): Promise<User | null> {
    assertDatabaseAvailable();
    const cleanEmail = email.trim().toLowerCase();
    if (isRenderEnvironment) {
      const result = await getPgPool().query(
        'SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1', [cleanEmail]
      );
      return result.rows[0] || null;
    }
    return [...memoryStore.users.values()].find(
      (user) => user.email.toLowerCase() === cleanEmail
    ) || null;
  },

  async findUserByGoogleSub(googleSub: string): Promise<User | null> {
    assertDatabaseAvailable();
    if (isRenderEnvironment) {
      const result = await getPgPool().query(
        `SELECT u.* FROM users u
         JOIN external_identities e ON e.user_id = u.id
         WHERE e.provider = 'google' AND e.provider_id = $1 LIMIT 1`,
        [googleSub]
      );
      return result.rows[0] || null;
    }
    const identity = memoryStore.externalIdentities.get(`google:${googleSub}`);
    return identity ? memoryStore.users.get(identity.user_id) || null : null;
  },

  async upsertGoogleUser(profile: {
    googleSub: string; email: string; name: string; picture?: string;
  }): Promise<User> {
    assertDatabaseAvailable();
    if (!profile.googleSub || !profile.email) {
      const error: any = new Error('Perfil Google inválido.');
      error.status = 400;
      throw error;
    }

    const email = profile.email.trim().toLowerCase();
    const adminEmail = (process.env.ADMIN_EMAIL || 'josel6449@gmail.com').trim().toLowerCase();
    const isAdmin = email === adminEmail;
    const role: UserRole = isAdmin ? 'administrador' : 'aluno';

    if (isRenderEnvironment) {
      const client = await getPgPool().connect();
      try {
        await client.query('BEGIN');
        const bySub = await client.query(
          `SELECT u.* FROM users u
           JOIN external_identities e ON e.user_id = u.id
           WHERE e.provider = 'google' AND e.provider_id = $1
           LIMIT 1 FOR UPDATE OF u`,
          [profile.googleSub]
        );
        let user: any = bySub.rows[0];

        if (user) {
          const updated = await client.query(
            `UPDATE users
             SET name = COALESCE(NULLIF($2, ''), name),
                 avatar_url = COALESCE($3, avatar_url),
                 role = CASE WHEN $4 THEN 'administrador' ELSE role END,
                 updated_at = NOW()
             WHERE id = $1 RETURNING *`,
            [user.id, profile.name || '', profile.picture || null, isAdmin]
          );
          user = updated.rows[0];
          await client.query(
            `UPDATE external_identities SET email = $2
             WHERE provider = 'google' AND provider_id = $1`,
            [profile.googleSub, email]
          );
        } else {
          const byEmail = await client.query(
            'SELECT * FROM users WHERE LOWER(email) = $1 LIMIT 1 FOR UPDATE', [email]
          );
          user = byEmail.rows[0];
          if (user) {
            const updated = await client.query(
              `UPDATE users
               SET name = COALESCE(NULLIF($2, ''), name),
                   avatar_url = COALESCE($3, avatar_url),
                   role = CASE WHEN $4 THEN 'administrador' ELSE role END,
                   updated_at = NOW()
               WHERE id = $1 RETURNING *`,
              [user.id, profile.name || '', profile.picture || null, isAdmin]
            );
            user = updated.rows[0];
          } else {
            const registrationNumber =
              `IF-IA-${new Date().getFullYear()}-${crypto.randomInt(1000, 10000)}`;
            const inserted = await client.query(
              `INSERT INTO users (email, name, avatar_url, role, registration_number)
               VALUES ($1, $2, $3, $4, $5) RETURNING *`,
              [email, profile.name || email, profile.picture || null, role, registrationNumber]
            );
            user = inserted.rows[0];
          }
          await client.query(
            `INSERT INTO external_identities (user_id, provider, provider_id, email)
             VALUES ($1, 'google', $2, $3)
             ON CONFLICT (provider, provider_id) DO NOTHING`,
            [user.id, profile.googleSub, email]
          );
          const linked = await client.query(
            `SELECT user_id FROM external_identities
             WHERE provider = 'google' AND provider_id = $1`,
            [profile.googleSub]
          );
          if (!linked.rows[0] || linked.rows[0].user_id !== user.id) {
            const error: any = new Error('A identidade Google já está vinculada a outra conta.');
            error.status = 409;
            throw error;
          }
        }
        await client.query('COMMIT');
        return user as User;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    }

    const existing = await this.findUserByGoogleSub(profile.googleSub);
    if (existing) {
      existing.name = profile.name || existing.name;
      existing.avatar_url = profile.picture || existing.avatar_url;
      existing.updated_at = new Date().toISOString();
      if (isAdmin) existing.role = 'administrador';
      return existing;
    }
    let user = await this.findUserByEmail(email);
    if (!user) {
      user = {
        id: crypto.randomUUID(), email, name: profile.name || email,
        avatar_url: profile.picture, role,
        registration_number: `IF-IA-${new Date().getFullYear()}-${crypto.randomInt(1000, 10000)}`,
        created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      } as User;
      memoryStore.users.set(user.id, user);
    } else if (isAdmin) {
      user.role = 'administrador';
    }
    const identity: ExternalIdentity = {
      id: crypto.randomUUID(), user_id: user.id, provider: 'google',
      provider_id: profile.googleSub, email,
      created_at: new Date().toISOString(),
    };
    memoryStore.externalIdentities.set(`google:${profile.googleSub}`, identity);
    return user;
  },

  async createSession(userId: string, ip?: string, userAgent?: string): Promise<string> {
    assertDatabaseAvailable();
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    if (isRenderEnvironment) {
      await getPgPool().query(
        `INSERT INTO sessions (id, user_id, expires_at, ip_address, user_agent)
         VALUES ($1, $2, $3, $4, $5)`,
        [token, userId, expiresAt, ip || null, userAgent || null]
      );
    } else {
      memoryStore.sessions.set(token, {
        id: token, userId, expiresAt, ipAddress: ip, userAgent,
      });
    }
    return token;
  },

  async getSession(token: string): Promise<User | null> {
    assertDatabaseAvailable();
    if (!token) return null;
    if (isRenderEnvironment) {
      const result = await getPgPool().query(
        `SELECT u.* FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.id = $1 AND s.expires_at > NOW() LIMIT 1`,
        [token]
      );
      if (result.rows[0]) return result.rows[0] as User;
      await getPgPool().query(
        'DELETE FROM sessions WHERE id = $1 AND expires_at <= NOW()', [token]
      );
      return null;
    }
    const session = memoryStore.sessions.get(token);
    if (!session) return null;
    if (session.expiresAt.getTime() <= Date.now()) {
      memoryStore.sessions.delete(token);
      return null;
    }
    return this.findUserById(session.userId);
  },

  async deleteSession(token: string): Promise<void> {
    assertDatabaseAvailable();
    if (isRenderEnvironment) {
      await getPgPool().query('DELETE FROM sessions WHERE id = $1', [token]);
    } else {
      memoryStore.sessions.delete(token);
    }
  },

  async getUserProgress(userId: string, courseId?: string): Promise<StudentProgress[]> {
    assertDatabaseAvailable();
    const resolvedCourseId = courseId ? (this.resolveCourseIdSync(courseId)) : undefined;
    const allowedDiscIds = resolvedCourseId
      ? new Set(getCourseDisciplinesFromStore(resolvedCourseId).map((d) => d.id))
      : null;

    if (pgPool) {
      try {
        const res = resolvedCourseId
          ? await pgPool.query(
              `SELECT user_id, course_id, discipline_id, lesson_id, step_number, completed, quiz_score, completed_at
               FROM student_progress WHERE user_id = $1 AND course_id = $2`,
              [userId, resolvedCourseId]
            )
          : await pgPool.query(
              `SELECT user_id, course_id, discipline_id, lesson_id, step_number, completed, quiz_score, completed_at
               FROM student_progress WHERE user_id = $1`,
              [userId]
            );
        return res.rows.map((r) => ({
          userId: r.user_id,
          courseId: r.course_id || AI_COURSE_ID,
          disciplineId: r.discipline_id,
          lessonId: r.lesson_id,
          stepNumber: Number(r.step_number),
          completed: Boolean(r.completed),
          completedAt: typeof r.completed_at === 'string' ? r.completed_at : new Date(r.completed_at).toISOString(),
          quizScore: r.quiz_score != null ? Number(r.quiz_score) : undefined,
        }));
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao consultar student_progress do PostgreSQL:', err);
      }
    }

    const results: StudentProgress[] = [];
    for (const [key, p] of memoryStore.progress.entries()) {
      if (key.startsWith(`${userId}:`)) {
        if (!allowedDiscIds || allowedDiscIds.has(p.disciplineId) || p.courseId === resolvedCourseId) {
          results.push(p);
        }
      }
    }
    return results;
  },

  async getLessonStepProgress(
    userId: string,
    disciplineId: string,
    lessonId: string,
    stepNumber: number
  ): Promise<StudentProgress | null> {
    assertDatabaseAvailable();
    if (pgPool) {
      try {
        const res = await pgPool.query(
          `SELECT user_id, course_id, discipline_id, lesson_id, step_number, completed, quiz_score, completed_at
           FROM student_progress
           WHERE user_id = $1 AND discipline_id = $2 AND lesson_id = $3 AND step_number = $4
           LIMIT 1`,
          [userId, disciplineId, lessonId, stepNumber]
        );
        if (res.rows[0]) {
          const r = res.rows[0];
          return {
            userId: r.user_id,
            courseId: r.course_id || AI_COURSE_ID,
            disciplineId: r.discipline_id,
            lessonId: r.lesson_id,
            stepNumber: Number(r.step_number),
            completed: Boolean(r.completed),
            completedAt: typeof r.completed_at === 'string' ? r.completed_at : new Date(r.completed_at).toISOString(),
            quizScore: r.quiz_score != null ? Number(r.quiz_score) : undefined,
          };
        }
        return null;
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao consultar etapa em student_progress do PostgreSQL:', err);
      }
    }
    return memoryStore.progress.get(`${userId}:${disciplineId}:${lessonId}:${stepNumber}`) || null;
  },

  resolveCourseIdSync(courseId?: string): string {
    if (!courseId) return AI_COURSE_ID;
    const direct = memoryStore.courses.get(courseId);
    if (direct) return direct.id;
    const bySlug = Array.from(memoryStore.courses.values()).find((c) => c.slug === courseId);
    return bySlug?.id || courseId;
  },

  findDiscipline(idOrSlug: string): Discipline | undefined {
    if (!idOrSlug) return undefined;
    const fromStore = findDisciplineFromStore(idOrSlug);
    if (fromStore) return fromStore;
    const key = idOrSlug.trim().toLowerCase();
    return Array.from(memoryStore.disciplines.values()).find(
      (d) =>
        d.localMaterialPath.toLowerCase().endsWith(`/${key}`) ||
        d.localMaterialPath.toLowerCase().includes(key)
    );
  },

  getAllDisciplines(): Discipline[] {
    return Array.from(memoryStore.disciplines.values()).sort((a, b) => a.order - b.order);
  },

  getDisciplineLessonsDynamic(disciplineId: string) {
    const seeded = getDisciplineLessons(disciplineId);
    if (seeded.length > 0) return seeded;
    const disc = findDisciplineFromStore(disciplineId);
    if (!disc) return [];
    const discNum = String(disc.order || 1).padStart(2, '0');
    return [
      {
        id: `${disc.id}-aula-1`,
        disciplineId: disc.id,
        order: 1,
        title: `Aula 01: ${disc.title}`,
        summary: disc.summary,
        steps: [
          {
            stepNumber: 1,
            type: 'video' as const,
            title: 'Vídeo-Aula Explicativa',
            description: 'Apresentação expositiva conceitual da unidade curricular.',
            requiredTimeMinutes: 25,
            assetUrl: `${disc.localMaterialPath}/video-aula-${discNum}.mp4`,
            isAvailable: false,
          },
          {
            stepNumber: 2,
            type: 'slides' as const,
            title: 'Slides de Apresentação',
            description: 'Lâminas didáticas sintetizadas em PDF.',
            requiredTimeMinutes: 15,
            assetUrl: `${disc.localMaterialPath}/slides-aula-${discNum}.pdf`,
            isAvailable: true,
          },
          {
            stepNumber: 3,
            type: 'pdf' as const,
            title: 'Material Didático em PDF',
            description: 'Apostila técnica completa em PDF.',
            requiredTimeMinutes: 30,
            assetUrl: `${disc.localMaterialPath}/apostila-aula-${discNum}.pdf`,
            isAvailable: true,
          },
          {
            stepNumber: 4,
            type: 'quiz' as const,
            title: 'Teste de Fixação',
            description: 'Avaliação conceitual objetiva com nota mínima 7.0 para validação do aprendizado.',
            requiredTimeMinutes: 10,
            isAvailable: true,
          },
          {
            stepNumber: 5,
            type: 'next_unlock' as const,
            title: 'Conclusão da Aula e Liberação da Avaliação Final',
            description: 'Conclusão formal registrada no banco de dados e desbloqueio da Avaliação Final da disciplina.',
            isAvailable: true,
          },
        ],
      },
    ];
  },

  async completeStep(
    userId: string,
    disciplineId: string,
    lessonId: string,
    stepNumber: number,
    quizScore?: number
  ): Promise<{ success: boolean; message: string; unlockedNextStep: number | null; approved?: boolean; finalGrade?: number }> {
    assertDatabaseAvailable();

    if (stepNumber < 1 || stepNumber > 5) {
      return { success: false, message: 'Passo inválido (deve ser entre 1 e 5).', unlockedNextStep: null };
    }

    const disc = findDisciplineFromStore(disciplineId);
    const courseId = disc?.courseId || AI_COURSE_ID;
    const lessons = this.getDisciplineLessonsDynamic(disciplineId);
    if (lessons.length === 0 || !lessons.some((l) => l.id === lessonId)) {
      return { success: false, message: 'Disciplina ou aula não localizada na matriz curricular.', unlockedNextStep: null };
    }

    if (stepNumber > 1) {
      const prevStep = await this.getLessonStepProgress(userId, disciplineId, lessonId, stepNumber - 1);
      if (!prevStep || !prevStep.completed) {
        return {
          success: false,
          message: `Desbloqueio não autorizado: você precisa concluir a etapa anterior (Etapa ${stepNumber - 1}) primeiro.`,
          unlockedNextStep: null,
        };
      }
    }

    if (stepNumber === 4 && (quizScore === undefined || Number.isNaN(quizScore) || quizScore < 7.0)) {
      return {
        success: false,
        message: `Aprovação não concedida: nota obtida (${quizScore?.toFixed(1) || '0.0'}) é inferior ao mínimo exigido de 7.0.`,
        unlockedNextStep: null,
      };
    }

    let validatedStep4Grade: number | undefined;
    if (stepNumber === 5) {
      const step4Record = await this.getLessonStepProgress(userId, disciplineId, lessonId, 4);
      if (
        !step4Record ||
        !step4Record.completed ||
        typeof step4Record.quizScore !== 'number' ||
        Number.isNaN(step4Record.quizScore) ||
        step4Record.quizScore < 7.0
      ) {
        return {
          success: false,
          message: 'Aprovação na Etapa 4 (Teste de Fixação com nota mínima 7,0) é obrigatória antes de concluir a Etapa 5.',
          unlockedNextStep: null,
        };
      }
      validatedStep4Grade = step4Record.quizScore;
    }

    const progressKey = `${userId}:${disciplineId}:${lessonId}:${stepNumber}`;
    const progressRecord: StudentProgress = {
      userId,
      courseId,
      disciplineId,
      lessonId,
      stepNumber,
      completed: true,
      completedAt: new Date().toISOString(),
      quizScore: stepNumber === 4 ? quizScore : undefined,
    };

    if (pgPool) {
      await pgPool.query(
        `INSERT INTO student_progress (user_id, course_id, discipline_id, lesson_id, step_number, completed, quiz_score, completed_at)
         VALUES ($1, $2, $3, $4, $5, true, $6, NOW())
         ON CONFLICT (user_id, discipline_id, lesson_id, step_number)
         DO UPDATE SET course_id = EXCLUDED.course_id, completed = true, quiz_score = EXCLUDED.quiz_score, completed_at = NOW()`,
        [userId, courseId, disciplineId, lessonId, stepNumber, stepNumber === 4 && quizScore != null ? quizScore : null]
      );
    }

    memoryStore.progress.set(progressKey, progressRecord);

    const unlockedNext = stepNumber < 5 ? stepNumber + 1 : null;

    if (stepNumber === 5 && validatedStep4Grade !== undefined) {
      const lessonGrades: number[] = [];
      let allDisciplineLessonsDone = true;

      for (const l of lessons) {
        if (l.id === lessonId) {
          lessonGrades.push(validatedStep4Grade);
        } else {
          const otherStep5 = await this.getLessonStepProgress(userId, disciplineId, l.id, 5);
          const otherStep4 = await this.getLessonStepProgress(userId, disciplineId, l.id, 4);
          if (
            !otherStep5 ||
            !otherStep5.completed ||
            !otherStep4 ||
            !otherStep4.completed ||
            typeof otherStep4.quizScore !== 'number' ||
            Number.isNaN(otherStep4.quizScore) ||
            otherStep4.quizScore < 7.0
          ) {
            allDisciplineLessonsDone = false;
            break;
          }
          lessonGrades.push(otherStep4.quizScore);
        }
      }

      if (allDisciplineLessonsDone && lessonGrades.length > 0) {
        const finalGrade = Number(
          (lessonGrades.reduce((sum, g) => sum + g, 0) / lessonGrades.length).toFixed(1)
        );

        const approvalRecord: DisciplineApproval = {
          userId,
          courseId,
          disciplineId,
          approved: true,
          finalGrade,
          approvedAt: new Date().toISOString(),
        };

        if (pgPool) {
          await pgPool.query(
            `INSERT INTO discipline_approvals (user_id, course_id, discipline_id, approved, final_grade, approved_at)
             VALUES ($1, $2, $3, true, $4, NOW())
             ON CONFLICT (user_id, discipline_id)
             DO UPDATE SET course_id = EXCLUDED.course_id, approved = true, final_grade = EXCLUDED.final_grade, approved_at = NOW()`,
            [userId, courseId, disciplineId, finalGrade]
          );
        }

        memoryStore.disciplineApprovals.set(`${userId}:${disciplineId}`, approvalRecord);

        await this.logAudit(userId, 'APPROVE_DISCIPLINE', 'academic', undefined, {
          courseId,
          disciplineId,
          finalGrade,
        });

        return {
          success: true,
          message: `Disciplina concluída com sucesso! Aprovação registrada com nota ${finalGrade.toFixed(1)}/10,0.`,
          unlockedNextStep: null,
          approved: true,
          finalGrade,
        };
      }

      return {
        success: true,
        message: 'Aula concluída com sucesso!',
        unlockedNextStep: null,
      };
    }

    return {
      success: true,
      message: `Etapa ${stepNumber} validada e concluída.`,
      unlockedNextStep: unlockedNext,
    };
  },

  // ==============================================================
  // AVALIAÇÕES DE FIXAÇÃO POR AULA (CORREÇÃO NO SERVIDOR)
  // ==============================================================
  async gradeQuiz(
    userId: string,
    disciplineId: string,
    lessonId: string,
    answers: number[]
  ): Promise<{ score: number; passed: boolean; explanation: string }> {
    assertDatabaseAvailable();

    const disc = findDisciplineFromStore(disciplineId);
    const courseId = disc?.courseId || AI_COURSE_ID;
    const lessons = this.getDisciplineLessonsDynamic(disciplineId);
    if (lessons.length === 0 || !lessons.some((l) => l.id === lessonId)) {
      const error: any = new Error('Disciplina ou aula não localizada na matriz curricular.');
      error.status = 400;
      throw error;
    }

    const step3 = await this.getLessonStepProgress(userId, disciplineId, lessonId, 3);
    if (!step3 || !step3.completed) {
      const error: any = new Error('Desbloqueio não autorizado: você precisa concluir a etapa anterior (Etapa 3) primeiro.');
      error.status = 403;
      throw error;
    }

    const quiz = getDisciplineQuiz(disciplineId) || getDisciplineQuiz(lessonId);
    const official = quiz
      ? { answers: quiz.correctAnswers, explanation: quiz.explanation }
      : (QUIZ_ANSWERS_SERVER[lessonId] || QUIZ_ANSWERS_SERVER[disciplineId] || { answers: [0, 0, 0], explanation: 'Fundamentos verificados conforme gabarito oficial.' });

    let correctCount = 0;
    official.answers.forEach((ans, idx) => {
      if (answers[idx] === ans) correctCount++;
    });

    const score = Number(((correctCount / official.answers.length) * 10).toFixed(1));
    const passed = score >= 7.0;

    if (passed) {
      const stepResult = await this.completeStep(userId, disciplineId, lessonId, 4, score);
      if (!stepResult.success) {
        const error: any = new Error(stepResult.message);
        error.status = 403;
        throw error;
      }
    } else {
      const existingStep4 = await this.getLessonStepProgress(userId, disciplineId, lessonId, 4);
      if (!existingStep4 || !existingStep4.completed) {
        const progressKey = `${userId}:${disciplineId}:${lessonId}:4`;
        if (pgPool) {
          await pgPool.query(
            `INSERT INTO student_progress (user_id, course_id, discipline_id, lesson_id, step_number, completed, quiz_score, completed_at)
             VALUES ($1, $2, $3, $4, 4, false, $5, NOW())
             ON CONFLICT (user_id, discipline_id, lesson_id, step_number)
             DO UPDATE SET course_id = EXCLUDED.course_id, completed = false, quiz_score = EXCLUDED.quiz_score, completed_at = NOW()`,
            [userId, courseId, disciplineId, lessonId, score]
          );
        }
        memoryStore.progress.set(progressKey, {
          userId,
          courseId,
          disciplineId,
          lessonId,
          stepNumber: 4,
          completed: false,
          completedAt: new Date().toISOString(),
          quizScore: score,
        });
      }
    }

    return {
      score,
      passed,
      explanation: official.explanation,
    };
  },

  async getDisciplineApproval(userId: string, disciplineId: string): Promise<DisciplineApproval | null> {
    assertDatabaseAvailable();
    if (pgPool) {
      try {
        const res = await pgPool.query(
          `SELECT user_id, course_id, discipline_id, approved, final_grade, approved_at
           FROM discipline_approvals WHERE user_id = $1 AND discipline_id = $2`,
          [userId, disciplineId]
        );
        if (res.rows[0]) {
          const row = res.rows[0];
          return {
            userId: row.user_id,
            courseId: row.course_id || AI_COURSE_ID,
            disciplineId: row.discipline_id,
            approved: Boolean(row.approved),
            finalGrade: Number(row.final_grade),
            approvedAt: typeof row.approved_at === 'string' ? row.approved_at : new Date(row.approved_at).toISOString(),
          };
        }
        return null;
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao consultar discipline_approvals do PostgreSQL:', err);
      }
    }
    return memoryStore.disciplineApprovals.get(`${userId}:${disciplineId}`) || null;
  },

  async getUserApprovals(userId: string, courseId?: string): Promise<DisciplineApproval[]> {
    assertDatabaseAvailable();
    const resolvedCourseId = courseId ? this.resolveCourseIdSync(courseId) : undefined;
    const allowedDiscIds = resolvedCourseId
      ? new Set(getCourseDisciplinesFromStore(resolvedCourseId).map((d) => d.id))
      : null;

    if (pgPool) {
      try {
        const res = resolvedCourseId
          ? await pgPool.query(
              `SELECT user_id, course_id, discipline_id, approved, final_grade, approved_at
               FROM discipline_approvals WHERE user_id = $1 AND course_id = $2`,
              [userId, resolvedCourseId]
            )
          : await pgPool.query(
              `SELECT user_id, course_id, discipline_id, approved, final_grade, approved_at
               FROM discipline_approvals WHERE user_id = $1`,
              [userId]
            );
        return res.rows.map((row) => ({
          userId: row.user_id,
          courseId: row.course_id || AI_COURSE_ID,
          disciplineId: row.discipline_id,
          approved: Boolean(row.approved),
          finalGrade: Number(row.final_grade),
          approvedAt: typeof row.approved_at === 'string' ? row.approved_at : new Date(row.approved_at).toISOString(),
        }));
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao listar discipline_approvals do PostgreSQL:', err);
      }
    }
    const approvals: DisciplineApproval[] = [];
    for (const [key, app] of memoryStore.disciplineApprovals.entries()) {
      if (key.startsWith(`${userId}:`)) {
        if (!allowedDiscIds || allowedDiscIds.has(app.disciplineId) || app.courseId === resolvedCourseId) {
          approvals.push(app);
        }
      }
    }
    return approvals;
  },

  // ==============================================================
  // TUTOR IA - HISTÓRICO COM ISOLAMENTO POR USUÁRIO E POR CURSO
  // ==============================================================
  async getChatHistory(userId: string, disciplineId?: string, courseId?: string): Promise<ChatMessage[]> {
    assertDatabaseAvailable();
    const resolvedCourseId = courseId ? this.resolveCourseIdSync(courseId) : undefined;
    if (pgPool) {
      try {
        let query = 'SELECT * FROM chat_messages WHERE user_id = $1';
        const params: any[] = [userId];
        if (disciplineId) {
          params.push(disciplineId);
          query += ` AND discipline_id = $${params.length}`;
        }
        if (resolvedCourseId) {
          params.push(resolvedCourseId);
          query += ` AND course_id = $${params.length}`;
        }
        query += ' ORDER BY created_at ASC';
        const res = await pgPool.query(query, params);
        if (res.rows.length > 0) {
          return res.rows.map((r) => ({
            id: r.id,
            courseId: r.course_id || AI_COURSE_ID,
            role: r.role,
            content: r.content,
            sources: typeof r.sources === 'string' ? JSON.parse(r.sources) : r.sources || [],
            timestamp: typeof r.created_at === 'string' ? r.created_at : new Date(r.created_at).toISOString(),
            disciplineId: r.discipline_id || undefined,
            lessonId: r.lesson_id || undefined,
          }));
        }
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao consultar chat_messages do PostgreSQL:', err);
      }
    }
    return memoryStore.chatMessages
      .filter((m) => {
        if (m.userId !== userId) return false;
        if (disciplineId && m.disciplineId !== disciplineId) return false;
        if (resolvedCourseId && (m.courseId || AI_COURSE_ID) !== resolvedCourseId) return false;
        return true;
      })
      .map(({ userId: _uid, ...msg }) => msg);
  },

  async addChatMessage(msg: Omit<ChatMessage, 'id' | 'timestamp'> & { userId: string }): Promise<ChatMessage> {
    assertDatabaseAvailable();
    const disc = msg.disciplineId ? findDisciplineFromStore(msg.disciplineId) : undefined;
    const courseId = this.resolveCourseIdSync(msg.courseId || disc?.courseId || AI_COURSE_ID);

    const fullMsg: StoredChatMessage = {
      id: crypto.randomUUID(),
      userId: msg.userId,
      courseId,
      role: msg.role,
      content: msg.content,
      disciplineId: msg.disciplineId,
      lessonId: msg.lessonId,
      sources: msg.sources,
      timestamp: new Date().toISOString(),
    };

    memoryStore.chatMessages.push(fullMsg);

    if (pgPool) {
      try {
        await pgPool.query(
          `INSERT INTO chat_messages (id, user_id, course_id, discipline_id, lesson_id, role, content, sources)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            fullMsg.id,
            fullMsg.userId,
            courseId,
            fullMsg.disciplineId || null,
            fullMsg.lessonId || null,
            fullMsg.role,
            fullMsg.content,
            JSON.stringify(fullMsg.sources || []),
          ]
        );
      } catch {}
    }

    return fullMsg;
  },

  // ==============================================================
  // CERTIFICADOS E AUTENTICIDADE (INDEPENDENTES POR CURSO)
  // ==============================================================
  async verifyCertificate(code: string): Promise<Certificate | null> {
    assertDatabaseAvailable();
    const cleanCode = code.trim().toUpperCase();

    if (pgPool) {
      try {
        const res = await pgPool.query(
          `SELECT c.*, u.name as user_name FROM certificates c
           JOIN users u ON c.user_id = u.id
           WHERE UPPER(c.validation_code) = $1 AND c.status = 'valido'`,
          [cleanCode]
        );
        if (res.rows[0]) {
          const row = res.rows[0];
          return {
            id: row.id,
            validationCode: row.validation_code,
            userId: row.user_id,
            userName: row.user_name || 'Estudante Certificado',
            courseId: row.course_id || AI_COURSE_ID,
            courseTitle: row.course_title,
            totalHours: row.total_hours,
            completionDate: typeof row.completion_date === 'string' ? row.completion_date : new Date(row.completion_date).toISOString().split('T')[0],
            status: row.status,
            issuedAt: row.issued_at,
          };
        }
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao verificar certificado no PostgreSQL:', err);
      }
    }

    for (const cert of memoryStore.certificates.values()) {
      if (cert.validationCode.toUpperCase() === cleanCode && cert.status === 'valido') {
        return cert;
      }
    }
    return null;
  },

  async getUserCertificate(userId: string, courseId: string = AI_COURSE_ID): Promise<Certificate | null> {
    assertDatabaseAvailable();
    const resolvedCourseId = this.resolveCourseIdSync(courseId);

    if (pgPool) {
      try {
        const res = await pgPool.query(
          `SELECT c.*, u.name as user_name FROM certificates c
           JOIN users u ON c.user_id = u.id
           WHERE c.user_id = $1 AND COALESCE(c.course_id, 'curso-ia') = $2 AND c.status = 'valido'
           ORDER BY c.issued_at DESC LIMIT 1`,
          [userId, resolvedCourseId]
        );
        if (res.rows[0]) {
          const row = res.rows[0];
          return {
            id: row.id,
            validationCode: row.validation_code,
            userId: row.user_id,
            userName: row.user_name || 'Estudante',
            courseId: row.course_id || AI_COURSE_ID,
            courseTitle: row.course_title,
            totalHours: row.total_hours,
            completionDate: typeof row.completion_date === 'string' ? row.completion_date : new Date(row.completion_date).toISOString().split('T')[0],
            status: row.status,
            issuedAt: row.issued_at,
          };
        }
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao buscar certificado do usuário no PostgreSQL:', err);
      }
    }

    for (const cert of memoryStore.certificates.values()) {
      if (
        cert.userId === userId &&
        (cert.courseId || AI_COURSE_ID) === resolvedCourseId &&
        cert.status === 'valido'
      ) {
        return cert;
      }
    }
    return null;
  },

  async getUserCertificates(userId: string): Promise<Certificate[]> {
    assertDatabaseAvailable();
    if (pgPool) {
      try {
        const res = await pgPool.query(
          `SELECT c.*, u.name as user_name FROM certificates c
           JOIN users u ON c.user_id = u.id
           WHERE c.user_id = $1 AND c.status = 'valido'
           ORDER BY c.issued_at DESC`,
          [userId]
        );
        if (res.rows.length > 0) {
          return res.rows.map((row) => ({
            id: row.id,
            validationCode: row.validation_code,
            userId: row.user_id,
            userName: row.user_name || 'Estudante',
            courseId: row.course_id || AI_COURSE_ID,
            courseTitle: row.course_title,
            totalHours: row.total_hours,
            completionDate: typeof row.completion_date === 'string' ? row.completion_date : new Date(row.completion_date).toISOString().split('T')[0],
            status: row.status,
            issuedAt: row.issued_at,
          }));
        }
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao listar certificados do usuário no PostgreSQL:', err);
      }
    }
    return Array.from(memoryStore.certificates.values())
      .filter((c) => c.userId === userId && c.status === 'valido')
      .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime());
  },

  async issueCertificate(userId: string, courseId: string = AI_COURSE_ID): Promise<{ success: boolean; certificate?: Certificate; reason?: string }> {
    assertDatabaseAvailable();
    const resolvedCourseId = this.resolveCourseIdSync(courseId);
    const course = memoryStore.courses.get(resolvedCourseId);
    if (!course) return { success: false, reason: 'Curso não localizado.' };

    const user = await this.findUserById(userId);
    if (!user) return { success: false, reason: 'Usuário não localizado.' };

    const existing = await this.getUserCertificate(userId, resolvedCourseId);
    if (existing) {
      return { success: true, certificate: existing };
    }

    const courseDisciplines = getCourseDisciplinesFromStore(resolvedCourseId);
    if (courseDisciplines.length === 0) {
      return { success: false, reason: 'O curso selecionado não possui componentes curriculares cadastrados.' };
    }

    const approvals = await this.getUserApprovals(userId, resolvedCourseId);
    const validDisciplineIds = new Set(courseDisciplines.map((d) => d.id));
    const approvedCount = new Set(
      approvals
        .filter((a) => validDisciplineIds.has(a.disciplineId) && isDisciplineApprovalValid(a))
        .map((a) => a.disciplineId)
    ).size;

    if (approvedCount < courseDisciplines.length) {
      return {
        success: false,
        reason: `Requisitos acadêmicos incompletos em ${course.shortTitle}: ${approvedCount} de ${courseDisciplines.length} componentes aprovados com nota mínima 7,0.`,
      };
    }

    const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
    const prefix = resolvedCourseId === AI_COURSE_ID ? 'IFIA' : (course.badge || 'CAMPUS').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6);
    const validationCode = `${prefix}-2026-${randomHex}`;
    const completionDate = new Date().toISOString().split('T')[0];
    const issuedAt = new Date().toISOString();
    const totalHours = calculatePreCourseHours(courseDisciplines.length);

    const cert: Certificate = {
      id: crypto.randomUUID(),
      validationCode,
      userId: user.id,
      userName: user.name,
      courseId: resolvedCourseId,
      courseTitle: resolvedCourseId === AI_COURSE_ID ? 'Pré-Curso de Inteligência Artificial' : course.title,
      totalHours,
      completionDate,
      status: 'valido',
      issuedAt,
    };

    if (pgPool) {
      try {
        await pgPool.query(
          `INSERT INTO certificates (id, validation_code, user_id, course_id, course_title, total_hours, completion_date, status, issued_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [cert.id, cert.validationCode, cert.userId, cert.courseId, cert.courseTitle, cert.totalHours, cert.completionDate, cert.status, cert.issuedAt]
        );
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao gravar certificado no PostgreSQL:', err);
      }
    }

    memoryStore.certificates.set(cert.id, cert);

    await this.logAudit(userId, 'CERTIFICATE_ISSUED', `certificate:${validationCode}`, undefined, {
      courseId: resolvedCourseId,
      studentName: user.name,
      validationCode,
      totalHours,
    });

    return { success: true, certificate: cert };
  },

  async issueCertificateIfEligible(
    userId: string,
    allowOfficialIssuance = false,
    courseId: string = AI_COURSE_ID
  ): Promise<{ eligible: boolean; certificate?: Certificate; reason?: string }> {
    assertDatabaseAvailable();
    const resolvedCourseId = this.resolveCourseIdSync(courseId);
    const user = await this.findUserById(userId);
    if (!user) return { eligible: false, reason: 'Usuário não localizado.' };

    const courseDisciplines = getCourseDisciplinesFromStore(resolvedCourseId);
    const approvals = await this.getUserApprovals(userId, resolvedCourseId);
    const validDisciplineIds = new Set(courseDisciplines.map((d) => d.id));
    const approvedCount = new Set(
      approvals
        .filter((a) => validDisciplineIds.has(a.disciplineId) && isDisciplineApprovalValid(a))
        .map((a) => a.disciplineId)
    ).size;

    if (courseDisciplines.length === 0 || approvedCount < courseDisciplines.length) {
      return {
        eligible: false,
        reason: `Requisitos acadêmicos incompletos: ${approvedCount} de ${courseDisciplines.length} componentes aprovados com nota mínima 7,0.`,
      };
    }

    if (allowOfficialIssuance) {
      const result = await this.issueCertificate(userId, resolvedCourseId);
      return { eligible: result.success, certificate: result.certificate, reason: result.reason };
    }

    return {
      eligible: false,
      reason: 'Etapa 1.1 em vigor: Todos os componentes acadêmicos foram aprovados, porém a emissão de diplomas oficiais segue bloqueada aguardando definição do regimento institucional de certificação.',
    };
  },

  // ==============================================================
  // GESTÃO ACADÊMICA & MULTI-CURSOS (PROFESSORES E ADMINISTRADORES)
  // ==============================================================
  async listCoursesWithMetrics(userId?: string, includeInactive = false): Promise<Course[]> {
    assertDatabaseAvailable();
    const coursesList = Array.from(memoryStore.courses.values())
      .filter((c) => includeInactive || c.isActive)
      .sort((a, b) => a.order - b.order);

    let userProgress: StudentProgress[] = [];
    let userApprovals: DisciplineApproval[] = [];
    if (userId) {
      userProgress = await this.getUserProgress(userId);
      userApprovals = await this.getUserApprovals(userId);
    }

    return coursesList.map((course) => {
      const discs = getCourseDisciplinesFromStore(course.id);
      const mods = getCourseModulesFromStore(course.id);
      const totalHours = calculatePreCourseHours(discs.length);

      let userProgressPercent = 0;
      let userCompletedDisciplines = 0;
      let userHoursCompleted = 0;

      if (userId && discs.length > 0) {
        const courseDiscIds = new Set(discs.map((d) => d.id));
        const courseProgress = userProgress.filter((p) => courseDiscIds.has(p.disciplineId));
        const courseApprovals = userApprovals.filter((a) => courseDiscIds.has(a.disciplineId));
        const summary = computeAcademicProgressSummary(courseProgress, courseApprovals, course.id);
        userProgressPercent = summary.overallPercent;
        userCompletedDisciplines = summary.completedDisciplinesCount;
        userHoursCompleted = summary.hoursCompleted;
      }

      return {
        ...course,
        disciplineHours: PRE_COURSE_DISCIPLINE_HOURS,
        totalDisciplines: discs.length,
        totalModules: mods.length,
        totalHours,
        userProgressPercent,
        userCompletedDisciplines,
        userHoursCompleted,
      };
    });
  },

  async getCourseDetails(courseId: string): Promise<{ course: Course; modules: Module[]; disciplines: Discipline[]; totalHours: number } | null> {
    assertDatabaseAvailable();
    const resolvedId = this.resolveCourseIdSync(courseId);
    const course = memoryStore.courses.get(resolvedId);
    if (!course) return null;

    const disciplines = getCourseDisciplinesFromStore(resolvedId);
    const modules = getCourseModulesFromStore(resolvedId);
    const totalHours = calculatePreCourseHours(disciplines.length);

    return {
      course: {
        ...course,
        disciplineHours: PRE_COURSE_DISCIPLINE_HOURS,
        totalDisciplines: disciplines.length,
        totalModules: modules.length,
        totalHours,
      },
      modules,
      disciplines,
      totalHours,
    };
  },

  async createCourse(input: {
    title: string;
    shortTitle: string;
    badge?: string;
    description: string;
    accentColor?: string;
    officialMatrixReference?: string;
  }): Promise<Course> {
    assertDatabaseAvailable();
    const slugBase = (input.shortTitle || input.title)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'curso';
    const id = `curso-${slugBase}-${crypto.randomInt(100, 999)}`;
    const order = memoryStore.courses.size + 1;
    const course: Course = {
      id,
      slug: `${slugBase}-${order}`,
      title: input.title.trim(),
      shortTitle: input.shortTitle.trim(),
      badge: (input.badge || input.shortTitle.slice(0, 2) || 'CR').toUpperCase().slice(0, 8),
      description: input.description.trim(),
      accentColor: input.accentColor || 'indigo',
      officialMatrixReference: input.officialMatrixReference?.trim() || undefined,
      disciplineHours: PRE_COURSE_DISCIPLINE_HOURS,
      isActive: true,
      order,
      totalDisciplines: 0,
      totalModules: 0,
      totalHours: 0,
    };

    if (pgPool) {
      await pgPool.query(
        `INSERT INTO courses (id, slug, title, short_title, badge, description, accent_color, official_matrix_reference, discipline_hours, is_active, order_num)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, $10)`,
        [
          course.id,
          course.slug,
          course.title,
          course.shortTitle,
          course.badge,
          course.description,
          course.accentColor,
          course.officialMatrixReference || null,
          PRE_COURSE_DISCIPLINE_HOURS,
          course.order,
        ]
      );
    }

    memoryStore.courses.set(course.id, course);
    return course;
  },

  async updateCourse(courseId: string, patch: Partial<Pick<Course, 'title' | 'shortTitle' | 'badge' | 'description' | 'accentColor' | 'officialMatrixReference' | 'isActive'>>): Promise<Course | null> {
    assertDatabaseAvailable();
    const resolvedId = this.resolveCourseIdSync(courseId);
    const existing = memoryStore.courses.get(resolvedId);
    if (!existing) return null;

    const updated: Course = {
      ...existing,
      title: patch.title !== undefined ? patch.title.trim() : existing.title,
      shortTitle: patch.shortTitle !== undefined ? patch.shortTitle.trim() : existing.shortTitle,
      badge: patch.badge !== undefined ? patch.badge.trim().toUpperCase().slice(0, 8) : existing.badge,
      description: patch.description !== undefined ? patch.description.trim() : existing.description,
      accentColor: patch.accentColor !== undefined ? patch.accentColor : existing.accentColor,
      officialMatrixReference: patch.officialMatrixReference !== undefined ? patch.officialMatrixReference : existing.officialMatrixReference,
      isActive: patch.isActive !== undefined ? Boolean(patch.isActive) : existing.isActive,
      disciplineHours: PRE_COURSE_DISCIPLINE_HOURS,
    };

    if (pgPool) {
      await pgPool.query(
        `UPDATE courses
         SET title = $2, short_title = $3, badge = $4, description = $5, accent_color = $6,
             official_matrix_reference = $7, is_active = $8, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [
          resolvedId,
          updated.title,
          updated.shortTitle,
          updated.badge,
          updated.description,
          updated.accentColor,
          updated.officialMatrixReference || null,
          updated.isActive,
        ]
      );
    }

    memoryStore.courses.set(resolvedId, updated);
    const discs = getCourseDisciplinesFromStore(resolvedId);
    const mods = getCourseModulesFromStore(resolvedId);
    return {
      ...updated,
      totalDisciplines: discs.length,
      totalModules: mods.length,
      totalHours: calculatePreCourseHours(discs.length),
    };
  },

  async addCourseModule(courseId: string, input: {
    title: string;
    subtitle?: string;
    description?: string;
    isSingleStage?: boolean;
  }): Promise<Module | null> {
    assertDatabaseAvailable();
    const resolvedId = this.resolveCourseIdSync(courseId);
    if (!memoryStore.courses.has(resolvedId)) return null;

    const existingMods = getCourseModulesFromStore(resolvedId);
    const nextId = existingMods.reduce((max, m) => Math.max(max, m.id), 0) + 1;
    const mod: Module = {
      id: nextId,
      courseId: resolvedId,
      code: `MOD-${nextId}`,
      title: input.title.trim(),
      subtitle: input.subtitle?.trim() || 'Módulo curricular do pré-curso',
      description: input.description?.trim() || 'Componentes curriculares de 10 horas cada.',
      total_hours: 0,
      order: nextId,
      isSingleStage: Boolean(input.isSingleStage),
      disciplinesCount: 0,
    };

    if (pgPool) {
      await pgPool.query(
        `INSERT INTO course_modules (id, course_id, code, title, subtitle, description, order_num, is_single_stage)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [mod.id, resolvedId, mod.code, mod.title, mod.subtitle, mod.description, mod.order, Boolean(mod.isSingleStage)]
      );
    }

    memoryStore.courseModules.set(`${resolvedId}:${mod.id}`, mod);
    return mod;
  },

  async addCourseDiscipline(courseId: string, input: {
    moduleId: number;
    code: string;
    title: string;
    summary: string;
    competencies?: string[];
  }): Promise<Discipline | null> {
    assertDatabaseAvailable();
    const resolvedId = this.resolveCourseIdSync(courseId);
    if (!memoryStore.courses.has(resolvedId)) return null;

    const existingDiscs = getCourseDisciplinesFromStore(resolvedId);
    const nextOrder = existingDiscs.reduce((max, d) => Math.max(max, d.order), 0) + 1;
    const slugPart = (input.code || input.title)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || `disc-${nextOrder}`;

    const id = `${resolvedId}-${slugPart}-${crypto.randomInt(100, 999)}`;
    const course = memoryStore.courses.get(resolvedId)!;
    const mod = memoryStore.courseModules.get(`${resolvedId}:${input.moduleId}`);

    // Regra obrigatória do pré-curso: toda disciplina tem exatamente 10 horas
    const disc: Discipline = {
      id,
      courseId: resolvedId,
      order: nextOrder,
      code: input.code.trim().toUpperCase(),
      moduleId: Number(input.moduleId) || 1,
      moduleTitle: mod?.title,
      title: input.title.trim(),
      hours: PRE_COURSE_DISCIPLINE_HOURS,
      summary: input.summary.trim(),
      competencies: (input.competencies && input.competencies.length > 0)
        ? input.competencies
        : [`Dominar os fundamentos aplicados de ${input.title.trim()}`],
      localMaterialPath: `/cursos/${course.slug}/modulo-${input.moduleId}/${String(nextOrder).padStart(2, '0')}-${slugPart}`,
      totalLessons: 1,
    };

    if (pgPool) {
      await pgPool.query(
        `INSERT INTO disciplines (id, course_id, order_num, code, module_id, title, hours, summary, competencies, local_material_path)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          disc.id,
          resolvedId,
          disc.order,
          disc.code,
          disc.moduleId,
          disc.title,
          PRE_COURSE_DISCIPLINE_HOURS,
          disc.summary,
          JSON.stringify(disc.competencies),
          disc.localMaterialPath,
        ]
      );
      const lessons = this.getDisciplineLessonsDynamic(disc.id);
      for (const l of lessons) {
        await pgPool.query(
          `INSERT INTO lessons (id, discipline_id, order_num, title, summary, steps_config)
           VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING`,
          [l.id, disc.id, l.order, l.title, l.summary, JSON.stringify(l.steps)]
        );
      }
    }

    memoryStore.disciplines.set(disc.id, disc);
    return disc;
  },

  async listCourseTeachers(courseId: string): Promise<Array<{ id: string; name: string; email: string; role: string }>> {
    assertDatabaseAvailable();
    const resolvedId = this.resolveCourseIdSync(courseId);
    if (pgPool) {
      try {
        const res = await pgPool.query(
          `SELECT u.id, u.name, u.email, u.role
           FROM course_teachers ct
           JOIN users u ON u.id = ct.user_id
           WHERE ct.course_id = $1
           ORDER BY u.name ASC`,
          [resolvedId]
        );
        return res.rows;
      } catch {}
    }

    const teacherIds = memoryStore.courseTeachers.get(resolvedId) || new Set<string>();
    const list: Array<{ id: string; name: string; email: string; role: string }> = [];
    for (const uid of teacherIds) {
      const u = memoryStore.users.get(uid);
      if (u) list.push({ id: u.id, name: u.name, email: u.email, role: u.role });
    }
    return list;
  },

  async assignTeacherToCourse(courseId: string, emailOrUserId: string): Promise<{ success: boolean; message: string; teacher?: { id: string; name: string; email: string; role: string } }> {
    assertDatabaseAvailable();
    const resolvedId = this.resolveCourseIdSync(courseId);
    if (!memoryStore.courses.has(resolvedId)) {
      return { success: false, message: 'Curso não encontrado.' };
    }

    let user = await this.findUserById(emailOrUserId).catch(() => null);
    if (!user && emailOrUserId.includes('@')) {
      user = await this.findUserByEmail(emailOrUserId);
      if (!user) {
        // Cria docente pré-cadastrado para vinculação imediata no ambiente
        const cleanEmail = emailOrUserId.trim().toLowerCase();
        const nameGuess = cleanEmail.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
        const newUser: User = {
          id: crypto.randomUUID(),
          email: cleanEmail,
          name: nameGuess || 'Docente CAMPUS IA',
          role: 'professor',
          registration_number: `PROF-${new Date().getFullYear()}-${crypto.randomInt(100, 999)}`,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        if (pgPool) {
          const ins = await pgPool.query(
            `INSERT INTO users (email, name, role, registration_number)
             VALUES ($1, $2, 'professor', $3)
             ON CONFLICT (email) DO UPDATE SET role = CASE WHEN users.role = 'aluno' THEN 'professor' ELSE users.role END
             RETURNING *`,
            [newUser.email, newUser.name, newUser.registration_number]
          );
          user = ins.rows[0];
        } else {
          memoryStore.users.set(newUser.id, newUser);
          user = newUser;
        }
      }
    }

    if (!user) {
      return { success: false, message: 'Informe um e-mail institucional válido ou ID de docente.' };
    }

    if (user.role === 'aluno') {
      user.role = 'professor';
      if (pgPool) {
        await pgPool.query(`UPDATE users SET role = 'professor' WHERE id = $1`, [user.id]);
      }
    }

    if (pgPool) {
      await pgPool.query(
        `INSERT INTO course_teachers (course_id, user_id) VALUES ($1, $2) ON CONFLICT (course_id, user_id) DO NOTHING`,
        [resolvedId, user.id]
      );
    }

    const set = memoryStore.courseTeachers.get(resolvedId) || new Set<string>();
    set.add(user.id);
    memoryStore.courseTeachers.set(resolvedId, set);

    return {
      success: true,
      message: `Docente ${user.name} vinculado ao curso com sucesso.`,
      teacher: { id: user.id, name: user.name, email: user.email, role: user.role },
    };
  },

  async listAllCertificates(courseId?: string): Promise<Certificate[]> {
    assertDatabaseAvailable();
    const resolvedCourseId = courseId ? this.resolveCourseIdSync(courseId) : undefined;

    if (pgPool) {
      try {
        const res = resolvedCourseId
          ? await pgPool.query(
              `SELECT c.*, u.name as user_name FROM certificates c
               JOIN users u ON c.user_id = u.id
               WHERE COALESCE(c.course_id, 'curso-ia') = $1
               ORDER BY c.issued_at DESC`,
              [resolvedCourseId]
            )
          : await pgPool.query(
              `SELECT c.*, u.name as user_name FROM certificates c
               JOIN users u ON c.user_id = u.id
               ORDER BY c.issued_at DESC`
            );
        return res.rows.map((row) => ({
          id: row.id,
          validationCode: row.validation_code,
          userId: row.user_id,
          userName: row.user_name || 'Estudante',
          courseId: row.course_id || AI_COURSE_ID,
          courseTitle: row.course_title,
          totalHours: row.total_hours,
          completionDate: typeof row.completion_date === 'string' ? row.completion_date : new Date(row.completion_date).toISOString().split('T')[0],
          status: row.status,
          issuedAt: row.issued_at,
        }));
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao listar certificados do PostgreSQL:', err);
      }
    }
    return Array.from(memoryStore.certificates.values())
      .filter((c) => !resolvedCourseId || (c.courseId || AI_COURSE_ID) === resolvedCourseId)
      .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime());
  },

  async listAllStudents(courseId: string = AI_COURSE_ID): Promise<Array<{
    id: string;
    name: string;
    email: string;
    registrationNumber?: string;
    role: string;
    createdAt: string;
    courseId: string;
    completedDisciplinesCount: number;
    totalDisciplinesCount: number;
    overallPercent: number;
    hoursCompleted: number;
    totalHoursItemized: number;
    hasCertificate: boolean;
    certificateCode?: string;
  }>> {
    assertDatabaseAvailable();
    const resolvedCourseId = this.resolveCourseIdSync(courseId);
    let studentsList: User[] = [];

    if (pgPool) {
      try {
        const res = await pgPool.query(
          `SELECT id, name, email, registration_number, role, created_at, updated_at
           FROM users WHERE role = 'aluno' ORDER BY name ASC`
        );
        studentsList = res.rows.map((r) => ({
          id: r.id,
          name: r.name,
          email: r.email,
          registration_number: r.registration_number,
          role: r.role,
          created_at: r.created_at,
          updated_at: r.updated_at,
        }));
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao consultar estudantes no PostgreSQL:', err);
      }
    }

    if (studentsList.length === 0) {
      studentsList = Array.from(memoryStore.users.values()).filter((u) => u.role === 'aluno');
    }

    const result = [];
    for (const student of studentsList) {
      const progress = await this.getUserProgress(student.id, resolvedCourseId);
      const approvals = await this.getUserApprovals(student.id, resolvedCourseId);
      const cert = await this.getUserCertificate(student.id, resolvedCourseId);
      const summary = computeAcademicProgressSummary(progress, approvals, resolvedCourseId);

      result.push({
        id: student.id,
        name: student.name,
        email: student.email,
        registrationNumber: student.registration_number,
        role: student.role,
        createdAt: student.created_at,
        courseId: resolvedCourseId,
        completedDisciplinesCount: summary.completedDisciplinesCount,
        totalDisciplinesCount: summary.totalDisciplinesCount,
        overallPercent: summary.overallPercent,
        hoursCompleted: summary.hoursCompleted,
        totalHoursItemized: summary.totalHoursItemized,
        hasCertificate: Boolean(cert),
        certificateCode: cert?.validationCode,
      });
    }

    return result;
  },

  async getStudentDetailedAcademicRecord(studentId: string, courseId: string = AI_COURSE_ID): Promise<any> {
    assertDatabaseAvailable();
    const resolvedCourseId = this.resolveCourseIdSync(courseId);
    const student = await this.findUserById(studentId);
    if (!student) return null;

    const progress = await this.getUserProgress(studentId, resolvedCourseId);
    const approvals = await this.getUserApprovals(studentId, resolvedCourseId);
    const certificate = await this.getUserCertificate(studentId, resolvedCourseId);
    const summary = computeAcademicProgressSummary(progress, approvals, resolvedCourseId);
    const course = memoryStore.courses.get(resolvedCourseId);

    const disciplinesProgress = summary.disciplines.map((d) => ({
      disciplineId: d.disciplineId,
      courseId: resolvedCourseId,
      code: d.code,
      title: d.title,
      moduleId: d.moduleId,
      hours: d.hours,
      approved: d.approved,
      finalGrade: d.finalGrade !== undefined ? d.finalGrade : null,
      completedSteps: d.completedStepsCount,
      totalSteps: d.totalStepsCount,
      percent: d.percent,
    }));

    return {
      courseId: resolvedCourseId,
      courseTitle: course?.title || 'Pré-Curso de Inteligência Artificial',
      student: {
        id: student.id,
        name: student.name,
        email: student.email,
        registrationNumber: student.registration_number,
        role: student.role,
        createdAt: student.created_at,
      },
      disciplines: disciplinesProgress,
      approvedDisciplinesCount: summary.completedDisciplinesCount,
      totalDisciplinesCount: summary.totalDisciplinesCount,
      hoursCompleted: summary.hoursCompleted,
      totalHoursItemized: summary.totalHoursItemized,
      overallPercent: summary.overallPercent,
      certificate,
    };
  },

  // ==============================================================
  // ORIENTADOR VOCACIONAL IA - HISTÓRICO ISOLADO DO TUTOR IA E POR ALUNO
  // ==============================================================
  async getLatestVocationalSession(
    userId: string
  ): Promise<{ session: VocationalSession; messages: VocationalMessage[] } | null> {
    assertDatabaseAvailable();
    if (pgPool) {
      try {
        await ensureVocationalTablesOnPostgres();
        const sessionRes = await pgPool.query(
          `SELECT id, user_id, status, current_stage, diagnosis_json, created_at, updated_at
           FROM vocational_sessions
           WHERE user_id = $1
           ORDER BY updated_at DESC, created_at DESC
           LIMIT 1`,
          [userId]
        );
        if (sessionRes.rows[0]) {
          const row = sessionRes.rows[0];
          const session: VocationalSession = {
            id: row.id,
            userId: row.user_id,
            status: row.status,
            currentStage: Number(row.current_stage),
            diagnosis: row.diagnosis_json || null,
            createdAt: typeof row.created_at === 'string' ? row.created_at : new Date(row.created_at).toISOString(),
            updatedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date(row.updated_at).toISOString(),
          };
          const msgRes = await pgPool.query(
            `SELECT id, session_id, role, content, stage, is_diagnosis, diagnosis_json, created_at
             FROM vocational_messages
             WHERE session_id = $1 AND user_id = $2
             ORDER BY created_at ASC`,
            [session.id, userId]
          );
          const messages: VocationalMessage[] = msgRes.rows.map((m) => ({
            id: m.id,
            sessionId: m.session_id,
            role: m.role,
            content: m.content,
            stage: Number(m.stage),
            isDiagnosis: Boolean(m.is_diagnosis),
            diagnosis: m.diagnosis_json || null,
            timestamp: typeof m.created_at === 'string' ? m.created_at : new Date(m.created_at).toISOString(),
          }));
          return { session, messages };
        }
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao consultar sessão vocacional no PostgreSQL:', err);
      }
    }

    const userSessions = Array.from(memoryStore.vocationalSessions.values())
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    if (userSessions.length === 0) return null;
    const latest = userSessions[0];
    const messages = memoryStore.vocationalMessages
      .filter((m) => m.sessionId === latest.id && m.userId === userId)
      .map(({ userId: _uid, ...msg }) => msg);
    return { session: latest, messages };
  },

  async getVocationalSessionById(
    sessionId: string,
    userId: string
  ): Promise<{ session: VocationalSession; messages: VocationalMessage[] } | null> {
    assertDatabaseAvailable();
    if (pgPool) {
      try {
        await ensureVocationalTablesOnPostgres();
        const sessionRes = await pgPool.query(
          `SELECT id, user_id, status, current_stage, diagnosis_json, created_at, updated_at
           FROM vocational_sessions
           WHERE id = $1 AND user_id = $2
           LIMIT 1`,
          [sessionId, userId]
        );
        if (sessionRes.rows[0]) {
          const row = sessionRes.rows[0];
          const session: VocationalSession = {
            id: row.id,
            userId: row.user_id,
            status: row.status,
            currentStage: Number(row.current_stage),
            diagnosis: row.diagnosis_json || null,
            createdAt: typeof row.created_at === 'string' ? row.created_at : new Date(row.created_at).toISOString(),
            updatedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date(row.updated_at).toISOString(),
          };
          const msgRes = await pgPool.query(
            `SELECT id, session_id, role, content, stage, is_diagnosis, diagnosis_json, created_at
             FROM vocational_messages
             WHERE session_id = $1 AND user_id = $2
             ORDER BY created_at ASC`,
            [session.id, userId]
          );
          const messages: VocationalMessage[] = msgRes.rows.map((m) => ({
            id: m.id,
            sessionId: m.session_id,
            role: m.role,
            content: m.content,
            stage: Number(m.stage),
            isDiagnosis: Boolean(m.is_diagnosis),
            diagnosis: m.diagnosis_json || null,
            timestamp: typeof m.created_at === 'string' ? m.created_at : new Date(m.created_at).toISOString(),
          }));
          return { session, messages };
        }
        return null;
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao consultar sessão vocacional por ID no PostgreSQL:', err);
      }
    }

    const session = memoryStore.vocationalSessions.get(sessionId);
    if (!session || session.userId !== userId) return null;
    const messages = memoryStore.vocationalMessages
      .filter((m) => m.sessionId === session.id && m.userId === userId)
      .map(({ userId: _uid, ...msg }) => msg);
    return { session, messages };
  },

  async createVocationalSession(
    userId: string,
    initialGreeting: string
  ): Promise<{ session: VocationalSession; messages: VocationalMessage[] }> {
    assertDatabaseAvailable();
    const now = new Date().toISOString();
    const session: VocationalSession = {
      id: crypto.randomUUID(),
      userId,
      status: 'in_progress',
      currentStage: 1,
      diagnosis: null,
      createdAt: now,
      updatedAt: now,
    };

    const greetingMsg: StoredVocationalMessage = {
      id: crypto.randomUUID(),
      sessionId: session.id,
      userId,
      role: 'assistant',
      content: initialGreeting,
      stage: 1,
      isDiagnosis: false,
      diagnosis: null,
      timestamp: now,
    };

    if (pgPool) {
      try {
        await ensureVocationalTablesOnPostgres();
        await pgPool.query(
          `INSERT INTO vocational_sessions (id, user_id, status, current_stage, diagnosis_json, created_at, updated_at)
           VALUES ($1, $2, $3, $4, NULL, $5, $5)`,
          [session.id, userId, session.status, session.currentStage, now]
        );
        await pgPool.query(
          `INSERT INTO vocational_messages (id, session_id, user_id, role, content, stage, is_diagnosis, diagnosis_json, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, false, NULL, $7)`,
          [greetingMsg.id, session.id, userId, greetingMsg.role, greetingMsg.content, greetingMsg.stage, now]
        );
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao criar sessão vocacional no PostgreSQL:', err);
      }
    }

    memoryStore.vocationalSessions.set(session.id, session);
    memoryStore.vocationalMessages.push(greetingMsg);

    const { userId: _uid, ...publicGreeting } = greetingMsg;
    return { session, messages: [publicGreeting] };
  },

  async addVocationalMessage(params: {
    sessionId: string;
    userId: string;
    role: 'user' | 'assistant';
    content: string;
    stage: number;
    isDiagnosis?: boolean;
    diagnosis?: VocationalDiagnosis | null;
  }): Promise<VocationalMessage> {
    assertDatabaseAvailable();
    const now = new Date().toISOString();
    const msg: StoredVocationalMessage = {
      id: crypto.randomUUID(),
      sessionId: params.sessionId,
      userId: params.userId,
      role: params.role,
      content: params.content,
      stage: params.stage,
      isDiagnosis: Boolean(params.isDiagnosis),
      diagnosis: params.diagnosis || null,
      timestamp: now,
    };

    if (pgPool) {
      try {
        await ensureVocationalTablesOnPostgres();
        await pgPool.query(
          `INSERT INTO vocational_messages (id, session_id, user_id, role, content, stage, is_diagnosis, diagnosis_json, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            msg.id,
            msg.sessionId,
            msg.userId,
            msg.role,
            msg.content,
            msg.stage,
            msg.isDiagnosis,
            msg.diagnosis ? JSON.stringify(msg.diagnosis) : null,
            now,
          ]
        );
        await pgPool.query(
          `UPDATE vocational_sessions SET current_stage = $1, updated_at = $2 WHERE id = $3 AND user_id = $4`,
          [params.stage, now, params.sessionId, params.userId]
        );
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao salvar mensagem vocacional no PostgreSQL:', err);
      }
    }

    memoryStore.vocationalMessages.push(msg);
    const existingSession = memoryStore.vocationalSessions.get(params.sessionId);
    if (existingSession && existingSession.userId === params.userId) {
      existingSession.currentStage = params.stage;
      existingSession.updatedAt = now;
    }

    const { userId: _uid, ...publicMsg } = msg;
    return publicMsg;
  },

  async completeVocationalSession(
    sessionId: string,
    userId: string,
    diagnosis: VocationalDiagnosis
  ): Promise<VocationalSession | null> {
    assertDatabaseAvailable();
    const now = new Date().toISOString();

    if (pgPool) {
      try {
        await ensureVocationalTablesOnPostgres();
        await pgPool.query(
          `UPDATE vocational_sessions
           SET status = 'completed', current_stage = 7, diagnosis_json = $1, updated_at = $2
           WHERE id = $3 AND user_id = $4`,
          [JSON.stringify(diagnosis), now, sessionId, userId]
        );
      } catch (err) {
        console.warn('⚠️ [DB] Erro ao concluir sessão vocacional no PostgreSQL:', err);
      }
    }

    const session = memoryStore.vocationalSessions.get(sessionId);
    if (session && session.userId === userId) {
      session.status = 'completed';
      session.currentStage = 7;
      session.diagnosis = diagnosis;
      session.updatedAt = now;
      return session;
    }
    return null;
  },

  async logAudit(userId: string | undefined, action: string, resource: string, ip?: string, details?: any) {
    memoryStore.auditLogs.push({
      id: crypto.randomUUID(),
      userId,
      action,
      resource,
      ip,
      details,
      timestamp: new Date().toISOString(),
    });
  },

  // ==============================================================
  // TRABALHOS ACADÊMICOS (ISOLADOS POR CURSO + IMAGENS BYTEA)
  // ==============================================================
  async listAcademicWorks(params: { page?: number; limit?: number; search?: string; courseId?: string }): Promise<{
    works: AcademicWork[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  }> {
    assertDatabaseAvailable();
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(params.limit) || 20));
    const offset = (page - 1) * limit;
    const search = (params.search || '').trim();
    const resolvedCourseId = params.courseId && params.courseId !== 'all'
      ? this.resolveCourseIdSync(params.courseId)
      : undefined;

    if (pgPool) {
      await ensureAcademicWorksTablesOnPostgres();

      const conditions: string[] = [];
      const countParams: any[] = [];
      if (resolvedCourseId) {
        countParams.push(resolvedCourseId);
        conditions.push(`COALESCE(course_id, 'curso-ia') = $${countParams.length}`);
      }
      if (search) {
        countParams.push(`%${search}%`);
        conditions.push(`(title ILIKE $${countParams.length} OR authors ILIKE $${countParams.length} OR COALESCE(description, '') ILIKE $${countParams.length})`);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const countRes = await pgPool.query(
        `SELECT COUNT(*)::int AS total FROM academic_works ${whereClause}`,
        countParams
      );
      const total = countRes.rows[0]?.total ?? 0;

      const listParams = [...countParams, limit, offset];
      const limitPlaceholder = `$${countParams.length + 1}`;
      const offsetPlaceholder = `$${countParams.length + 2}`;

      const rowsRes = await pgPool.query(
        `SELECT id, course_id, title, authors, description, work_url, cover_image_url,
                (cover_image_data IS NOT NULL) AS has_image_data,
                created_by, updated_by, created_at, updated_at
         FROM academic_works
         ${whereClause}
         ORDER BY created_at DESC, id ASC
         LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
        listParams
      );

      const works: AcademicWork[] = rowsRes.rows.map((r) => {
        const updatedAtIso = typeof r.updated_at === 'string' ? r.updated_at : new Date(r.updated_at).toISOString();
        const createdAtIso = typeof r.created_at === 'string' ? r.created_at : new Date(r.created_at).toISOString();
        const hasImageData = Boolean(r.has_image_data);
        return {
          id: r.id,
          courseId: r.course_id || AI_COURSE_ID,
          title: r.title,
          authors: r.authors,
          description: r.description || null,
          workUrl: r.work_url,
          coverImageUrl: hasImageData
            ? `/api/v1/academic-works/${r.id}/image?v=${new Date(updatedAtIso).getTime()}`
            : r.cover_image_url || null,
          hasCustomImage: hasImageData || Boolean(r.cover_image_url),
          createdBy: r.created_by || null,
          updatedBy: r.updated_by || null,
          createdAt: createdAtIso,
          updatedAt: updatedAtIso,
        };
      });

      const totalPages = Math.max(1, Math.ceil(total / limit));
      return {
        works,
        total,
        page,
        limit,
        totalPages,
        hasMore: page * limit < total,
      };
    }

    const searchLower = search.toLowerCase();
    const allItems = Array.from(memoryStore.academicWorks.values())
      .filter((item) => {
        if (resolvedCourseId && (item.courseId || AI_COURSE_ID) !== resolvedCourseId) return false;
        if (!searchLower) return true;
        return (
          item.title.toLowerCase().includes(searchLower) ||
          item.authors.toLowerCase().includes(searchLower) ||
          (item.description || '').toLowerCase().includes(searchLower)
        );
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const total = allItems.length;
    const paged = allItems.slice(offset, offset + limit).map(({ imageBuffer: _buf, imageMime: _mime, ...pub }) => pub);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      works: paged,
      total,
      page,
      limit,
      totalPages,
      hasMore: page * limit < total,
    };
  },

  async getAcademicWorkById(id: string): Promise<AcademicWork | null> {
    assertDatabaseAvailable();
    if (pgPool) {
      await ensureAcademicWorksTablesOnPostgres();
      const res = await pgPool.query(
        `SELECT id, course_id, title, authors, description, work_url, cover_image_url,
                (cover_image_data IS NOT NULL) AS has_image_data,
                created_by, updated_by, created_at, updated_at
         FROM academic_works WHERE id = $1 LIMIT 1`,
        [id]
      );
      if (!res.rows[0]) return null;
      const r = res.rows[0];
      const updatedAtIso = typeof r.updated_at === 'string' ? r.updated_at : new Date(r.updated_at).toISOString();
      const createdAtIso = typeof r.created_at === 'string' ? r.created_at : new Date(r.created_at).toISOString();
      const hasImageData = Boolean(r.has_image_data);
      return {
        id: r.id,
        courseId: r.course_id || AI_COURSE_ID,
        title: r.title,
        authors: r.authors,
        description: r.description || null,
        workUrl: r.work_url,
        coverImageUrl: hasImageData
          ? `/api/v1/academic-works/${r.id}/image?v=${new Date(updatedAtIso).getTime()}`
          : r.cover_image_url || null,
        hasCustomImage: hasImageData || Boolean(r.cover_image_url),
        createdBy: r.created_by || null,
        updatedBy: r.updated_by || null,
        createdAt: createdAtIso,
        updatedAt: updatedAtIso,
      };
    }

    const found = memoryStore.academicWorks.get(id);
    if (!found) return null;
    const { imageBuffer: _buf, imageMime: _mime, ...pub } = found;
    return pub;
  },

  async getAcademicWorkImage(id: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
    assertDatabaseAvailable();
    if (pgPool) {
      await ensureAcademicWorksTablesOnPostgres();
      const res = await pgPool.query(
        `SELECT cover_image_data, cover_image_mime FROM academic_works WHERE id = $1 LIMIT 1`,
        [id]
      );
      const row = res.rows[0];
      if (row && row.cover_image_data && row.cover_image_mime) {
        return {
          buffer: Buffer.isBuffer(row.cover_image_data)
            ? row.cover_image_data
            : Buffer.from(row.cover_image_data),
          mimeType: row.cover_image_mime,
        };
      }
      return null;
    }

    const found = memoryStore.academicWorks.get(id);
    if (found && found.imageBuffer && found.imageMime) {
      return {
        buffer: found.imageBuffer,
        mimeType: found.imageMime,
      };
    }
    return null;
  },

  async createAcademicWork(input: {
    courseId?: string;
    title: string;
    authors: string;
    description?: string | null;
    workUrl: string;
    imageBuffer?: Buffer | null;
    imageMime?: string | null;
    userId: string;
  }): Promise<AcademicWork> {
    assertDatabaseAvailable();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const courseId = this.resolveCourseIdSync(input.courseId || AI_COURSE_ID);
    const hasImage = Boolean(input.imageBuffer && input.imageMime);
    const coverImageUrl = hasImage ? `/api/v1/academic-works/${id}/image?v=${new Date(now).getTime()}` : null;

    if (pgPool) {
      await ensureAcademicWorksTablesOnPostgres();
      const userCheck = await pgPool.query('SELECT id FROM users WHERE id = $1 LIMIT 1', [input.userId]);
      const safeUserId = userCheck.rows[0]?.id || null;

      await pgPool.query(
        `INSERT INTO academic_works
          (id, course_id, title, authors, description, work_url, cover_image_url, cover_image_data, cover_image_mime, created_by, updated_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NULL, $7, $8, $9, $9, $10, $10)`,
        [
          id,
          courseId,
          input.title,
          input.authors,
          input.description || null,
          input.workUrl,
          input.imageBuffer || null,
          input.imageMime || null,
          safeUserId,
          now,
        ]
      );
    }

    const stored: StoredAcademicWork = {
      id,
      courseId,
      title: input.title,
      authors: input.authors,
      description: input.description || null,
      workUrl: input.workUrl,
      coverImageUrl,
      hasCustomImage: hasImage,
      createdBy: input.userId,
      updatedBy: input.userId,
      createdAt: now,
      updatedAt: now,
      imageBuffer: input.imageBuffer || null,
      imageMime: input.imageMime || null,
    };

    memoryStore.academicWorks.set(id, stored);
    const { imageBuffer: _buf, imageMime: _mime, ...pub } = stored;
    return pub;
  },

  async updateAcademicWork(
    id: string,
    input: {
      title: string;
      authors: string;
      description?: string | null;
      workUrl: string;
      imageBuffer?: Buffer | null;
      imageMime?: string | null;
      removeCoverImage?: boolean;
      userId: string;
    }
  ): Promise<AcademicWork | null> {
    assertDatabaseAvailable();
    const now = new Date().toISOString();

    if (pgPool) {
      await ensureAcademicWorksTablesOnPostgres();
      const existingRes = await pgPool.query(
        `SELECT id, cover_image_url, (cover_image_data IS NOT NULL) AS has_image_data
         FROM academic_works WHERE id = $1 LIMIT 1`,
        [id]
      );
      if (!existingRes.rows[0]) return null;

      const userCheck = await pgPool.query('SELECT id FROM users WHERE id = $1 LIMIT 1', [input.userId]);
      const safeUserId = userCheck.rows[0]?.id || null;

      const hasNewImage = Boolean(input.imageBuffer && input.imageMime);

      if (hasNewImage) {
        await pgPool.query(
          `UPDATE academic_works
           SET title = $1, authors = $2, description = $3, work_url = $4,
               cover_image_url = NULL, cover_image_data = $5, cover_image_mime = $6,
               updated_by = $7, updated_at = $8
           WHERE id = $9`,
          [
            input.title,
            input.authors,
            input.description || null,
            input.workUrl,
            input.imageBuffer,
            input.imageMime,
            safeUserId,
            now,
            id,
          ]
        );
      } else if (input.removeCoverImage) {
        await pgPool.query(
          `UPDATE academic_works
           SET title = $1, authors = $2, description = $3, work_url = $4,
               cover_image_url = NULL, cover_image_data = NULL, cover_image_mime = NULL,
               updated_by = $5, updated_at = $6
           WHERE id = $7`,
          [input.title, input.authors, input.description || null, input.workUrl, safeUserId, now, id]
        );
      } else {
        await pgPool.query(
          `UPDATE academic_works
           SET title = $1, authors = $2, description = $3, work_url = $4,
               updated_by = $5, updated_at = $6
           WHERE id = $7`,
          [input.title, input.authors, input.description || null, input.workUrl, safeUserId, now, id]
        );
      }

      return this.getAcademicWorkById(id);
    }

    const existing = memoryStore.academicWorks.get(id);
    if (!existing) return null;

    const hasNewImage = Boolean(input.imageBuffer && input.imageMime);
    let nextBuffer = existing.imageBuffer || null;
    let nextMime = existing.imageMime || null;
    let nextCoverUrl = existing.coverImageUrl || null;

    if (hasNewImage) {
      nextBuffer = input.imageBuffer!;
      nextMime = input.imageMime!;
      nextCoverUrl = `/api/v1/academic-works/${id}/image?v=${new Date(now).getTime()}`;
    } else if (input.removeCoverImage) {
      nextBuffer = null;
      nextMime = null;
      nextCoverUrl = null;
    }

    const updated: StoredAcademicWork = {
      ...existing,
      title: input.title,
      authors: input.authors,
      description: input.description || null,
      workUrl: input.workUrl,
      coverImageUrl: nextCoverUrl,
      hasCustomImage: Boolean(nextCoverUrl),
      updatedBy: input.userId,
      updatedAt: now,
      imageBuffer: nextBuffer,
      imageMime: nextMime,
    };

    memoryStore.academicWorks.set(id, updated);
    const { imageBuffer: _buf, imageMime: _mime, ...pub } = updated;
    return pub;
  },

  async deleteAcademicWork(id: string): Promise<boolean> {
    assertDatabaseAvailable();

    if (pgPool) {
      await ensureAcademicWorksTablesOnPostgres();
      const res = await pgPool.query('DELETE FROM academic_works WHERE id = $1 RETURNING id', [id]);
      memoryStore.academicWorks.delete(id);
      return res.rowCount !== null && res.rowCount > 0;
    }

    return memoryStore.academicWorks.delete(id);
  },

  async getDisciplineFinalExamQuestions(disciplineId: string): Promise<FinalExamQuestion[]> {
    assertDatabaseAvailable();
    const discipline = findDisciplineFromStore(disciplineId) || Array.from(memoryStore.disciplines.values())[0];
    const baseQuiz = getDisciplineQuiz(discipline.id) || getDisciplineQuiz(discipline.code);
    const isClinical = (discipline.courseId || AI_COURSE_ID) === 'curso-analises-clinicas';
    const questions: FinalExamQuestion[] = [];

    for (let i = 0; i < 10; i++) {
      if (baseQuiz && i < baseQuiz.questions.length) {
        questions.push({
          id: `${discipline.id}-final-q${i + 1}`,
          disciplineId: discipline.id,
          questionNumber: i + 1,
          question: baseQuiz.questions[i].question,
          options: baseQuiz.questions[i].options,
        });
      } else {
        const comp = discipline.competencies[i % Math.max(1, discipline.competencies.length)] || discipline.summary;
        questions.push({
          id: `${discipline.id}-final-q${i + 1}`,
          disciplineId: discipline.id,
          questionNumber: i + 1,
          question: `${i + 1}. No componente curricular ${discipline.title} (${discipline.code}), qual alternativa representa a aplicação correta de: "${comp}"?`,
          options: isClinical
            ? [
                `Executar "${comp}" seguindo POPs, biossegurança (NR-32), controle interno da qualidade e rastreabilidade do paciente.`,
                'Dispensar protocolos operacionais, identificação de amostras e registro de controles internos.',
                'Substituir os padrões técnicos laboratoriais por procedimentos improvisados sem rastreabilidade.',
              ]
            : [
                `Aplicar "${comp}" seguindo boas práticas de engenharia, validação de dados e reprodutibilidade.`,
                'Ignorar a validação experimental e depender exclusivamente de heurísticas não documentadas.',
                'Desacoplar completamente o modelo das métricas de avaliação e requisitos de segurança.',
              ],
        });
      }
    }
    return questions;
  },

  async gradeFinalExam(
    userId: string,
    disciplineId: string,
    answers: number[]
  ): Promise<{ score: number; passed: boolean; feedback: string }> {
    assertDatabaseAvailable();
    const discipline = findDisciplineFromStore(disciplineId);
    if (!discipline) {
      const error: any = new Error('Componente curricular não localizado.');
      error.status = 404;
      throw error;
    }

    const courseId = discipline.courseId || AI_COURSE_ID;
    const baseQuiz = getDisciplineQuiz(discipline.id) || getDisciplineQuiz(discipline.code);
    const expectedAnswers: number[] = [];
    for (let i = 0; i < 10; i++) {
      if (baseQuiz && i < baseQuiz.correctAnswers.length) {
        expectedAnswers.push(baseQuiz.correctAnswers[i]);
      } else {
        expectedAnswers.push(0);
      }
    }

    let correctCount = 0;
    expectedAnswers.forEach((ans, idx) => {
      if (answers[idx] === ans) correctCount++;
    });

    const score = Number(((correctCount / 10) * 10).toFixed(1));
    const passed = score >= 7.0;

    if (passed) {
      const approvalRecord: DisciplineApproval = {
        userId,
        courseId,
        disciplineId: discipline.id,
        approved: true,
        finalGrade: score,
        approvedAt: new Date().toISOString(),
      };
      if (pgPool) {
        await pgPool.query(
          `INSERT INTO discipline_approvals (user_id, course_id, discipline_id, approved, final_grade, approved_at)
           VALUES ($1, $2, $3, true, $4, NOW())
           ON CONFLICT (user_id, discipline_id)
           DO UPDATE SET course_id = EXCLUDED.course_id, approved = true, final_grade = EXCLUDED.final_grade, approved_at = NOW()`,
          [userId, courseId, discipline.id, score]
        );
      }
      memoryStore.disciplineApprovals.set(`${userId}:${discipline.id}`, approvalRecord);
    }

    return {
      score,
      passed,
      feedback: passed
        ? `Aprovado na Avaliação Final de ${discipline.title} com nota ${score.toFixed(1)} / 10,0.`
        : `Nota ${score.toFixed(1)} insuficiente (mínimo 7,0). Revise os conteúdos da disciplina e tente novamente.`,
    };
  },
};
