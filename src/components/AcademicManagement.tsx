import React, { useState, useEffect, useCallback } from 'react';
import { User, Course, Module } from '../types/index.ts';
import {
  Users,
  Award,
  Search,
  FileBadge,
  CheckCircle2,
  AlertCircle,
  Download,
  ExternalLink,
  X,
  BookOpen,
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  RefreshCw,
  LayoutGrid,
  Plus,
  Layers,
  UserPlus,
  Clock,
} from 'lucide-react';

interface AcademicManagementProps {
  user: User;
  courses?: Course[];
  activeCourseId?: string;
  onCoursesUpdated?: () => void;
}

interface StudentSummary {
  id: string;
  name: string;
  email: string;
  registrationNumber?: string;
  role: string;
  createdAt: string;
  courseId?: string;
  completedDisciplinesCount: number;
  totalDisciplinesCount?: number;
  overallPercent: number;
  hoursCompleted?: number;
  totalHoursItemized?: number;
  hasCertificate: boolean;
  certificateCode?: string;
}

interface CertificateRecord {
  id: string;
  validationCode: string;
  userId: string;
  userName: string;
  courseId?: string;
  courseTitle: string;
  totalHours: number;
  completionDate: string;
  status: string;
  issuedAt: string;
}

interface AcademicDetail {
  courseId?: string;
  courseTitle?: string;
  student: {
    id: string;
    name: string;
    email: string;
    registrationNumber?: string;
    role: string;
    createdAt: string;
  };
  disciplines: Array<{
    disciplineId: string;
    code: string;
    title: string;
    moduleId: number;
    hours: number;
    approved: boolean;
    finalGrade: number | null;
    completedSteps: number;
    totalSteps: number;
    percent: number;
  }>;
  approvedDisciplinesCount: number;
  totalDisciplinesCount: number;
  hoursCompleted?: number;
  totalHoursItemized?: number;
  certificate: CertificateRecord | null;
}

interface TeacherInfo {
  id: string;
  name: string;
  email: string;
  role: string;
}

