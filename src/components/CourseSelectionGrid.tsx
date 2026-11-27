import React from 'react';
import { Course } from '../types/index.ts';
import {
  BookOpen,
  Clock,
  Layers,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Sparkles,
  FlaskConical,
  Cpu,
} from 'lucide-react';

interface CourseSelectionGridProps {
  courses: Course[];
  activeCourseId: string;
  isAuthenticated: boolean;
  onSelectCourse: (courseId: string, targetTab?: 'dashboard' | 'catalogo' | 'sala') => void;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

function getCourseTheme(course: Course) {
  if (course.id === 'curso-analises-clinicas' || course.accentColor === 'teal') {
    return {
      gradient: 'from-teal-800 via-emerald-800 to-cyan-900',
      badgeBg: 'bg-teal-100 text-teal-900 border-teal-200',
      pillBg: 'bg-teal-50 text-teal-800 border-teal-200',
      buttonBg: 'bg-teal-700 hover:bg-teal-800 text-white',
      barBg: 'bg-teal-600',
      activeRing: 'ring-2 ring-teal-600 border-teal-500',
      Icon: FlaskConical,
    };
  }
  if (course.accentColor === 'amber') {
    return {
      gradient: 'from-amber-700 via-amber-800 to-stone-900',
      badgeBg: 'bg-amber-100 text-amber-900 border-amber-200',
      pillBg: 'bg-amber-50 text-amber-800 border-amber-200',
      buttonBg: 'bg-amber-700 hover:bg-amber-800 text-white',
      barBg: 'bg-amber-600',
      activeRing: 'ring-2 ring-amber-600 border-amber-500',
      Icon: GraduationCap,
    };
  }
  return {
    gradient: 'from-[#004d25] via-[#006633] to-emerald-900',
    badgeBg: 'bg-emerald-100 text-[#004d25] border-emerald-200',
    pillBg: 'bg-emerald-50 text-[#006633] border-emerald-200',
    buttonBg: 'bg-[#006633] hover:bg-[#004d25] text-white',
    barBg: 'bg-[#006633]',
    activeRing: 'ring-2 ring-[#006633] border-emerald-600',
    Icon: Cpu,
  };
}

export const CourseSelectionGrid: React.FC<CourseSelectionGridProps> = ({
  courses,
  activeCourseId,
  isAuthenticated,
  onSelectCourse,
  title = 'Cursos e Pré-Cursos Disponíveis na CAMPUS IA',
  subtitle = 'Cada curso possui ambiente acadêmico independente, carga horária calculada automaticamente (10h por disciplina), materiais didáticos, Tutor IA e certificação própria.',
  compact = false,
}) => {
  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <div className="inline-flex items-center space-x-1.5 text-[11px] font-bold uppercase tracking-wider text-[#006633] bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full mb-1.5">
            <Sparkles className="w-3 h-3" />
            <span>Plataforma Multi-Cursos • 10h por Disciplina</span>
          </div>
          <h2 className={`${compact ? 'text-lg' : 'text-xl sm:text-2xl'} font-black text-gray-900 tracking-tight`}>
            {title}
          </h2>
          {!compact && (
            <p className="text-xs sm:text-sm text-gray-600 mt-0.5 max-w-3xl">{subtitle}</p>
          )}
        </div>
        <div className="text-xs text-gray-500 font-semibold shrink-0">
          {courses.length} {courses.length === 1 ? 'curso ativo' : 'cursos ativos'}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {courses.map((course) => {
          const theme = getCourseTheme(course);
          const Icon = theme.Icon;
          const isActive = course.id === activeCourseId;
          const totalDisciplines = course.totalDisciplines ?? 0;
          const totalModules = course.totalModules ?? 0;
          const totalHours = course.totalHours ?? totalDisciplines * (course.disciplineHours || 10);
          const progressPercent = course.userProgressPercent ?? 0;
          const completedDiscs = course.userCompletedDisciplines ?? 0;
          const completedHours = course.userHoursCompleted ?? 0;

          return (
            <div
              key={course.id}
              className={`bg-white rounded-2xl border shadow-xs overflow-hidden flex flex-col justify-between transition-all hover:shadow-md ${
                isActive ? theme.activeRing : 'border-gray-200 hover:border-emerald-300'
              }`}
            >
              {/* Cabeçalho Visual do Curso */}
              <div>
                <div className={`bg-gradient-to-r ${theme.gradient} text-white p-5 relative overflow-hidden`}>
                  <div className="absolute right-0 top-0 translate-x-6 -translate-y-6 w-36 h-36 bg-white/10 rounded-full blur-xl pointer-events-none"></div>
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <div className="flex items-start space-x-3">
                      <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                        <Icon className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 text-white px-2 py-0.5 rounded">
                            {course.badge}
                          </span>
                          <span className="text-[10px] font-bold bg-black/25 text-emerald-100 px-2 py-0.5 rounded">
                            Pré-Curso • {totalHours}h ({totalDisciplines} × 10h)
                          </span>
                          {isActive && (
                            <span className="inline-flex items-center space-x-1 text-[10px] font-bold bg-white text-[#004d25] px-2 py-0.5 rounded">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Curso Selecionado</span>
                            </span>
                          )}
                        </div>
                        <h3 className="text-base sm:text-lg font-black leading-snug text-white">
                          {course.title}
                        </h3>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Corpo e Indicadores */}
                <div className="p-5 space-y-4">
                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                    {course.description}
                  </p>

                  {/* Métricas do Curso */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-center">
                      <div className="flex items-center justify-center space-x-1 text-[11px] text-gray-500 font-semibold">
                        <BookOpen className="w-3.5 h-3.5 text-[#006633]" />
                        <span>Disciplinas</span>
                      </div>
                      <p className="text-lg font-black text-gray-900 mt-0.5">{totalDisciplines}</p>
                    </div>
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 text-center">
                      <div className="flex items-center justify-center space-x-1 text-[11px] text-gray-500 font-semibold">
                        <Layers className="w-3.5 h-3.5 text-[#006633]" />
                        <span>Módulos</span>
                      </div>
                      <p className="text-lg font-black text-gray-900 mt-0.5">{totalModules}</p>
                    </div>
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 text-center">
                      <div className="flex items-center justify-center space-x-1 text-[11px] text-emerald-800 font-semibold">
                        <Clock className="w-3.5 h-3.5 text-[#006633]" />
                        <span>Pré-Curso</span>
                      </div>
                      <p className="text-lg font-black text-[#004d25] mt-0.5">{totalHours}h</p>
                    </div>
                  </div>

                  {/* Referência Documental da Matriz Oficial (quando informada) */}
                  {course.officialMatrixReference && (
                    <div className={`text-[11px] px-3 py-2 rounded-lg border ${theme.pillBg}`}>
                      <strong>Referência Documental:</strong> {course.officialMatrixReference}
                    </div>
                  )}

                  {/* Indicador de Progresso Individual */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-gray-700">
                        {isAuthenticated ? 'Seu progresso individual neste curso' : 'Progresso individual (entre para acompanhar)'}
                      </span>
                      <span className="font-black text-[#006633]">
                        {isAuthenticated ? `${progressPercent}% (${completedHours}h / ${totalHours}h)` : '0%'}
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                      <div
                        className={`${theme.barBg} h-2 rounded-full transition-all duration-500`}
                        style={{ width: `${isAuthenticated && progressPercent > 0 ? Math.max(progressPercent, 3) : 0}%` }}
                      />
                    </div>
                    {isAuthenticated && (
                      <p className="text-[11px] text-gray-500">
                        {completedDiscs} de {totalDisciplines} componentes aprovados (nota mínima 7,0)
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Ações do Card */}
              <div className="px-5 pb-5 pt-2 flex flex-wrap gap-2.5 border-t border-gray-100 bg-gray-50/40">
                <button
                  onClick={() => onSelectCourse(course.id, isAuthenticated ? 'dashboard' : 'catalogo')}
                  className={`flex-1 ${theme.buttonBg} font-bold px-4 py-2.5 rounded-xl text-xs transition-all flex items-center justify-center space-x-2 shadow-xs cursor-pointer`}
                >
                  <span>{isActive ? 'Acessar Ambiente do Curso' : 'Acessar Curso'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onSelectCourse(course.id, 'catalogo')}
                  className="bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 font-bold px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Matriz Curricular
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
