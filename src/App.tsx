import React, { useState, useEffect, useCallback } from 'react';
import { User, Discipline, UserRole, Course, Module } from './types/index.ts';
import { Header, AppTab } from './components/Header.tsx';
import { CourseSelectionGrid } from './components/CourseSelectionGrid.tsx';
import { Dashboard } from './components/Dashboard.tsx';
import { CurriculumCatalog } from './components/CurriculumCatalog.tsx';
import { Classroom } from './components/Classroom.tsx';
import { TutorIAChat } from './components/TutorIAChat.tsx';
import { VocationalCounselorChat } from './components/VocationalCounselorChat.tsx';
import { CertificatesModal } from './components/CertificatesModal.tsx';
import { AcademicManagement } from './components/AcademicManagement.tsx';
import { SystemAuditModal } from './components/SystemAuditModal.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { VLibrasWidget } from './components/VLibrasWidget.tsx';
import { AcademicWorksPage } from './components/AcademicWorksPage.tsx';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('cursos');
  const [courses, setCourses] = useState<Course[]>([]);
  const [activeCourseId, setActiveCourseId] = useState<string>('curso-ia');
  const [courseModules, setCourseModules] = useState<Module[]>([]);
  const [selectedDisciplineId, setSelectedDisciplineId] = useState<string>('disc-01');

  // Modais e painéis flutuantes
  const [isTutorOpen, setIsTutorOpen] = useState<boolean>(false);
  const [isVocationalOpen, setIsVocationalOpen] = useState<boolean>(false);
  const [tutorContext, setTutorContext] = useState<{ disciplineId?: string; lessonId?: string }>({});
  const [isAuditOpen, setIsAuditOpen] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);

  // Dados da API isolados por curso ativo
  const [disciplines, setDisciplines] = useState<Discipline[]>([]);
  const [progressData, setProgressData] = useState<any>(null);
  const [isPostgresConnected, setIsPostgresConnected] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const activeCourse = courses.find((c) => c.id === activeCourseId) || courses[0];

  const refreshCourses = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/curriculum/courses');
      if (res.ok) {
        const data = await res.json();
        setCourses(data.courses || []);
      }
    } catch (err) {
      console.error('Erro ao carregar lista de cursos:', err);
    }
  }, []);

  const loadCourseEnvironment = useCallback(async (courseId: string) => {
    try {
      const [courseRes, progRes] = await Promise.all([
        fetch(`/api/v1/curriculum/courses/${encodeURIComponent(courseId)}`),
        fetch(`/api/v1/progress?courseId=${encodeURIComponent(courseId)}`),
      ]);

      let loadedDisciplines: Discipline[] = [];
      if (courseRes.ok) {
        const courseData = await courseRes.json();
        loadedDisciplines = courseData.disciplines || [];
        setDisciplines(loadedDisciplines);
        setCourseModules(courseData.modules || []);
      }

      if (progRes.ok) {
        const progData = await progRes.json();
        setProgressData(progData);
        const preferredDiscId =
          progData?.nextToResume?.disciplineId || loadedDisciplines[0]?.id || 'disc-01';
        setSelectedDisciplineId(preferredDiscId);
      } else if (loadedDisciplines[0]?.id) {
        setSelectedDisciplineId(loadedDisciplines[0].id);
      }
    } catch (err) {
      console.error('Erro ao carregar ambiente do curso:', err);
    }
  }, []);

  // 1. Carrega dados iniciais: Usuário, Cursos, Ambiente do Curso Ativo e Saúde do Banco
  const fetchAllData = useCallback(async () => {
    try {
      const [meRes, coursesRes, healthRes] = await Promise.all([
        fetch('/api/v1/auth/me'),
        fetch('/api/v1/curriculum/courses'),
        fetch('/api/health'),
      ]);

      if (meRes.ok) {
        const meData = await meRes.json();
        if (meData.authenticated && meData.user) {
          setUser(meData.user);
        } else {
          setUser(null);
        }
      }

      let initialCourseId = 'curso-ia';
      if (coursesRes.ok) {
        const coursesData = await coursesRes.json();
        const loadedCourses: Course[] = coursesData.courses || [];
        setCourses(loadedCourses);
        if (loadedCourses.length > 0 && !loadedCourses.some((c) => c.id === initialCourseId)) {
          initialCourseId = loadedCourses[0].id;
        }
      }

      setActiveCourseId(initialCourseId);
      await loadCourseEnvironment(initialCourseId);

      if (healthRes.ok) {
        const healthData = await healthRes.json();
        setIsPostgresConnected(healthData.database?.postgres?.connected || false);
      }
    } catch (err) {
      console.error('Erro ao sincronizar dados com o backend:', err);
    } finally {
      setLoading(false);
    }
  }, [loadCourseEnvironment]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Recarregar progresso e cards após completar etapas ou avaliações
  const refreshProgress = useCallback(async (targetCourseId = activeCourseId) => {
    try {
      const [progRes] = await Promise.all([
        fetch(`/api/v1/progress?courseId=${encodeURIComponent(targetCourseId)}`),
        refreshCourses(),
      ]);
      if (progRes.ok) {
        const progData = await progRes.json();
        setProgressData(progData);
      }
    } catch (err) {
      console.error('Erro ao atualizar progresso:', err);
    }
  }, [activeCourseId, refreshCourses]);

  // Troca de Curso (ambiente acadêmico independente)
  const handleSelectCourse = async (courseId: string, targetTab?: AppTab) => {
    setActiveCourseId(courseId);
    setTutorContext({});
    await loadCourseEnvironment(courseId);
    if (targetTab) {
      setActiveTab(targetTab);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Alternância de Perfil (Aluno, Professor, Administrador)
  const handleSwitchUserRole = async (role: UserRole) => {
    try {
      const res = await fetch('/api/v1/auth/dev-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (data.user) {
        setUser(data.user);
        await refreshProgress(activeCourseId);
      }
    } catch (err) {
      console.error('Erro ao trocar perfil:', err);
    }
  };

  // Logout
  const handleLogout = async () => {
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST' });
      setUser(null);
      setProgressData(null);
      await refreshCourses();
      setIsAuthOpen(true);
    } catch (err) {
      console.error('Erro ao encerrar sessão:', err);
    }
  };

  // Navegação direta para Sala de Aula
  const handleSelectDiscipline = (disciplineId: string) => {
    setSelectedDisciplineId(disciplineId);
    setActiveTab('sala');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Abertura do Tutor IA contextualizado no curso ativo
  const handleOpenTutorWithContext = (disciplineId: string, lessonId: string) => {
    setTutorContext({ disciplineId, lessonId });
    setIsTutorOpen(true);
  };

  const handleCoursesUpdated = async () => {
    await refreshCourses();
    await loadCourseEnvironment(activeCourseId);
  };

  const activeTotalHours = activeCourse?.totalHours ?? disciplines.length * 10;

  return (
    <>
      {loading ? (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <div className="text-center space-y-4">
            <div className="w-12 h-12 border-4 border-[#006633] border-t-transparent rounded-full animate-spin mx-auto"></div>
            <div>
              <h2 className="text-xl font-black text-gray-900 tracking-tight font-mono">CAMPUS IA</h2>
              <p className="text-xs text-gray-500 mt-1">
                Carregando plataforma multi-cursos, matrizes curriculares e verificando backend...
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="min-h-screen bg-[#f8faf9] flex flex-col font-sans text-gray-900">
          {/* Barra de Navegação e Identidade Visual */}
          <Header
            user={user}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            courses={courses}
            activeCourse={activeCourse}
            onSelectCourse={(id) => handleSelectCourse(id)}
            openTutor={() => {
              setTutorContext({});
              setIsTutorOpen(true);
            }}
            openVocational={() => setIsVocationalOpen(true)}
            openAuditModal={() => setIsAuditOpen(true)}
            openAuthModal={() => setIsAuthOpen(true)}
            onLogout={handleLogout}
            onSwitchUserRole={handleSwitchUserRole}
            isPostgresConnected={isPostgresConnected}
          />

          {/* Conteúdo Principal */}
          <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 md:pb-12 flex-1 w-full">
            {/* ÁREA PRINCIPAL DE SELEÇÃO DE CURSOS (CARDS INDIVIDUAIS) */}
            {activeTab === 'cursos' && (
              <div className="space-y-8 animate-in fade-in duration-300">
                {!user && (
                  <div className="bg-gradient-to-br from-[#003d1c] via-[#005a2b] to-teal-900 text-white p-6 sm:p-10 rounded-3xl shadow-xl relative overflow-hidden border border-emerald-600/30">
                    <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-96 h-96 bg-white/5 rounded-full pointer-events-none blur-3xl"></div>
                    <div className="relative z-10 max-w-3xl space-y-4">
                      <div className="inline-flex items-center space-x-2 bg-white/10 backdrop-blur-xs border border-white/20 px-3.5 py-1.5 rounded-full text-xs font-semibold text-emerald-100">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        <span>Plataforma Educacional Multi-Cursos • 10h por Disciplina</span>
                      </div>
                      <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white font-mono drop-shadow-sm">
                        CAMPUS IA
                      </h1>
                      <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed font-normal">
                        Ambiente Virtual de Aprendizagem multi-cursos com pré-cursos técnicos organizados em trilhas modulares independentes, acervo local completo, sala de aula em 5 etapas, Tutor IA com RAG, Orientador Vocacional IA e certificação digital com validação pública.
                      </p>
                      <div className="pt-2 flex flex-wrap gap-3">
                        <button
                          onClick={() => setIsAuthOpen(true)}
                          className="bg-white hover:bg-emerald-50 text-[#004d25] font-black px-6 py-3 rounded-xl text-sm transition-all shadow-lg flex items-center space-x-2 cursor-pointer"
                        >
                          <span>Acessar Plataforma</span>
                          <span className="text-emerald-700 font-bold">&rarr;</span>
                        </button>
                        <button
                          onClick={() => setActiveTab('catalogo')}
                          className="bg-white/10 hover:bg-white/20 text-white font-semibold px-5 py-3 rounded-xl text-sm transition-colors border border-white/20 flex items-center space-x-2 cursor-pointer"
                        >
                          <span>Ver Matriz de {activeCourse?.shortTitle || 'Inteligência Artificial'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <CourseSelectionGrid
                  courses={courses}
                  activeCourseId={activeCourseId}
                  isAuthenticated={Boolean(user)}
                  onSelectCourse={(id, targetTab) => handleSelectCourse(id, targetTab)}
                />
              </div>
            )}

            {/* TELA DE ENTRADA PROMINENTE QUANDO DESLOGADO NA ABA PAINEL */}
            {activeTab === 'dashboard' && !user && (
              <div className="space-y-8 animate-in fade-in duration-300">
                <div className="bg-gradient-to-br from-[#003d1c] via-[#005a2b] to-teal-900 text-white p-8 sm:p-12 rounded-3xl shadow-xl relative overflow-hidden border border-emerald-600/30">
                  <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-96 h-96 bg-white/5 rounded-full pointer-events-none blur-3xl"></div>
                  <div className="relative z-10 max-w-2xl space-y-4">
                    <div className="inline-flex items-center space-x-2 bg-white/10 backdrop-blur-xs border border-white/20 px-3.5 py-1.5 rounded-full text-xs font-semibold text-emerald-100">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                      <span>
                        {activeCourse?.shortTitle || 'Pré-Curso de IA'} • {activeTotalHours} Horas
                      </span>
                    </div>
                    <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white font-mono drop-shadow-sm">
                      CAMPUS IA
                    </h1>
                    <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed font-normal">
                      Ambiente Virtual de Aprendizagem multi-cursos com componentes de 10h, acervo técnico local completo, sala de aula com progressão em 5 etapas, Tutor IA com RAG e certificação digital com validação pública.
                    </p>
                    <div className="pt-4 flex flex-wrap gap-3">
                      <button
                        onClick={() => setIsAuthOpen(true)}
                        className="bg-white hover:bg-emerald-50 text-[#004d25] font-black px-6 py-3.5 rounded-xl text-sm transition-all shadow-lg flex items-center space-x-2 cursor-pointer hover:scale-105"
                      >
                        <span>Acessar Plataforma</span>
                        <span className="text-emerald-700 font-bold">&rarr;</span>
                      </button>
                      <button
                        onClick={() => setActiveTab('catalogo')}
                        className="bg-white/10 hover:bg-white/20 text-white font-semibold px-5 py-3.5 rounded-xl text-sm transition-colors border border-white/20 flex items-center space-x-2 cursor-pointer"
                      >
                        <span>Consultar Matriz Curricular ({disciplines.length} Disciplinas)</span>
                      </button>
                    </div>
                  </div>
                </div>

                <CourseSelectionGrid
                  courses={courses}
                  activeCourseId={activeCourseId}
                  isAuthenticated={false}
                  onSelectCourse={(id, targetTab) => handleSelectCourse(id, targetTab)}
                  compact
                />
              </div>
            )}

            {/* Dashboard do Estudante / Administrador Autenticado */}
            {activeTab === 'dashboard' && user && (
              <Dashboard
                user={user}
                activeCourse={activeCourse}
                courses={courses}
                modules={courseModules}
                progressData={progressData}
                disciplines={disciplines}
                onSelectDiscipline={handleSelectDiscipline}
                onSelectCourse={(id) => handleSelectCourse(id, 'dashboard')}
                openTutor={() => {
                  setTutorContext({});
                  setIsTutorOpen(true);
                }}
                openVocational={() => setIsVocationalOpen(true)}
                openAuditModal={() => setIsAuditOpen(true)}
                setActiveTab={setActiveTab}
              />
            )}

            {/* Catálogo Curricular (Acesso Livre) */}
            {activeTab === 'catalogo' && (
              <CurriculumCatalog
                activeCourse={activeCourse}
                modules={courseModules}
                disciplines={disciplines}
                progressList={progressData?.disciplines || []}
                onSelectDiscipline={handleSelectDiscipline}
              />
            )}

            {/* Sala de Aula */}
            {activeTab === 'sala' &&
              (user ? (
                <Classroom
                  disciplineId={selectedDisciplineId}
                  courseId={activeCourseId}
                  activeCourse={activeCourse}
                  modules={courseModules}
                  user={user}
                  onBack={() => setActiveTab('catalogo')}
                  openTutorWithContext={handleOpenTutorWithContext}
                  onProgressUpdated={() => refreshProgress(activeCourseId)}
                  onSelectDiscipline={setSelectedDisciplineId}
                  allDisciplines={disciplines}
                />
              ) : (
                <div className="bg-white p-12 rounded-2xl border border-gray-200 text-center space-y-4 max-w-lg mx-auto my-12">
                  <div className="w-12 h-12 bg-emerald-50 text-[#006633] rounded-full flex items-center justify-center mx-auto font-black text-xl">
                    🔒
                  </div>
                  <h2 className="text-lg font-bold text-gray-900">Autenticação Necessária</h2>
                  <p className="text-xs text-gray-500">
                    Para ingressar na Sala de Aula e salvar seu progresso sequencial na plataforma <strong>CAMPUS IA</strong>, realize seu acesso seguro com o Google.
                  </p>
                  <button
                    onClick={() => setIsAuthOpen(true)}
                    className="bg-[#006633] hover:bg-[#004d25] text-white font-bold px-6 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    Entrar na Plataforma
                  </button>
                </div>
              ))}

            {/* Certificados */}
            {activeTab === 'certificados' &&
              (user ? (
                <CertificatesModal
                  user={user}
                  activeCourse={activeCourse}
                  courses={courses}
                  onSelectCourse={(id) => handleSelectCourse(id)}
                  progressData={progressData}
                />
              ) : (
                <div className="bg-white p-12 rounded-2xl border border-gray-200 text-center space-y-4 max-w-lg mx-auto my-12">
                  <div className="w-12 h-12 bg-amber-50 text-amber-700 rounded-full flex items-center justify-center mx-auto font-black text-xl">
                    🎓
                  </div>
                  <h2 className="text-lg font-bold text-gray-900">Autenticação de Certificados</h2>
                  <p className="text-xs text-gray-500">
                    Acesse com sua conta para verificar sua elegibilidade ou emitir seu diploma oficial com QR Code na plataforma <strong>CAMPUS IA</strong>.
                  </p>
                  <button
                    onClick={() => setIsAuthOpen(true)}
                    className="bg-[#006633] hover:bg-[#004d25] text-white font-bold px-6 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
                  >
                    Entrar na Plataforma
                  </button>
                </div>
              ))}

            {/* Gestão Acadêmica (Docência / Coordenação) */}
            {activeTab === 'gestao' && user && (user.role === 'professor' || user.role === 'administrador') && (
              <AcademicManagement
                user={user}
                courses={courses}
                activeCourseId={activeCourseId}
                onCoursesUpdated={handleCoursesUpdated}
              />
            )}

            {/* Trabalhos Acadêmicos */}
            {activeTab === 'trabalhos' && (
              <AcademicWorksPage
                user={user}
                activeCourse={activeCourse}
                courses={courses}
                onBack={() => setActiveTab('dashboard')}
              />
            )}
          </main>

          {/* Rodapé Institucional CAMPUS IA */}
          <footer className="bg-white border-t border-gray-200 mt-auto py-6 text-xs text-gray-500">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <span className="font-black text-gray-950 tracking-wider text-sm font-mono">CAMPUS IA</span>
                <span>•</span>
                <span className="text-gray-700 font-medium">
                  {activeCourse?.title || 'Plataforma Multi-Cursos CAMPUS IA'}
                </span>
                <span>•</span>
                <span className="text-emerald-700 font-bold">{activeTotalHours} Horas</span>
              </div>

              <div className="flex items-center space-x-4 text-[11px]">
                <button
                  onClick={() => setIsAuditOpen(true)}
                  className="text-[#006633] font-bold hover:underline cursor-pointer"
                >
                  Status do Sistema &amp; Infraestrutura
                </button>
                <span>•</span>
                <span>Língua Portuguesa (Brasil)</span>
              </div>
            </div>
          </footer>

          {/* Tutor IA Drawer Flutuante */}
          <TutorIAChat
            isOpen={isTutorOpen}
            onClose={() => setIsTutorOpen(false)}
            activeCourse={activeCourse}
            disciplines={disciplines}
            initialDisciplineId={tutorContext.disciplineId}
            initialLessonId={tutorContext.lessonId}
          />

          {/* Orientador Vocacional IA Drawer Independente */}
          <VocationalCounselorChat
            isOpen={isVocationalOpen}
            onClose={() => setIsVocationalOpen(false)}
            user={user}
            openAuthModal={() => setIsAuthOpen(true)}
          />

          {/* Modal de Diagnóstico Técnico & Deploy Render */}
          <SystemAuditModal isOpen={isAuditOpen} onClose={() => setIsAuditOpen(false)} />

          {/* Modal de Autenticação Google & Institucional */}
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => setIsAuthOpen(false)}
            onLoginSuccess={async (loggedUser) => {
              setUser(loggedUser);
              await refreshProgress(activeCourseId);
            }}
          />
        </div>
      )}
      <VLibrasWidget />
    </>
  );
}
