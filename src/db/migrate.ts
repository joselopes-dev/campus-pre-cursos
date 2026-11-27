import pg from 'pg';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import {
  COURSES,
  ALL_MODULES,
  ALL_DISCIPLINES,
  AI_COURSE_ID,
  PRE_COURSE_DISCIPLINE_HOURS,
  getDisciplineLessons,
} from './seed-data.ts';
import { INITIAL_ACADEMIC_WORKS, CLINICAL_ACADEMIC_WORKS } from './academic-works-seed.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carrega .env
dotenv.config();

const connectionString = process.env.DATABASE_URL;

// Detecção do ambiente de execução Render.com
const isRenderEnvironment = Boolean(
  process.env.RENDER === 'true' ||
  Boolean(process.env.RENDER_SERVICE_ID) ||
  process.env.IS_RENDER === 'true' ||
  process.env.FORCE_MIGRATE === 'true'
);

export async function runMigrations() {
  console.log('🔄 [Migrate] Verificando ambiente para migrações do banco...');

  // Conectar e executar migração de banco exclusivamente no Render
  if (!isRenderEnvironment) {
    console.log('ℹ️ [Migrate] Ambiente local detectado. O banco de dados PostgreSQL é conectado exclusivamente no Render. Migração ignorada no ambiente local.');
    return { success: true, reason: 'LOCAL_SKIP_MIGRATE_RENDER_ONLY' };
  }

  if (!connectionString || connectionString.includes('localhost:5432/lms_ia')) {
    console.warn('⚠️ [Migrate] Executando no Render, porém DATABASE_URL não foi definida. Migração ignorada.');
    return { success: false, reason: 'DATABASE_URL_NOT_SET' };
  }

  console.log('🚀 [Migrate] Ambiente Render detectado. Iniciando conexão e migrações no PostgreSQL...');

  const pool = new pg.Pool({
    connectionString,
    ssl: { rejectUnauthorized: false }, // Render PostgreSQL exige SSL com rejectUnauthorized: false
    connectionTimeoutMillis: 10000,
  });

  const client = await pool.connect();

  try {
    console.log('🔌 [Migrate] Conectado ao PostgreSQL com sucesso.');
    await client.query('BEGIN');

    // Executa arquivo SQL 001
    const migrationSqlPath = path.join(__dirname, 'migrations', '001_initial_schema.sql');
    if (fs.existsSync(migrationSqlPath)) {
      const sql = fs.readFileSync(migrationSqlPath, 'utf8');
      await client.query(sql);
      console.log('✅ [Migrate] 001_initial_schema.sql aplicado.');
    }

    // Executa arquivo SQL 002 (Orientador Vocacional IA - aditivo e não destrutivo)
    const migration002Path = path.join(__dirname, 'migrations', '002_vocational_counselor.sql');
    if (fs.existsSync(migration002Path)) {
      const sql002 = fs.readFileSync(migration002Path, 'utf8');
      await client.query(sql002);
      console.log('✅ [Migrate] 002_vocational_counselor.sql aplicado.');
    }

    // Executa arquivo SQL 003 (Trabalhos Acadêmicos - aditivo e não destrutivo)
    const migration003Path = path.join(__dirname, 'migrations', '003_academic_works.sql');
    if (fs.existsSync(migration003Path)) {
      const sql003 = fs.readFileSync(migration003Path, 'utf8');
      await client.query(sql003);
      console.log('✅ [Migrate] 003_academic_works.sql aplicado.');
    }

    // Executa arquivo SQL 004 (Arquitetura Multi-Cursos - estritamente aditiva e não destrutiva)
    const migration004Path = path.join(__dirname, 'migrations', '004_multi_courses.sql');
    if (fs.existsSync(migration004Path)) {
      const sql004 = fs.readFileSync(migration004Path, 'utf8');
      await client.query(sql004);
      console.log('✅ [Migrate] 004_multi_courses.sql aplicado.');
    }

    // Seed inicial dos trabalhos acadêmicos (preservando registros existentes)
    const seedCheck = await client.query('SELECT id FROM academic_works_seed_state WHERE id = 1');
    if (seedCheck.rows.length === 0) {
      const countRes = await client.query('SELECT COUNT(*)::int AS total FROM academic_works');
      if ((countRes.rows[0]?.total ?? 0) === 0) {
        for (const item of INITIAL_ACADEMIC_WORKS) {
          await client.query(
            `INSERT INTO academic_works (id, course_id, title, authors, description, work_url, cover_image_url, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
             ON CONFLICT (id) DO NOTHING`,
            [item.id, item.courseId || AI_COURSE_ID, item.title, item.authors, item.description, item.workUrl, item.coverImageUrl, item.createdAt]
          );
        }
        console.log(`✅ [Migrate] Seed inicial de ${INITIAL_ACADEMIC_WORKS.length} trabalhos acadêmicos de IA inserido.`);
      }
      await client.query('INSERT INTO academic_works_seed_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING');
    }

    // Seed aditivo de trabalhos acadêmicos de Análises Clínicas (apenas se ainda não houver works do curso)
    const clinicalWorksRes = await client.query(
      `SELECT COUNT(*)::int AS total FROM academic_works WHERE course_id = $1`,
      ['curso-analises-clinicas']
    );
    if ((clinicalWorksRes.rows[0]?.total ?? 0) === 0) {
      for (const item of CLINICAL_ACADEMIC_WORKS) {
        await client.query(
          `INSERT INTO academic_works (id, course_id, title, authors, description, work_url, cover_image_url, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
           ON CONFLICT (id) DO NOTHING`,
          [item.id, item.courseId || 'curso-analises-clinicas', item.title, item.authors, item.description, item.workUrl, item.coverImageUrl, item.createdAt]
        );
      }
      console.log(`✅ [Migrate] Seed aditivo de ${CLINICAL_ACADEMIC_WORKS.length} trabalhos de Análises Clínicas inserido.`);
    }

    // Seed/Upsert dos cursos
    for (const c of COURSES) {
      await client.query(
        `INSERT INTO courses (id, slug, title, short_title, badge, description, accent_color, official_matrix_reference, discipline_hours, is_active, order_num)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (id) DO UPDATE SET
           slug = EXCLUDED.slug,
           title = EXCLUDED.title,
           short_title = EXCLUDED.short_title,
           badge = EXCLUDED.badge,
           description = EXCLUDED.description,
           accent_color = EXCLUDED.accent_color,
           official_matrix_reference = EXCLUDED.official_matrix_reference,
           discipline_hours = EXCLUDED.discipline_hours,
           is_active = EXCLUDED.is_active,
           order_num = EXCLUDED.order_num,
           updated_at = CURRENT_TIMESTAMP`,
        [
          c.id,
          c.slug,
          c.title,
          c.shortTitle,
          c.badge,
          c.description,
          c.accentColor,
          c.officialMatrixReference || null,
          PRE_COURSE_DISCIPLINE_HOURS,
          c.isActive,
          c.order,
        ]
      );
    }

    // Seed/Upsert dos módulos por curso
    for (const m of ALL_MODULES) {
      await client.query(
        `INSERT INTO course_modules (id, course_id, code, title, subtitle, description, order_num, is_single_stage)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (course_id, id) DO UPDATE SET
           code = EXCLUDED.code,
           title = EXCLUDED.title,
           subtitle = EXCLUDED.subtitle,
           description = EXCLUDED.description,
           order_num = EXCLUDED.order_num,
           is_single_stage = EXCLUDED.is_single_stage`,
        [
          m.id,
          m.courseId || AI_COURSE_ID,
          m.code || `MOD-${m.id}`,
          m.title,
          m.subtitle,
          m.description,
          m.order,
          Boolean(m.isSingleStage),
        ]
      );
    }

    // Seed/Upsert de todos os componentes curriculares (20 de IA + 20 de Análises Clínicas, sempre 10h cada)
    for (const d of ALL_DISCIPLINES) {
      await client.query(
        `INSERT INTO disciplines (id, course_id, order_num, code, module_id, title, hours, summary, competencies, local_material_path)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (id) DO UPDATE SET
           course_id = EXCLUDED.course_id,
           order_num = EXCLUDED.order_num,
           code = EXCLUDED.code,
           module_id = EXCLUDED.module_id,
           title = EXCLUDED.title,
           hours = EXCLUDED.hours,
           summary = EXCLUDED.summary,
           competencies = EXCLUDED.competencies,
           local_material_path = EXCLUDED.local_material_path`,
        [
          d.id,
          d.courseId || AI_COURSE_ID,
          d.order,
          d.code,
          d.moduleId,
          d.title,
          PRE_COURSE_DISCIPLINE_HOURS,
          d.summary,
          JSON.stringify(d.competencies),
          d.localMaterialPath,
        ]
      );

      // Seed das aulas de cada disciplina (apenas a Aula 01)
      const lessons = getDisciplineLessons(d.id);
      await client.query('DELETE FROM lessons WHERE discipline_id = $1 AND order_num > $2', [d.id, lessons.length]);
      for (const lesson of lessons) {
        await client.query(
          `INSERT INTO lessons (id, discipline_id, order_num, title, summary, steps_config)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (id) DO UPDATE SET
             order_num = EXCLUDED.order_num,
             title = EXCLUDED.title,
             summary = EXCLUDED.summary,
             steps_config = EXCLUDED.steps_config`,
          [
            lesson.id,
            d.id,
            lesson.order,
            lesson.title,
            lesson.summary,
            JSON.stringify(lesson.steps),
          ]
        );
      }
    }

    await client.query('COMMIT');
    console.log(`✅ [Migrate] Seed multi-curso concluído (${COURSES.length} cursos, ${ALL_DISCIPLINES.length} componentes curriculares).`);
    return { success: true };
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('❌ [Migrate] Erro ao executar migração:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Execução direta via CLI (npm run migrate)
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runMigrations()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

