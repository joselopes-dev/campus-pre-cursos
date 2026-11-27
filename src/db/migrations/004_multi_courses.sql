-- =====================================================================
-- MIGRAÇÃO 004: ARQUITETURA MULTI-CURSOS E NOVO PRÉ-CURSO ANÁLISES CLÍNICAS
-- Estritamente aditiva e não destrutiva: preserva tabelas, usuários,
-- aprovações, progresso, certificados e histórico existentes em 'curso-ia'.
-- =====================================================================

-- 1. TABELA DE CURSOS
CREATE TABLE IF NOT EXISTS courses (
    id VARCHAR(64) PRIMARY KEY,
    slug VARCHAR(128) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    short_title VARCHAR(160) NOT NULL,
    badge VARCHAR(16) NOT NULL DEFAULT 'IA',
    description TEXT NOT NULL,
    accent_color VARCHAR(32) NOT NULL DEFAULT 'indigo',
    official_matrix_reference TEXT,
    discipline_hours INTEGER NOT NULL DEFAULT 10,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    order_num INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. TABELA DE MÓDULOS POR CURSO
CREATE TABLE IF NOT EXISTS course_modules (
    id INTEGER NOT NULL,
    course_id VARCHAR(64) NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    code VARCHAR(64) NOT NULL,
    title VARCHAR(255) NOT NULL,
    subtitle TEXT,
    description TEXT,
    order_num INTEGER NOT NULL DEFAULT 1,
    is_single_stage BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (course_id, id)
);

CREATE INDEX IF NOT EXISTS idx_course_modules_course ON course_modules(course_id, order_num);

-- 3. VÍNCULO DOCENTE POR CURSO E MATRÍCULAS POR CURSO
CREATE TABLE IF NOT EXISTS course_teachers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id VARCHAR(64) NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_course_teacher UNIQUE(course_id, user_id)
);

CREATE TABLE IF NOT EXISTS course_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id VARCHAR(64) NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_course_enrollment UNIQUE(course_id, user_id)
);

-- 4. EVOLUÇÃO NÃO DESTRUTIVA DE DISCIPLINES
ALTER TABLE disciplines ADD COLUMN IF NOT EXISTS course_id VARCHAR(64) NOT NULL DEFAULT 'curso-ia';
ALTER TABLE disciplines DROP CONSTRAINT IF EXISTS disciplines_order_num_key;
ALTER TABLE disciplines DROP CONSTRAINT IF EXISTS disciplines_module_id_check;

DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN (
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'disciplines'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%module_id%'
  ) LOOP
    EXECUTE 'ALTER TABLE disciplines DROP CONSTRAINT IF EXISTS ' || quote_ident(r.conname);
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'disciplines'::regclass AND conname = 'disciplines_module_id_positive'
  ) THEN
    ALTER TABLE disciplines ADD CONSTRAINT disciplines_module_id_positive CHECK (module_id >= 1);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_disciplines_course ON disciplines(course_id, module_id, order_num);
CREATE UNIQUE INDEX IF NOT EXISTS uq_disciplines_course_order ON disciplines(course_id, order_num);

-- 5. ISOLAMENTO DE DADOS POR CURSO EM PROGRESSO, APROVAÇÕES, CERTIFICADOS, CHAT E TRABALHOS
ALTER TABLE student_progress ADD COLUMN IF NOT EXISTS course_id VARCHAR(64) NOT NULL DEFAULT 'curso-ia';
CREATE INDEX IF NOT EXISTS idx_student_progress_course_user ON student_progress(course_id, user_id);

ALTER TABLE discipline_approvals ADD COLUMN IF NOT EXISTS course_id VARCHAR(64) NOT NULL DEFAULT 'curso-ia';
CREATE INDEX IF NOT EXISTS idx_discipline_approvals_course_user ON discipline_approvals(course_id, user_id);

ALTER TABLE certificates ADD COLUMN IF NOT EXISTS course_id VARCHAR(64) NOT NULL DEFAULT 'curso-ia';
CREATE INDEX IF NOT EXISTS idx_certificates_course_user ON certificates(course_id, user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_certificates_user_course ON certificates(user_id, course_id);

ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS course_id VARCHAR(64) NOT NULL DEFAULT 'curso-ia';
CREATE INDEX IF NOT EXISTS idx_chat_messages_course_user ON chat_messages(course_id, user_id, created_at);

ALTER TABLE academic_works ADD COLUMN IF NOT EXISTS course_id VARCHAR(64) NOT NULL DEFAULT 'curso-ia';
CREATE INDEX IF NOT EXISTS idx_academic_works_course ON academic_works(course_id, created_at DESC);