export const AcademicManagement: React.FC<AcademicManagementProps> = ({
  user,
  courses = [],
  activeCourseId = 'curso-ia',
  onCoursesUpdated,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'students' | 'certificates' | 'courses'>('students');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(activeCourseId);
  const [students, setStudents] = useState<StudentSummary[]>([]);
  const [certificates, setCertificates] = useState<CertificateRecord[]>([]);
  const [adminCourses, setAdminCourses] = useState<Course[]>(courses);
  const [courseModulesMap, setCourseModulesMap] = useState<Record<string, Module[]>>({});
  const [courseTeachersMap, setCourseTeachersMap] = useState<Record<string, TeacherInfo[]>>({});
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Modal de Detalhe / Prontuário do Aluno
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [studentDetail, setStudentDetail] = useState<AcademicDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Formulários de Gestão Multi-Cursos
  const [newCourseForm, setNewCourseForm] = useState({
    title: '',
    shortTitle: '',
    badge: 'PRÉ-CURSO TÉCNICO',
    description: '',
    accentColor: 'emerald',
    officialMatrixReference: '',
  });
  const [creatingCourse, setCreatingCourse] = useState(false);

  const [moduleForm, setModuleForm] = useState({
    courseId: activeCourseId,
    title: '',
    subtitle: '',
    description: '',
    isSingleStage: false,
  });
  const [addingModule, setAddingModule] = useState(false);

  const [disciplineForm, setDisciplineForm] = useState({
    courseId: activeCourseId,
    moduleId: 1,
    code: '',
    title: '',
    summary: '',
  });
  const [addingDiscipline, setAddingDiscipline] = useState(false);

  const [teacherForm, setTeacherForm] = useState({
    courseId: activeCourseId,
    emailOrUserId: '',
  });
  const [assigningTeacher, setAssigningTeacher] = useState(false);

  useEffect(() => {
    setSelectedCourseId(activeCourseId);
    setModuleForm((prev) => ({ ...prev, courseId: activeCourseId }));
    setDisciplineForm((prev) => ({ ...prev, courseId: activeCourseId }));
    setTeacherForm((prev) => ({ ...prev, courseId: activeCourseId }));
  }, [activeCourseId]);

  const loadCourseExtras = useCallback(async (coursesList: Course[]) => {
    const modsEntries: Record<string, Module[]> = {};
    const teacherEntries: Record<string, TeacherInfo[]> = {};

    await Promise.all(
      coursesList.map(async (c) => {
        try {
          const [detailRes, teachersRes] = await Promise.all([
            fetch(`/api/v1/curriculum/courses/${encodeURIComponent(c.id)}`),
            fetch(`/api/v1/admin/courses/${encodeURIComponent(c.id)}/teachers`),
          ]);
          if (detailRes.ok) {
            const detailData = await detailRes.json();
            modsEntries[c.id] = detailData.modules || [];
          }
          if (teachersRes.ok) {
            const teacherData = await teachersRes.json();
            teacherEntries[c.id] = teacherData.teachers || [];
          }
        } catch {
          // ignore individual failure
        }
      })
    );

    setCourseModulesMap(modsEntries);
    setCourseTeachersMap(teacherEntries);
  }, []);

  // Carrega dados da área docente/administrativa isolados por curso
  const loadData = useCallback(async (targetCourseId = selectedCourseId) => {
    try {
      setLoading(true);
      setErrorMsg(null);

      const [studentsRes, certsRes, coursesRes] = await Promise.all([
        fetch(`/api/v1/admin/students?courseId=${encodeURIComponent(targetCourseId)}`),
        fetch(`/api/v1/admin/certificates?courseId=${encodeURIComponent(targetCourseId)}`),
        fetch('/api/v1/admin/courses'),
      ]);

      if (!studentsRes.ok) {
        const err = await studentsRes.json();
        throw new Error(err.error || 'Falha ao consultar listagem de estudantes.');
      }
      if (!certsRes.ok) {
        const err = await certsRes.json();
        throw new Error(err.error || 'Falha ao consultar certificados.');
      }

      const studentsData = await studentsRes.json();
      const certsData = await certsRes.json();
      setStudents(studentsData.students || []);
      setCertificates(certsData.certificates || []);

      if (coursesRes.ok) {
        const coursesData = await coursesRes.json();
        const loadedCourses: Course[] = coursesData.courses || [];
        setAdminCourses(loadedCourses);
        loadCourseExtras(loadedCourses);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Erro ao carregar dados administrativos.');
    } finally {
      setLoading(false);
    }
  }, [selectedCourseId, loadCourseExtras]);

  useEffect(() => {
    loadData(selectedCourseId);
  }, [selectedCourseId, loadData]);

  // Carrega prontuário do estudante selecionado dentro do curso ativo
  const handleOpenStudentDetail = async (studentId: string) => {
    try {
      setSelectedStudentId(studentId);
      setDetailLoading(true);
      const res = await fetch(
        `/api/v1/admin/students/${encodeURIComponent(studentId)}/academic-record?courseId=${encodeURIComponent(selectedCourseId)}`
      );
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Falha ao carregar prontuário acadêmico.');
      }
      const data = await res.json();
      setStudentDetail(data);
    } catch (err: any) {
      setActionFeedback({ type: 'error', text: err.message || 'Não foi possível abrir o prontuário.' });
      setSelectedStudentId(null);
    } finally {
      setDetailLoading(false);
    }
  };

  // Criar novo curso
  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setCreatingCourse(true);
      setActionFeedback(null);
      const res = await fetch('/api/v1/admin/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCourseForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao criar pré-curso.');

      setActionFeedback({ type: 'success', text: data.message || 'Pré-curso criado com sucesso!' });
      setNewCourseForm({
        title: '',
        shortTitle: '',
        badge: 'PRÉ-CURSO TÉCNICO',
        description: '',
        accentColor: 'emerald',
        officialMatrixReference: '',
      });
      if (data.course?.id) {
        setModuleForm((prev) => ({ ...prev, courseId: data.course.id }));
        setDisciplineForm((prev) => ({ ...prev, courseId: data.course.id, moduleId: 1 }));
      }
      await loadData(selectedCourseId);
      onCoursesUpdated?.();
    } catch (err: any) {
      setActionFeedback({ type: 'error', text: err.message || 'Erro ao criar curso.' });
    } finally {
      setCreatingCourse(false);
    }
  };

  // Adicionar módulo ao curso
  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setAddingModule(true);
      setActionFeedback(null);
      const res = await fetch(`/api/v1/admin/courses/${encodeURIComponent(moduleForm.courseId)}/modules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: moduleForm.title,
          subtitle: moduleForm.subtitle,
          description: moduleForm.description,
          isSingleStage: moduleForm.isSingleStage,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao adicionar módulo.');

      setActionFeedback({ type: 'success', text: data.message || 'Módulo adicionado com sucesso.' });
      setModuleForm((prev) => ({ ...prev, title: '', subtitle: '', description: '', isSingleStage: false }));
      await loadData(selectedCourseId);
      onCoursesUpdated?.();
    } catch (err: any) {
      setActionFeedback({ type: 'error', text: err.message || 'Erro ao adicionar módulo.' });
    } finally {
      setAddingModule(false);
    }
  };

  // Adicionar disciplina (sempre 10h automáticas no backend)
  const handleAddDiscipline = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setAddingDiscipline(true);
      setActionFeedback(null);
      const res = await fetch(`/api/v1/admin/courses/${encodeURIComponent(disciplineForm.courseId)}/disciplines`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleId: Number(disciplineForm.moduleId) || 1,
          code: disciplineForm.code,
          title: disciplineForm.title,
          summary: disciplineForm.summary,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao cadastrar disciplina.');

      setActionFeedback({
        type: 'success',
        text: `${data.message} Carga horária do curso atualizada automaticamente para ${data.courseTotalHours}h.`,
      });
      setDisciplineForm((prev) => ({ ...prev, code: '', title: '', summary: '' }));
      await loadData(selectedCourseId);
      onCoursesUpdated?.();
    } catch (err: any) {
      setActionFeedback({ type: 'error', text: err.message || 'Erro ao cadastrar disciplina.' });
    } finally {
      setAddingDiscipline(false);
    }
  };

  // Vincular professor ao curso
  const handleAssignTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setAssigningTeacher(true);
      setActionFeedback(null);
      const res = await fetch(`/api/v1/admin/courses/${encodeURIComponent(teacherForm.courseId)}/teachers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emailOrUserId: teacherForm.emailOrUserId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao vincular professor.');

      setActionFeedback({ type: 'success', text: data.message || 'Professor vinculado ao curso.' });
      setTeacherForm((prev) => ({ ...prev, emailOrUserId: '' }));
      await loadData(selectedCourseId);
    } catch (err: any) {
      setActionFeedback({ type: 'error', text: err.message || 'Erro ao vincular professor.' });
    } finally {
      setAssigningTeacher(false);
    }
  };

  const courseOptions = adminCourses.length > 0 ? adminCourses : courses;
  const selectedCourseObj = courseOptions.find((c) => c.id === selectedCourseId) || courseOptions[0];
  const totalCourseDisciplines = selectedCourseObj?.totalDisciplines ?? selectedCourseObj?.disciplinesCount ?? 20;
  const totalCourseHours = selectedCourseObj?.totalHours ?? totalCourseDisciplines * 10;

  // Filtro de busca de estudantes
  const filteredStudents = students.filter((s) => {
    const term = searchTerm.toLowerCase();
    return (
      s.name.toLowerCase().includes(term) ||
      s.email.toLowerCase().includes(term) ||
      (s.registrationNumber && s.registrationNumber.toLowerCase().includes(term))
    );
  });

  const totalCompletedStudents = students.filter((s) => {
    const reqTotal = s.totalDisciplinesCount || totalCourseDisciplines;
    return reqTotal > 0 && s.completedDisciplinesCount >= reqTotal;
  }).length;

  const averageProgress =
    students.length > 0
      ? Math.round(students.reduce((acc, s) => acc + s.overallPercent, 0) / students.length)
      : 0;

  const selectedCourseModulesForForm = courseModulesMap[disciplineForm.courseId] || [];

  return (
    <div className="space-y-6 pb-12">
      {/* Banner Superior da Área Administrativa */}
      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-xl bg-[#006633] text-white flex items-center justify-center font-bold shadow-xs shrink-0">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-emerald-800 uppercase bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                  {user.role === 'administrador' ? 'Painel do Administrador' : 'Painel Docente'}
                </span>
                <span className="text-xs text-gray-500 font-medium">
                  Gestão Multi-Cursos • Registros Isolados por Curso
                </span>
              </div>
              <h1 className="text-2xl font-black text-gray-900 mt-0.5">Gestão Acadêmica, Cursos e Certificados</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center space-x-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5">
              <LayoutGrid className="w-4 h-4 text-[#006633]" />
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                aria-label="Selecionar curso para relatório"
                className="text-xs font-bold text-gray-800 bg-transparent focus:outline-none cursor-pointer max-w-[260px]"
              >
                {courseOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortTitle} ({c.totalDisciplines ?? c.disciplinesCount ?? 0} disc • {c.totalHours ?? 0}h)
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => loadData(selectedCourseId)}
              className="flex items-center space-x-1.5 px-3 py-2 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors cursor-pointer"
              title="Recarregar dados"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Atualizar</span>
            </button>
          </div>
        </div>

        <p className="text-sm text-gray-600 mt-3 max-w-4xl">
          Relatório acadêmico isolado do curso{' '}
          <strong className="text-gray-900">{selectedCourseObj?.title || 'Curso Selecionado'}</strong>:{' '}
          <strong>{totalCourseDisciplines}</strong> componentes curriculares × 10h ={' '}
          <strong className="text-[#006633]">{totalCourseHours} horas</strong> de pré-curso.
        </p>

        {/* Estatísticas Rápidas */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
          <div className="p-4 bg-emerald-50/60 rounded-xl border border-emerald-100">
            <div className="flex items-center justify-between text-xs text-emerald-800 font-semibold mb-1">
              <span>Alunos Cadastrados</span>
              <Users className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-black text-emerald-950">{students.length}</p>
            <p className="text-[11px] text-emerald-700 mt-0.5">Neste ambiente de curso</p>
          </div>

          <div className="p-4 bg-blue-50/60 rounded-xl border border-blue-100">
            <div className="flex items-center justify-between text-xs text-blue-800 font-semibold mb-1">
              <span>Concluintes ({totalCourseDisciplines}/{totalCourseDisciplines})</span>
              <CheckCircle2 className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-black text-blue-950">{totalCompletedStudents}</p>
            <p className="text-[11px] text-blue-700 mt-0.5">Aprovados no currículo</p>
          </div>

          <div className="p-4 bg-amber-50/60 rounded-xl border border-amber-100">
            <div className="flex items-center justify-between text-xs text-amber-800 font-semibold mb-1">
              <span>Certificados do Curso</span>
              <Award className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-2xl font-black text-amber-950">{certificates.length}</p>
            <p className="text-[11px] text-amber-700 mt-0.5">Diplomas emitidos</p>
          </div>

          <div className="p-4 bg-purple-50/60 rounded-xl border border-purple-100">
            <div className="flex items-center justify-between text-xs text-purple-800 font-semibold mb-1">
              <span>Média de Progresso</span>
              <TrendingUp className="w-4 h-4 text-purple-600" />
            </div>
            <p className="text-2xl font-black text-purple-950">{averageProgress}%</p>
            <p className="text-[11px] text-purple-700 mt-0.5">Neste pré-curso ({totalCourseHours}h)</p>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {actionFeedback && (
        <div
          className={`p-4 rounded-xl text-xs flex items-center justify-between border ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-center space-x-2">
            {actionFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            )}
            <span>{actionFeedback.text}</span>
          </div>
          <button
            onClick={() => setActionFeedback(null)}
            className="text-gray-500 hover:text-gray-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sub-Navegação */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
        <button
          onClick={() => setActiveSubTab('students')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'students'
              ? 'bg-[#006633] text-white shadow-xs'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Estudantes da Turma ({students.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('certificates')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'certificates'
              ? 'bg-[#006633] text-white shadow-xs'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Certificados do Curso ({certificates.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('courses')}
          className={`flex items-center space-x-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
            activeSubTab === 'courses'
              ? 'bg-[#006633] text-white shadow-xs'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Gerenciar Cursos &amp; Matriz ({courseOptions.length})</span>
        </button>
      </div>

      {/* 1. ABA ESTUDANTES */}
      {activeSubTab === 'students' && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Buscar por nome, e-mail ou matrícula..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
              />
            </div>
            <div className="text-xs text-gray-500">
              Mostrando <strong className="text-gray-800">{filteredStudents.length}</strong> de {students.length} estudantes
            </div>
          </div>

          {loading ? (
            <div className="p-12 text-center text-xs text-gray-500">
              <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              Carregando registros acadêmicos...
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-12 text-center text-xs text-gray-500 space-y-1">
              <Users className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="font-semibold text-gray-700">Nenhum estudante localizado.</p>
              <p className="text-gray-400">Verifique os filtros de busca informados acima.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/75 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-4">Estudante</th>
                    <th className="py-3 px-4">Matrícula</th>
                    <th className="py-3 px-4">Progresso no Curso</th>
                    <th className="py-3 px-4">Aprovações (Nota &ge; 7,0)</th>
                    <th className="py-3 px-4">Certificação</th>
                    <th className="py-3 px-4 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredStudents.map((s) => {
                    const reqTotal = s.totalDisciplinesCount || totalCourseDisciplines;
                    const isAllDone = reqTotal > 0 && s.completedDisciplinesCount >= reqTotal;
                    return (
                      <tr key={s.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3 px-4">
                          <div>
                            <p className="font-bold text-gray-900">{s.name}</p>
                            <p className="text-[11px] text-gray-500">{s.email}</p>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-gray-700">
                          {s.registrationNumber || 'IF-PENDENTE'}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center space-x-2">
                            <div className="w-24 bg-gray-200 rounded-full h-2 overflow-hidden">
                              <div
                                className="bg-[#006633] h-full rounded-full transition-all duration-300"
                                style={{ width: `${s.overallPercent}%` }}
                              />
                            </div>
                            <span className="font-bold text-gray-800">{s.overallPercent}%</span>
                            <span className="text-[10px] text-gray-500">
                              ({s.hoursCompleted ?? 0}h/{s.totalHoursItemized ?? totalCourseHours}h)
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                              isAllDone
                                ? 'bg-emerald-100 text-emerald-800'
                                : s.completedDisciplinesCount > 0
                                ? 'bg-blue-50 text-blue-800'
                                : 'bg-gray-100 text-gray-600'
                            }`}
                          >
                            {s.completedDisciplinesCount} / {reqTotal} componentes
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {s.hasCertificate ? (
                            <span className="inline-flex items-center space-x-1 text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 text-[11px]">
                              <Award className="w-3.5 h-3.5 text-emerald-600" />
                              <span>{s.certificateCode}</span>
                            </span>
                          ) : isAllDone ? (
                            <span className="text-blue-700 font-medium bg-blue-50 px-2 py-0.5 rounded text-[11px]">
                              Elegível para Emissão
                            </span>
                          ) : (
                            <span className="text-gray-400 text-[11px]">
                              Pendente ({Math.max(0, reqTotal - s.completedDisciplinesCount)} rest.)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleOpenStudentDetail(s.id)}
                            className="inline-flex items-center space-x-1 text-emerald-700 hover:text-emerald-900 font-bold bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                          >
                            <span>Prontuário</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 2. ABA CERTIFICADOS EMITIDOS */}
      {activeSubTab === 'certificates' && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-sm font-bold text-gray-900 flex items-center space-x-2">
              <FileBadge className="w-4 h-4 text-emerald-700" />
              <span>Livro de Registro de Certificados — {selectedCourseObj?.shortTitle || selectedCourseId}</span>
            </h2>
            <span className="text-xs text-gray-500">
              Total de registros: <strong className="text-gray-800">{certificates.length}</strong>
            </span>
          </div>

          {loading ? (
            <div className="p-12 text-center text-xs text-gray-500">
              <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              Consultando livro de certificados...
            </div>
          ) : certificates.length === 0 ? (
            <div className="p-12 text-center text-xs text-gray-500 space-y-2">
              <Award className="w-10 h-10 text-gray-300 mx-auto" />
              <p className="font-semibold text-gray-700 text-sm">Nenhum certificado emitido neste curso até o momento.</p>
              <p className="text-gray-400 max-w-md mx-auto">
                Os certificados são emitidos quando os alunos completam integralmente os {totalCourseDisciplines}{' '}
                componentes curriculares do curso com nota mínima 7,0 ({totalCourseHours}h).
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-gray-50/75 text-gray-600 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-3 px-4">Chave de Autenticidade</th>
                    <th className="py-3 px-4">Estudante Diplomado</th>
                    <th className="py-3 px-4">Curso e Carga Horária</th>
                    <th className="py-3 px-4">Data de Emissão</th>
                    <th className="py-3 px-4">Situação Registral</th>
                    <th className="py-3 px-4 text-right">Ações Oficiais</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {certificates.map((c) => {
                    const compCount = Math.round((c.totalHours || totalCourseHours) / 10);
                    return (
                      <tr key={c.id} className="hover:bg-gray-50/80 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-emerald-800">{c.validationCode}</td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-gray-900">{c.userName}</p>
                          <p className="text-[11px] text-gray-500">ID: {c.userId.slice(0, 10)}...</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-gray-800 font-medium">{c.courseTitle}</p>
                          <p className="text-[11px] text-emerald-700 font-semibold">
                            {c.totalHours} Horas • {compCount} Componentes (10h/disc.)
                          </p>
                        </td>
                        <td className="py-3 px-4 text-gray-600">{c.completionDate}</td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center space-x-1 text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold text-[11px] border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span className="capitalize">{c.status}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right space-x-2">
                          <a
                            href={`/api/v1/certificates/download/${c.validationCode}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center space-x-1 bg-[#006633] hover:bg-[#004d25] text-white px-2.5 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                            <span>Baixar PDF</span>
                          </a>
                          <a
                            href={`/api/v1/certificates/verify/${c.validationCode}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center space-x-1 bg-gray-100 hover:bg-gray-200 text-gray-700 px-2.5 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Validar</span>
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 3. ABA GERENCIAR CURSOS & MATRIZ MULTI-CURSOS */}
      {activeSubTab === 'courses' && (
        <div className="space-y-6">
          {/* Visão Geral dos Cursos Cadastrados */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-gray-900 flex items-center space-x-2">
                  <LayoutGrid className="w-4 h-4 text-[#006633]" />
                  <span>Pré-Cursos Cadastrados na CAMPUS IA</span>
                </h2>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Regra automática ativa: cada disciplina possui 10h e o total do pré-curso é calculado como{' '}
                  <strong>disciplinas × 10h</strong>.
                </p>
              </div>
              <span className="text-xs font-bold text-[#006633] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                {courseOptions.length} cursos registrados
              </span>
            </div>

            <div className="divide-y divide-gray-100">
              {courseOptions.map((c) => {
                const discCount = c.totalDisciplines ?? c.disciplinesCount ?? 0;
                const modCount = c.totalModules ?? c.modulesCount ?? 0;
                const calcHours = c.totalHours ?? discCount * 10;
                const teachers = courseTeachersMap[c.id] || [];
                return (
                  <div key={c.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-gray-50/70">
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-black uppercase bg-emerald-100 text-[#004d25] px-2 py-0.5 rounded">
                          {c.badge}
                        </span>
                        <span className="text-[10px] font-mono text-gray-500">ID: {c.id}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            c.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {c.isActive ? 'Ativo' : 'Inativo'}
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-gray-900">{c.title}</h3>
                      <p className="text-xs text-gray-600">{c.description}</p>
                      {teachers.length > 0 && (
                        <p className="text-[11px] text-emerald-800">
                          <strong>Docentes vinculados:</strong> {teachers.map((t) => `${t.name} (${t.email})`).join(', ')}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <div className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-center min-w-[82px]">
                        <span className="text-[10px] text-gray-500 block">Módulos</span>
                        <span className="text-base font-black text-gray-900">{modCount}</span>
                      </div>
                      <div className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-center min-w-[88px]">
                        <span className="text-[10px] text-gray-500 block">Disciplinas</span>
                        <span className="text-base font-black text-gray-900">{discCount}</span>
                      </div>
                      <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-center min-w-[96px]">
                        <span className="text-[10px] text-emerald-800 block">Carga Total</span>
                        <span className="text-base font-black text-[#004d25]">{calcHours}h</span>
                      </div>
                      <button
                        onClick={() => setSelectedCourseId(c.id)}
                        className="px-3 py-2 bg-[#006633] hover:bg-[#004d25] text-white text-xs font-bold rounded-xl cursor-pointer"
                      >
                        Selecionar Relatório
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Formulários de Expansão Multi-Cursos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 3.1 Criar Novo Pré-Curso */}
            <form onSubmit={handleCreateCourse} className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs space-y-3">
              <div className="flex items-center space-x-2 border-b border-gray-100 pb-3">
                <Plus className="w-4 h-4 text-[#006633]" />
                <h3 className="text-sm font-black text-gray-900">Cadastrar Novo Pré-Curso</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Nome Completo do Curso</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex.: CURSO TÉCNICO EM ENFERMAGEM — PRÉ-CURSO CAMPUS IA"
                    value={newCourseForm.title}
                    onChange={(e) => setNewCourseForm((prev) => ({ ...prev, title: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Nome Curto (Card/Menu)</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex.: Técnico em Enfermagem"
                    value={newCourseForm.shortTitle}
                    onChange={(e) => setNewCourseForm((prev) => ({ ...prev, shortTitle: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Selo de Identificação</label>
                  <input
                    type="text"
                    value={newCourseForm.badge}
                    onChange={(e) => setNewCourseForm((prev) => ({ ...prev, badge: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Descrição do Pré-Curso</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Descreva os objetivos e a área técnica atendida pelo pré-curso..."
                    value={newCourseForm.description}
                    onChange={(e) => setNewCourseForm((prev) => ({ ...prev, description: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Tema Visual</label>
                  <select
                    value={newCourseForm.accentColor}
                    onChange={(e) => setNewCourseForm((prev) => ({ ...prev, accentColor: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="emerald">Verde Institucional (Emerald)</option>
                    <option value="teal">Verde-Azulado Saúde (Teal)</option>
                    <option value="amber">Âmbar Técnico (Amber)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Referência Documental Oficial (Opcional)</label>
                  <input
                    type="text"
                    placeholder="Ex.: Matriz CETAM 1.200h (referência documental)"
                    value={newCourseForm.officialMatrixReference}
                    onChange={(e) =>
                      setNewCourseForm((prev) => ({ ...prev, officialMatrixReference: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingCourse}
                className="w-full bg-[#006633] hover:bg-[#004d25] disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
              >
                {creatingCourse ? 'Criando pré-curso...' : 'Criar Novo Pré-Curso na Plataforma'}
              </button>
            </form>

            {/* 3.2 Adicionar Módulo */}
            <form onSubmit={handleAddModule} className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs space-y-3">
              <div className="flex items-center space-x-2 border-b border-gray-100 pb-3">
                <Layers className="w-4 h-4 text-[#006633]" />
                <h3 className="text-sm font-black text-gray-900">Adicionar Módulo ao Curso</h3>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Curso de Destino</label>
                  <select
                    value={moduleForm.courseId}
                    onChange={(e) => setModuleForm((prev) => ({ ...prev, courseId: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {courseOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortTitle} ({c.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">Título do Módulo</label>
                    <input
                      type="text"
                      required
                      placeholder="Ex.: Módulo II — Específico"
                      value={moduleForm.title}
                      onChange={(e) => setModuleForm((prev) => ({ ...prev, title: e.target.value }))}
                      className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">Subtítulo</label>
                    <input
                      type="text"
                      placeholder="Ex.: Práticas Laboratoriais"
                      value={moduleForm.subtitle}
                      onChange={(e) => setModuleForm((prev) => ({ ...prev, subtitle: e.target.value }))}
                      className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Descrição</label>
                  <input
                    type="text"
                    placeholder="Resumo dos objetivos do módulo..."
                    value={moduleForm.description}
                    onChange={(e) => setModuleForm((prev) => ({ ...prev, description: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <label className="flex items-center space-x-2 text-xs text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={moduleForm.isSingleStage}
                    onChange={(e) => setModuleForm((prev) => ({ ...prev, isSingleStage: e.target.checked }))}
                    className="rounded border-gray-300 text-[#006633]"
                  />
                  <span>Marcar como Etapa Única (ex.: preparação para Estágio Supervisionado)</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={addingModule}
                className="w-full bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
              >
                {addingModule ? 'Adicionando módulo...' : 'Adicionar Módulo'}
              </button>
            </form>

            {/* 3.3 Adicionar Disciplina (Regra 10h Obrigatória) */}
            <form onSubmit={handleAddDiscipline} className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div className="flex items-center space-x-2">
                  <BookOpen className="w-4 h-4 text-[#006633]" />
                  <h3 className="text-sm font-black text-gray-900">Adicionar Disciplina ao Curso</h3>
                </div>
                <span className="inline-flex items-center space-x-1 text-[10px] font-bold bg-emerald-50 text-[#006633] border border-emerald-200 px-2 py-0.5 rounded-full">
                  <Clock className="w-3 h-3" />
                  <span>10h obrigatórias</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Curso</label>
                  <select
                    value={disciplineForm.courseId}
                    onChange={(e) =>
                      setDisciplineForm((prev) => ({ ...prev, courseId: e.target.value, moduleId: 1 }))
                    }
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {courseOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Módulo</label>
                  {selectedCourseModulesForForm.length > 0 ? (
                    <select
                      value={disciplineForm.moduleId}
                      onChange={(e) =>
                        setDisciplineForm((prev) => ({ ...prev, moduleId: Number(e.target.value) }))
                      }
                      className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {selectedCourseModulesForForm.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="number"
                      min={1}
                      value={disciplineForm.moduleId}
                      onChange={(e) =>
                        setDisciplineForm((prev) => ({ ...prev, moduleId: Number(e.target.value) || 1 }))
                      }
                      className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Código da Disciplina</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex.: AC-402"
                    value={disciplineForm.code}
                    onChange={(e) => setDisciplineForm((prev) => ({ ...prev, code: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Carga Horária (Fixa)</label>
                  <input
                    type="text"
                    readOnly
                    value="10 horas (calculada automaticamente)"
                    className="w-full px-3 py-2 text-xs bg-emerald-50 text-emerald-900 font-bold border border-emerald-200 rounded-lg cursor-not-allowed"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Nome da Disciplina</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex.: Controle de Qualidade Laboratorial Avançado"
                    value={disciplineForm.title}
                    onChange={(e) => setDisciplineForm((prev) => ({ ...prev, title: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Ementa / Resumo</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Descreva os conteúdos programáticos da disciplina..."
                    value={disciplineForm.summary}
                    onChange={(e) => setDisciplineForm((prev) => ({ ...prev, summary: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={addingDiscipline}
                className="w-full bg-[#006633] hover:bg-[#004d25] disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
              >
                {addingDiscipline ? 'Cadastrando...' : 'Cadastrar Disciplina (+10h Automáticas)'}
              </button>
            </form>

            {/* 3.4 Vincular Professor ao Curso */}
            <form onSubmit={handleAssignTeacher} className="bg-white p-5 rounded-2xl border border-gray-200 shadow-xs space-y-3 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center space-x-2 border-b border-gray-100 pb-3">
                  <UserPlus className="w-4 h-4 text-[#006633]" />
                  <h3 className="text-sm font-black text-gray-900">Vincular Docente ao Curso</h3>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">Curso</label>
                  <select
                    value={teacherForm.courseId}
                    onChange={(e) => setTeacherForm((prev) => ({ ...prev, courseId: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {courseOptions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-700 mb-1">
                    E-mail Institucional ou ID do Professor
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex.: prof.carlos@campus.edu.br"
                    value={teacherForm.emailOrUserId}
                    onChange={(e) => setTeacherForm((prev) => ({ ...prev, emailOrUserId: e.target.value }))}
                    className="w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl text-[11px] text-gray-600 space-y-1">
                  <p className="font-bold text-gray-800">Docentes atualmente vinculados neste curso:</p>
                  {(courseTeachersMap[teacherForm.courseId] || []).length === 0 ? (
                    <p className="text-gray-400">Nenhum docente específico vinculado até o momento.</p>
                  ) : (
                    <ul className="space-y-1">
                      {(courseTeachersMap[teacherForm.courseId] || []).map((t) => (
                        <li key={t.id} className="text-emerald-800 font-medium">
                          • {t.name} ({t.email})
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={assigningTeacher}
                className="w-full bg-gray-900 hover:bg-gray-800 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-xs transition-colors cursor-pointer mt-3"
              >
                {assigningTeacher ? 'Vinculando...' : 'Vincular Docente ao Curso'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 4. MODAL DE PRONTUÁRIO ACADÊMICO DETALHADO DO ESTUDANTE */}
      {selectedStudentId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-150">
            {/* Cabeçalho do Prontuário */}
            <div className="p-5 border-b border-gray-200 flex justify-between items-center bg-[#004d25] text-white">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center font-bold">
                  <BookOpen className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Prontuário e Histórico Acadêmico</h3>
                  <p className="text-xs text-emerald-200">
                    {studentDetail?.courseTitle || selectedCourseObj?.title || 'Pré-Curso CAMPUS IA'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setSelectedStudentId(null);
                  setStudentDetail(null);
                }}
                className="p-1 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Conteúdo do Prontuário */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {detailLoading || !studentDetail ? (
                <div className="py-16 text-center text-xs text-gray-500">
                  <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                  Carregando prontuário acadêmico...
                </div>
              ) : (
                <>
                  {/* Dados Pessoais e Matrícula */}
                  <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-base font-bold text-gray-900">{studentDetail.student.name}</p>
                      <p className="text-xs text-gray-500">{studentDetail.student.email}</p>
                      <p className="text-xs text-gray-600 font-mono mt-1">
                        Matrícula: <strong>{studentDetail.student.registrationNumber || 'IF-PENDENTE'}</strong>
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="text-xs text-gray-500">Status Curricular neste Curso</span>
                      <p className="text-lg font-black text-emerald-800">
                        {studentDetail.approvedDisciplinesCount} / {studentDetail.totalDisciplinesCount} Componentes
                      </p>
                      <span
                        className={`inline-block mt-0.5 text-[11px] font-bold px-2 py-0.5 rounded ${
                          studentDetail.totalDisciplinesCount > 0 &&
                          studentDetail.approvedDisciplinesCount >= studentDetail.totalDisciplinesCount
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {studentDetail.totalDisciplinesCount > 0 &&
                        studentDetail.approvedDisciplinesCount >= studentDetail.totalDisciplinesCount
                          ? 'Currículo Integral Concluído'
                          : 'Em Formação Técnica'}
                      </span>
                    </div>
                  </div>

                  {/* Certificado Emitido (se houver) */}
                  {studentDetail.certificate && (
                    <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <Award className="w-6 h-6 text-emerald-700" />
                        <div>
                          <p className="text-xs font-bold text-emerald-950">Certificado Oficial Emitido</p>
                          <p className="text-xs font-mono text-emerald-800">
                            Chave: {studentDetail.certificate.validationCode}
                          </p>
                          <p className="text-[11px] text-emerald-700">
                            Emitido em: {studentDetail.certificate.completionDate}
                          </p>
                        </div>
                      </div>
                      <a
                        href={`/api/v1/certificates/download/${studentDetail.certificate.validationCode}`}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-[#006633] hover:bg-[#004d25] text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center space-x-1.5 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Baixar PDF</span>
                      </a>
                    </div>
                  )}

                  {/* Detalhamento dos Componentes Curriculares do Curso */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Desempenho por Componente Curricular ({studentDetail.totalDisciplinesCount} Disciplinas •{' '}
                      {studentDetail.totalHoursItemized ?? studentDetail.totalDisciplinesCount * 10}h)
                    </h4>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {studentDetail.disciplines.map((d) => (
                        <div
                          key={d.disciplineId}
                          className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
                            d.approved ? 'bg-emerald-50/50 border-emerald-200' : 'bg-gray-50 border-gray-200'
                          }`}
                        >
                          <div className="space-y-0.5 max-w-[240px]">
                            <div className="flex items-center space-x-1.5">
                              <span className="font-mono text-[10px] text-gray-500 font-semibold">{d.code}</span>
                              <span className="text-[10px] bg-gray-200 px-1 rounded text-gray-700">Módulo {d.moduleId}</span>
                            </div>
                            <p className="font-bold text-gray-900 truncate">{d.title}</p>
                            <p className="text-[11px] text-gray-500">
                              Carga: {d.hours}h • {d.completedSteps}/{d.totalSteps} etapas
                            </p>
                          </div>

                          <div className="text-right">
                            {d.approved ? (
                              <div>
                                <span className="inline-flex items-center space-x-1 text-emerald-800 font-black text-xs">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>Nota: {d.finalGrade?.toFixed(1) || '10.0'}</span>
                                </span>
                                <p className="text-[10px] text-emerald-700 font-semibold">Aprovado</p>
                              </div>
                            ) : (
                              <div>
                                <span className="text-gray-500 font-semibold text-[11px]">
                                  {d.completedSteps > 0 ? `${d.percent}%` : 'Não iniciado'}
                                </span>
                                <p className="text-[10px] text-amber-700 font-medium">Pendente</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Rodapé do Modal */}
            <div className="p-4 border-t border-gray-100 bg-gray-50 flex justify-end">
              <button
                onClick={() => {
                  setSelectedStudentId(null);
                  setStudentDetail(null);
                }}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 text-xs font-bold rounded-lg transition-colors cursor-pointer"
              >
                Fechar Prontuário
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
