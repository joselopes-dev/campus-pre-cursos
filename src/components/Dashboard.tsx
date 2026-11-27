import React from 'react';
import { User, Discipline, Course, Module } from '../types/index.ts';
import {
  Clock,
  CheckCircle2,
  PlayCircle,
  ArrowRight,
  Bot,
  ShieldCheck,
  Sparkles,
  Layers,
  Award,
  Compass,
  BookMarked,
  LayoutGrid,
} from 'lucide-react';

interface DashboardProps {
  user: User;
  activeCourse?: Course;
  courses?: Course[];
  modules?: Module[];
  progressData: any;
  disciplines: Discipline[];
  onSelectDiscipline: (disciplineId: string) => void;
  onSelectCourse?: (courseId: string) => void;
  openTutor: () => void;
  openVocational: () => void;
  openAuditModal: () => void;
  setActiveTab: (tab: 'cursos' | 'dashboard' | 'catalogo' | 'sala' | 'certificados' | 'trabalhos') => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  user,
  activeCourse,
  courses = [],
  modules = [],
  progressData,
  disciplines,
  onSelectDiscipline,
  onSelectCourse,
  openTutor,
  openVocational,
  openAuditModal,
  setActiveTab,
}) => {
  const overallPercent = progressData?.overallPercent || 0;
  const hoursCompleted = progressData?.hoursCompleted || 0;
  const totalDisciplinesCount = progressData?.totalDisciplinesCount ?? disciplines.length;
  const totalHours = progressData?.totalHoursItemized ?? activeCourse?.totalHours ?? totalDisciplinesCount * 10;
  const completedDisciplines = progressData?.completedDisciplinesCount || 0;
  const inProgressDisciplines = progressData?.inProgressDisciplinesCount ?? 0;

  // Encontra a disciplina atual para retomada rápida
  const resumeDisciplineId = progressData?.nextToResume?.disciplineId || disciplines[0]?.id || 'disc-01';
  const resumeDiscipline = disciplines.find((d) => d.id === resumeDisciplineId) || disciplines[0];

  const courseDisplayTitle = activeCourse?.title || 'Pré-Curso de Inteligência Artificial';

  return (
    <div className="space-y-8 pb-12">
      {/* Banner de Boas-Vindas Institucional do Curso Ativo */}
      <div className="bg-gradient-to-r from-[#004d25] via-[#006633] to-[#0a7e43] rounded-2xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial from-white/10 to-transparent pointer-events-none"></div>
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex flex-wrap items-center gap-2 bg-emerald-500/20 backdrop-blur-xs border border-emerald-400/30 px-3.5 py-1 rounded-full text-xs font-semibold mb-4 text-emerald-100">
            <Sparkles className="w-3.5 h-3.5 text-emerald-300" />
            <span className="font-mono font-bold">CAMPUS IA</span>
            <span>•</span>
            <span>{courseDisplayTitle} ({totalHours}h)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Olá, {user.name.split(' ')[0]}!
          </h1>
          <p className="mt-2 text-emerald-100 text-sm sm:text-base leading-relaxed">
            Você está no ambiente acadêmico de <strong>{courseDisplayTitle}</strong>. Acompanhe seu progresso sequencial ({totalDisciplinesCount} disciplinas × 10h = {totalHours}h), acesse os materiais didáticos e tire dúvidas com o Tutor IA.
          </p>

          <div className="mt-6 flex flex-wrap gap-3 items-center">
            {resumeDiscipline && (
              <button
                onClick={() => onSelectDiscipline(resumeDiscipline.id)}
                className="bg-white text-[#006633] hover:bg-emerald-50 font-bold px-4 py-2.5 rounded-lg text-sm shadow-sm transition-all flex items-center space-x-2 cursor-pointer"
              >
                <PlayCircle className="w-4 h-4 text-[#006633]" />
                <span>Continuar: {resumeDiscipline.code}</span>
              </button>
            )}
            <button
              onClick={openTutor}
              className="bg-emerald-800/80 hover:bg-emerald-800 text-white font-medium px-4 py-2.5 rounded-lg text-sm border border-emerald-400/30 transition-all flex items-center space-x-2 cursor-pointer"
            >
              <Bot className="w-4 h-4" />
              <span>Perguntar ao Tutor IA</span>
            </button>
            <button
              onClick={openVocational}
              className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-50 font-medium px-4 py-2.5 rounded-lg text-sm border border-amber-300/40 transition-all flex items-center space-x-2 cursor-pointer"
            >
              <Compass className="w-4 h-4 text-amber-200" />
              <span>Orientação Vocacional</span>
            </button>
            <button
              onClick={() => setActiveTab('trabalhos')}
              className="bg-emerald-900/60 hover:bg-emerald-900/80 text-white font-medium px-4 py-2.5 rounded-lg text-sm border border-emerald-300/30 transition-all flex items-center space-x-2 cursor-pointer"
            >
              <BookMarked className="w-4 h-4 text-emerald-200" />
              <span>Trabalhos Acadêmicos</span>
            </button>
            <button
              onClick={() => setActiveTab('cursos')}
              className="bg-white/10 hover:bg-white/20 text-white font-medium px-4 py-2.5 rounded-lg text-sm border border-white/20 transition-all flex items-center space-x-2 cursor-pointer"
            >
              <LayoutGrid className="w-4 h-4 text-emerald-200" />
              <span>Todos os Cursos ({courses.length})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Troca Rápida entre Cursos Disponíveis */}
      {courses.length > 1 && onSelectCourse && (
        <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2 text-xs text-gray-600">
            <LayoutGrid className="w-4 h-4 text-[#006633] shrink-0" />
            <span className="font-bold text-gray-800">Alternar Curso Ativo:</span>
            <span className="hidden md:inline text-gray-500">Cada curso mantém progresso, notas e certificado independentes.</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {courses.map((c) => {
              const isCurrent = c.id === activeCourse?.id;
              return (
                <button
                  key={c.id}
                  onClick={() => onSelectCourse(c.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center space-x-1.5 ${
                    isCurrent
                      ? 'bg-[#006633] text-white shadow-xs'
                      : 'bg-gray-100 hover:bg-emerald-50 text-gray-700 hover:text-[#006633]'
                  }`}
                >
                  <span>{c.badge}</span>
                  <span>•</span>
                  <span>{c.shortTitle}</span>
                  <span className={`text-[10px] px-1.5 rounded ${isCurrent ? 'bg-white/20 text-white' : 'bg-white text-gray-600'}`}>
                    {c.totalHours ?? 0}h
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Cartões de Indicadores Gerais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Carga Concluída</span>
            <Clock className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <div className="flex items-baseline space-x-1">
              <span className="text-2xl font-black text-gray-900">{hoursCompleted}h</span>
              <span className="text-xs text-gray-400 font-medium">/ {totalHours}h</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2 mt-3">
              <div
                className="bg-[#006633] h-2 rounded-full transition-all duration-500"
                style={{ width: `${overallPercent > 0 ? Math.max(overallPercent, 3) : 0}%` }}
              ></div>
            </div>
          </div>
          <span className="text-[11px] text-gray-400 mt-2 font-medium">{overallPercent}% da formação cumprida</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Em Andamento</span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <div>
            <span className="text-2xl font-black text-gray-900">{inProgressDisciplines}</span>
            <span className="text-xs text-gray-500 ml-1.5 font-medium">componente(s)</span>
          </div>
          <p className="text-[11px] text-gray-500 mt-2">Desbloqueio sequencial por aula</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Concluídas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <span className="text-2xl font-black text-gray-900">{completedDisciplines}</span>
            <span className="text-xs text-gray-400 ml-1.5 font-medium">/ {totalDisciplinesCount} disciplinas</span>
          </div>
          <p className="text-[11px] text-emerald-700 font-medium mt-2">Média mínima exigida: 7.0</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-gray-500 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Status do Certificado</span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div>
            <span className="text-sm font-bold text-gray-800">Certificação Oficial</span>
            <p className="text-[11px] text-gray-500 mt-1">{totalDisciplinesCount} Disciplinas ({totalHours}h)</p>
          </div>
          <button
            onClick={() => setActiveTab('certificados')}
            className="text-[11px] text-[#006633] font-bold hover:underline mt-2 text-left cursor-pointer"
          >
            Verificar autenticidade &rarr;
          </button>
        </div>
      </div>

      {/* Cartão de Retomada Rápida */}
      {resumeDiscipline && (
        <div className="bg-white border-2 border-emerald-500/30 rounded-xl p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="bg-emerald-100 text-[#006633] text-xs font-bold px-2 py-0.5 rounded uppercase">
                  {resumeDiscipline.code}
                </span>
                <span className="text-xs font-medium text-gray-500">
                  Módulo {resumeDiscipline.moduleId} • {resumeDiscipline.hours} horas
                </span>
              </div>
              <h2 className="text-lg font-bold text-gray-900">{resumeDiscipline.title}</h2>
              <p className="text-sm text-gray-600 line-clamp-1">{resumeDiscipline.summary}</p>
            </div>

            <button
              onClick={() => onSelectDiscipline(resumeDiscipline.id)}
              className="bg-[#006633] hover:bg-[#004d25] text-white font-bold px-5 py-2.5 rounded-lg text-sm shadow-xs transition-colors flex items-center justify-center space-x-2 shrink-0 cursor-pointer"
            >
              <span>Acessar Sala de Aula</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Estrutura Dinâmica dos Módulos Acadêmicos do Curso */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Módulos da Formação Técnica</h2>
            <p className="text-sm text-gray-500">
              Distribuição acadêmica dos {totalDisciplinesCount} componentes curriculares ({modules.length} {modules.length === 1 ? 'módulo' : 'módulos'} • {totalHours}h no pré-curso)
            </p>
          </div>
          <button
            onClick={() => setActiveTab('catalogo')}
            className="text-sm text-[#006633] font-bold hover:underline flex items-center space-x-1 cursor-pointer"
          >
            <span>Ver todos os {totalDisciplinesCount} componentes</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className={`grid grid-cols-1 md:grid-cols-2 ${modules.length >= 3 ? 'lg:grid-cols-3' : ''} gap-6`}>
          {modules.map((mod) => {
            const modDisciplines = disciplines.filter((d) => d.moduleId === mod.id);
            const modHours = mod.total_hours || modDisciplines.length * 10;
            return (
              <div
                key={mod.id}
                className="bg-white border border-gray-200 rounded-xl p-5 hover:border-emerald-300 transition-all shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-extrabold uppercase px-2 py-0.5 rounded ${
                      mod.isSingleStage
                        ? 'text-amber-800 bg-amber-50 border border-amber-200'
                        : 'text-[#006633] bg-emerald-50'
                    }`}>
                      {mod.isSingleStage ? 'Etapa Única' : `Módulo ${mod.order}`}
                    </span>
                    <span className="text-xs font-bold text-gray-600">{modHours} Horas</span>
                  </div>
                  <h3 className="font-bold text-gray-900 text-base mt-2">{mod.title}</h3>
                  <p className="text-xs text-gray-500 mt-1 line-clamp-2">{mod.description}</p>

                  <div className="mt-4 pt-3 border-t border-gray-100 text-xs text-gray-600 space-y-1">
                    <p>• {modDisciplines.length} {modDisciplines.length === 1 ? 'componente curricular' : 'componentes curriculares'} (10h cada)</p>
                    {modDisciplines[0] && (
                      <p className="truncate text-gray-500">• Inclui: {modDisciplines.slice(0, 2).map((d) => d.title).join(', ')}</p>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => setActiveTab('catalogo')}
                  className="mt-4 w-full bg-gray-50 hover:bg-emerald-50 text-[#006633] font-bold py-2 rounded-lg text-xs transition-colors text-center cursor-pointer"
                >
                  Consultar Componentes
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Ambiente Institucional e Regra de Carga Horária */}
      <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-5 text-emerald-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start space-x-3">
          <ShieldCheck className="w-5 h-5 text-emerald-700 mt-0.5 shrink-0" />
          <div className="text-xs space-y-0.5">
            <p className="font-bold text-emerald-900">
              Ambiente Multi-Cursos CAMPUS IA — Carga Horária Calculada do Pré-Curso: {totalHours} Horas
            </p>
            <p className="text-emerald-800">
              {totalDisciplinesCount} disciplinas × 10 horas por componente ({totalHours}h totais), banco relacional com integridade referencial, controle de autenticação e emissão oficial de certificados independentes por curso.
            </p>
            {activeCourse?.officialMatrixReference && (
              <p className="text-emerald-700/90 text-[11px]">
                Referência documental preservada: {activeCourse.officialMatrixReference}
              </p>
            )}
          </div>
        </div>
        <button
          onClick={openAuditModal}
          className="bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs px-3.5 py-2 rounded-lg shadow-xs shrink-0 cursor-pointer"
        >
          Verificar Integridade do Sistema
        </button>
      </div>
    </div>
  );
};
