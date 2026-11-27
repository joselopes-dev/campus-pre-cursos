import React, { useState, useEffect } from 'react';
import { User, Certificate, Course } from '../types/index.ts';
import {
  Award,
  Search,
  CheckCircle,
  AlertTriangle,
  FileBadge,
  Download,
  ExternalLink,
  Copy,
  Check,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

interface CertificatesModalProps {
  user: User;
  activeCourse?: Course;
  courses?: Course[];
  onSelectCourse?: (courseId: string) => void;
  progressData: any;
  onClose?: () => void;
}

interface MyCertificateResponse {
  courseId: string;
  hasCertificate: boolean;
  certificate: Certificate | null;
  allCertificates?: Certificate[];
  eligible: boolean;
  approvedDisciplinesCount: number;
  totalDisciplinesCount: number;
  courseTitle: string;
  totalHours: number;
  studentName: string;
  registrationNumber?: string;
  requirements: string[];
}

export const CertificatesModal: React.FC<CertificatesModalProps> = ({
  user,
  activeCourse,
  courses = [],
  onSelectCourse,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(activeCourse?.id || 'curso-ia');
  const [certInfo, setCertInfo] = useState<MyCertificateResponse | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [issuing, setIssuing] = useState(false);
  const [issueError, setIssueError] = useState<string | null>(null);
  const [issueSuccess, setIssueSuccess] = useState<string | null>(null);

  // Verificador Público
  const [verificationCode, setVerificationCode] = useState('');
  const [verificationResult, setVerificationResult] = useState<any>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (activeCourse?.id) {
      setSelectedCourseId(activeCourse.id);
    }
  }, [activeCourse?.id]);

  // Carrega status de certificado do aluno autenticado para o curso selecionado
  const fetchMyCertificate = async (courseIdToFetch: string) => {
    try {
      setLoadingInfo(true);
      setIssueError(null);
      setIssueSuccess(null);
      const res = await fetch(`/api/v1/certificates/my?courseId=${encodeURIComponent(courseIdToFetch)}`);
      if (res.ok) {
        const data: MyCertificateResponse = await res.json();
        setCertInfo(data);
      }
    } catch (err) {
      console.error('Erro ao consultar certificados do estudante:', err);
    } finally {
      setLoadingInfo(false);
    }
  };

  useEffect(() => {
    fetchMyCertificate(selectedCourseId);
  }, [user.id, selectedCourseId]);

  // Emissão de Certificado
  const handleIssueCertificate = async () => {
    try {
      setIssuing(true);
      setIssueError(null);
      setIssueSuccess(null);

      const res = await fetch('/api/v1/certificates/issue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId: selectedCourseId }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Falha ao emitir o certificado.');
      }

      setIssueSuccess(data.message || 'Certificado emitido e registrado com sucesso!');
      await fetchMyCertificate(selectedCourseId);
    } catch (err: any) {
      setIssueError(err.message || 'Erro durante a emissão.');
    } finally {
      setIssuing(false);
    }
  };

  // Verificação Pública
  const handleVerify = async (codeToVerify?: string) => {
    const code = (codeToVerify || verificationCode).trim();
    if (!code) return;

    try {
      setVerifying(true);
      setVerifyError(null);
      setVerificationResult(null);

      const res = await fetch(`/api/v1/certificates/verify/${encodeURIComponent(code)}`);
      const data = await res.json();

      if (!res.ok) {
        setVerifyError(data.message || data.error || 'Código de certificado não localizado.');
      } else {
        setVerificationResult(data);
      }
    } catch (err: any) {
      setVerifyError('Falha na verificação: ' + err.message);
    } finally {
      setVerifying(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const approvedCount = certInfo?.approvedDisciplinesCount ?? 0;
  const totalDisciplines = certInfo?.totalDisciplinesCount ?? 20;
  const totalHours = certInfo?.totalHours ?? totalDisciplines * 10;
  const courseTitle = certInfo?.courseTitle || activeCourse?.title || 'Pré-Curso de Inteligência Artificial';
  const isEligible = certInfo?.eligible === true;
  const hasCertificate = Boolean(certInfo?.hasCertificate && certInfo?.certificate);
  const progressRatio = totalDisciplines > 0 ? Math.round((approvedCount / totalDisciplines) * 100) : 0;

  return (
    <div className="space-y-6 pb-12">
      {/* Banner Principal */}
      <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                <Award className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <span className="text-xs font-bold text-amber-800 uppercase bg-amber-50 px-2 py-0.5 rounded">
                  Certificação Técnica Independente por Curso
                </span>
                <h1 className="text-2xl font-black text-gray-900">Certificados e Registro Acadêmico</h1>
              </div>
            </div>
            <p className="text-sm text-gray-600">
              Cada curso da <strong>CAMPUS IA</strong> emite certificado próprio após aprovação integral nos seus componentes curriculares ({totalHours}h em <strong>{courseTitle}</strong>), com QR Code e validação criptográfica pública.
            </p>
          </div>
        </div>

        {/* Seletor de Curso para Certificação */}
        {courses.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-100">
            {courses.map((c) => {
              const isSelected = c.id === selectedCourseId;
              return (
                <button
                  key={c.id}
                  onClick={() => {
                    setSelectedCourseId(c.id);
                    onSelectCourse?.(c.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer flex items-center space-x-1.5 ${
                    isSelected
                      ? 'bg-[#006633] text-white shadow-xs'
                      : 'bg-gray-100 text-gray-700 hover:bg-emerald-50 hover:text-[#006633]'
                  }`}
                >
                  <span>{c.badge}</span>
                  <span>•</span>
                  <span>{c.shortTitle}</span>
                  <span className={`text-[10px] px-1.5 rounded ${isSelected ? 'bg-white/20 text-white' : 'bg-white text-gray-600'}`}>
                    {c.totalHours ?? 0}h
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {issueSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 font-semibold">
          {issueSuccess}
        </div>
      )}

      {/* 1. SEÇÃO DE CERTIFICADO DO ESTUDANTE */}
      {loadingInfo ? (
        <div className="bg-white p-8 rounded-2xl border border-gray-200 text-center text-xs text-gray-500">
          <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
          Consultando registros acadêmicos do estudante...
        </div>
      ) : hasCertificate && certInfo?.certificate ? (
        <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 text-white p-7 rounded-2xl shadow-lg border border-emerald-700 relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-white/5 rounded-full pointer-events-none blur-2xl"></div>

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3">
              <div className="inline-flex items-center space-x-2 bg-emerald-700/80 text-emerald-100 px-3 py-1 rounded-full text-xs font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                <span>Certificado Oficial Emitido e Registrado</span>
              </div>

              <h2 className="text-2xl font-black text-white">
                {certInfo.certificate.courseTitle}
              </h2>

              <p className="text-sm text-emerald-100">
                Diplomado(a): <strong className="text-white">{certInfo.certificate.userName}</strong>
                {user.registration_number && (
                  <span> • Matrícula: <strong className="text-white">{user.registration_number}</strong></span>
                )}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs text-emerald-200 pt-1">
                <span>Carga Horária: <strong>{certInfo.certificate.totalHours} horas</strong></span>
                <span>•</span>
                <span>Conclusão: <strong>{certInfo.certificate.completionDate}</strong></span>
                <span>•</span>
                <span className="flex items-center space-x-1.5 bg-white/10 px-2.5 py-1 rounded font-mono text-emerald-100">
                  <span>Chave: {certInfo.certificate.validationCode}</span>
                  <button
                    onClick={() => copyToClipboard(certInfo.certificate!.validationCode)}
                    className="hover:text-white cursor-pointer ml-1"
                    title="Copiar código"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row md:flex-col gap-3 shrink-0">
              <a
                href={`/api/v1/certificates/download/${certInfo.certificate.validationCode}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center space-x-2 bg-amber-400 hover:bg-amber-300 text-gray-950 font-black px-5 py-3 rounded-xl text-xs transition-all shadow-md cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Baixar Certificado em PDF</span>
              </a>

              <button
                onClick={() => {
                  setVerificationCode(certInfo.certificate!.validationCode);
                  handleVerify(certInfo.certificate!.validationCode);
                }}
                className="inline-flex items-center justify-center space-x-1.5 bg-white/10 hover:bg-white/20 text-white font-semibold px-4 py-2.5 rounded-xl text-xs transition-colors cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-emerald-300" />
                <span>Consultar no Validador</span>
              </button>
            </div>
          </div>
        </div>
      ) : isEligible ? (
        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border-2 border-emerald-400 p-6 rounded-2xl shadow-xs space-y-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-emerald-100" />
            </div>
            <div>
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wide">
                Requisitos Integralmente Cumpridos
              </span>
              <h2 className="text-xl font-black text-gray-950">
                Parabéns! Você está apto(a) a emitir seu Certificado Oficial
              </h2>
            </div>
          </div>

          <p className="text-xs text-gray-700">
            Você obteve aprovação em todos os {totalDisciplines} componentes curriculares com nota mínima de 7,0 e cumpriu a carga horária regimental de {totalHours} horas do curso <strong>{courseTitle}</strong>.
          </p>

          {issueError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
              <span>{issueError}</span>
            </div>
          )}

          <div className="pt-2">
            <button
              onClick={handleIssueCertificate}
              disabled={issuing}
              className="bg-[#006633] hover:bg-[#004d25] disabled:opacity-50 text-white font-bold px-6 py-3 rounded-xl text-xs transition-all shadow-md flex items-center space-x-2 cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>{issuing ? 'Emitindo e Registrando Certificado...' : 'Emitir Certificado de Conclusão Agora'}</span>
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Requisitos para Obtenção do Certificado */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-gray-900 flex items-center space-x-2">
            <FileBadge className="w-5 h-5 text-[#006633]" />
            <span>Critérios Regimentais — {courseTitle}</span>
          </h2>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg border border-gray-200 text-xs">
              <div>
                <p className="font-bold text-gray-900">Carga Horária do Pré-Curso ({totalHours}h)</p>
                <p className="text-gray-500">{totalDisciplines} disciplinas × 10 horas por componente</p>
              </div>
              <span className={`font-black ${isEligible ? 'text-emerald-700' : 'text-gray-700'}`}>
                {progressRatio}%
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg border border-gray-200 text-xs">
              <div>
                <p className="font-bold text-gray-900">{totalDisciplines} Componentes Curriculares Aprovados</p>
                <p className="text-gray-500">Nota mínima obrigatória de 7,0 em cada avaliação final</p>
              </div>
              <span className={`font-black ${isEligible ? 'text-emerald-700' : 'text-amber-700'}`}>
                {approvedCount} / {totalDisciplines}
              </span>
            </div>

            {(certInfo?.requirements || []).map((req, idx) => (
              <div key={idx} className="p-2.5 rounded-lg bg-gray-50 border border-gray-200 text-[11px] text-gray-700">
                • {req}
              </div>
            ))}
          </div>

          <div className="pt-2 text-xs text-gray-500 border-t border-gray-100 flex items-center justify-between">
            <span>Estudante: <strong className="text-gray-800">{user.name}</strong></span>
            <span className="font-mono text-gray-600">{user.registration_number || 'IF-ALUNO'}</span>
          </div>
        </div>

        {/* Ferramenta de Verificação Pública de Autenticidade */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-xs space-y-4">
          <h2 className="text-base font-bold text-gray-900 flex items-center space-x-2">
            <Search className="w-5 h-5 text-[#006633]" />
            <span>Validador Público de Autenticidade</span>
          </h2>

          <p className="text-xs text-gray-600">
            Digite o código de validação impresso no documento para verificar a autenticidade nos registros da plataforma:
          </p>

          <div className="flex space-x-2">
            <input
              type="text"
              placeholder="Ex: IFIA-2026-A1B2 ou AC-2026-..."
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value.toUpperCase())}
              className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3.5 py-2 text-xs uppercase font-mono font-bold focus:ring-2 focus:ring-emerald-500 focus:bg-white outline-none"
            />
            <button
              onClick={() => handleVerify()}
              disabled={verifying || !verificationCode.trim()}
              className="bg-[#006633] hover:bg-[#004d25] disabled:opacity-50 text-white font-bold px-4 py-2 rounded-lg text-xs transition-colors cursor-pointer"
            >
              {verifying ? 'Consultando...' : 'Verificar'}
            </button>
          </div>

          {verifyError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{verifyError}</span>
            </div>
          )}

          {verificationResult && (
            <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl space-y-2 text-xs text-emerald-950 animate-in fade-in">
              <div className="flex items-center space-x-1.5 font-bold text-emerald-900">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>Certificado Autêntico e Registrado no Sistema</span>
              </div>
              <p>Instituição: <strong className="text-emerald-950">{verificationResult.institution}</strong></p>
              <p>Diplomado(a): <strong>{verificationResult.certificate.userName}</strong></p>
              <p>Curso: <strong>{verificationResult.certificate.courseTitle}</strong></p>
              <p>Carga Horária: <strong>{verificationResult.certificate.totalHours} horas</strong></p>
              <p>Código: <span className="font-mono font-bold text-emerald-900">{verificationResult.certificate.validationCode}</span></p>
              <p>Data de Conclusão: {verificationResult.certificate.completionDate}</p>
              <p>Situação Registral: <span className="font-bold uppercase text-emerald-700">{verificationResult.certificate.status}</span></p>
            </div>
          )}

          {certInfo?.allCertificates && certInfo.allCertificates.length > 0 && (
            <div className="pt-2 border-t border-gray-100 space-y-2">
              <p className="text-xs font-bold text-gray-800">Todos os seus certificados emitidos ({certInfo.allCertificates.length}):</p>
              <div className="space-y-1.5">
                {certInfo.allCertificates.map((c) => (
                  <div key={c.id} className="flex items-center justify-between p-2 rounded-lg bg-emerald-50/70 border border-emerald-200 text-[11px]">
                    <div className="truncate pr-2">
                      <p className="font-bold text-emerald-950 truncate">{c.courseTitle}</p>
                      <p className="text-emerald-700 font-mono">{c.validationCode} • {c.totalHours}h</p>
                    </div>
                    <a
                      href={`/api/v1/certificates/download/${c.validationCode}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#006633] font-bold hover:underline shrink-0"
                    >
                      PDF
                    </a>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="bg-gray-50 p-3 rounded-lg text-[11px] text-gray-500">
            A autenticidade é validada exclusivamente pelo backend via endpoint público <code className="text-emerald-800 font-mono">/api/v1/certificates/verify/:code</code>.
          </div>
        </div>
      </div>
    </div>
  );
};
