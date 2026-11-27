import { Course, Module, Discipline } from '../types/index.ts';

export const CLINICAL_COURSE_ID = 'curso-analises-clinicas';
export const CLINICAL_DISCIPLINE_HOURS = 10;

export const CLINICAL_COURSE: Course = {
  id: CLINICAL_COURSE_ID,
  slug: 'analises-clinicas',
  title: 'CURSO TÉCNICO DE NÍVEL MÉDIO EM ANÁLISES CLÍNICAS — PRÉ-CURSO CAMPUS IA',
  shortTitle: 'Técnico em Análises Clínicas',
  badge: 'AC',
  description:
    'Pré-curso preparatório estruturado conforme a matriz curricular CETAM (Módulo I Básico, Módulos I, II e III Específicos e Etapa Única), com 20 unidades curriculares de 10 horas cada.',
  accentColor: 'teal',
  officialMatrixReference:
    'Matriz Curricular CETAM — Curso Técnico de Nível Médio em Análises Clínicas (referência documental; pré-curso padronizado em 10h por unidade curricular).',
  disciplineHours: CLINICAL_DISCIPLINE_HOURS,
  isActive: true,
  order: 2,
};

export const CLINICAL_MODULES: Module[] = [
  {
    id: 1,
    courseId: CLINICAL_COURSE_ID,
    code: 'MOD-I-BASICO',
    title: 'Módulo I — Básico',
    subtitle: 'Formação geral, ética profissional, saúde coletiva e ciências biológicas fundamentais',
    total_hours: 70, // Calculado dinamicamente: 7 disciplinas x 10h
    description:
      'Bases comunicativas, éticas, físico-químicas, anatômicas, de gestão e prevenção em saúde para atuação laboratorial.',
    order: 1,
    isSingleStage: false,
  },
  {
    id: 2,
    courseId: CLINICAL_COURSE_ID,
    code: 'MOD-I-ESPECIFICO',
    title: 'Módulo I — Específico',
    subtitle: 'Biossegurança, biologia celular, coleta de amostras e hematologia clínica',
    total_hours: 50, // Calculado dinamicamente: 5 disciplinas x 10h
    description:
      'Procedimentos pré-analíticos, controle de qualidade, segurança do paciente e fundamentos hematológicos.',
    order: 2,
    isSingleStage: false,
  },
  {
    id: 3,
    courseId: CLINICAL_COURSE_ID,
    code: 'MOD-II-ESPECIFICO',
    title: 'Módulo II — Específico',
    subtitle: 'Imunodiagnóstico, urinálise, bioquímica clínica e parasitologia',
    total_hours: 40, // Calculado dinamicamente: 4 disciplinas x 10h
    description:
      'Análises sorológicas, físico-químicas e microscópicas de fluidos biológicos e identificação parasitológica.',
    order: 3,
    isSingleStage: false,
  },
  {
    id: 4,
    courseId: CLINICAL_COURSE_ID,
    code: 'MOD-III-ESPECIFICO',
    title: 'Módulo III — Específico',
    subtitle: 'Microbiologia clínica avançada e técnicas laboratoriais especiais',
    total_hours: 30, // Calculado dinamicamente: 3 disciplinas x 10h
    description:
      'Cultivo, identificação bacteriana e micológica, antibiograma e métodos moleculares/instrumentais especializados.',
    order: 4,
    isSingleStage: false,
  },
  {
    id: 5,
    courseId: CLINICAL_COURSE_ID,
    code: 'ETAPA-UNICA',
    title: 'Etapa Única',
    subtitle: 'Integração pré-curso preparatória para o Estágio Supervisionado',
    total_hours: 10, // Calculado dinamicamente: 1 componente x 10h
    description:
      'Componente preparatório da Etapa Única (10h no pré-curso), preservando a distinção documental em relação ao estágio supervisionado oficial da matriz CETAM.',
    order: 5,
    isSingleStage: true,
  },
];

export const CLINICAL_DISCIPLINES: Discipline[] = [
  // =====================================================================
  // MÓDULO I — BÁSICO (7 disciplinas x 10h = 70 horas)
  // =====================================================================
  {
    id: 'ac-disc-01',
    courseId: CLINICAL_COURSE_ID,
    order: 1,
    code: 'AC-101',
    moduleId: 1,
    moduleTitle: 'Módulo I — Básico',
    title: 'Português Instrumental',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Leitura crítica, interpretação de protocolos laboratoriais, redação técnica clara, coesão e terminologia aplicada à área de saúde e análises clínicas.',
    competencies: [
      'Interpretar manuais de equipamentos, bulas de reagentes e Procedimentos Operacionais Padrão (POPs)',
      'Redigir comunicações técnicas, registros de ocorrência e sínteses laboratoriais com precisão gramatical',
      'Aplicar terminologia científica e normas ortográficas na documentação clínica',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-basico/01-portugues-instrumental',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-02',
    courseId: CLINICAL_COURSE_ID,
    order: 2,
    code: 'AC-102',
    moduleId: 1,
    moduleTitle: 'Módulo I — Básico',
    title: 'Ética no Trabalho e Humanização',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Deontologia profissional na saúde, sigilo diagnóstico, acolhimento humanizado ao paciente na coleta, LGPD em dados clínicos e trabalho em equipe multiprofissional.',
    competencies: [
      'Aplicar princípios de sigilo profissional e proteção de dados sensíveis dos pacientes',
      'Praticar atendimento humanizado, empático e inclusivo no acolhimento pré-analítico',
      'Atuar em conformidade com o código de ética profissional e diretrizes do SUS',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-basico/02-etica-humanizacao',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-03',
    courseId: CLINICAL_COURSE_ID,
    order: 3,
    code: 'AC-103',
    moduleId: 1,
    moduleTitle: 'Módulo I — Básico',
    title: 'Metodologia para Elaboração de Relatórios Técnicos',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Estruturação de relatórios técnicos e científicos segundo normas ABNT, registro rastreável de ensaios laboratoriais, análise descritiva de resultados e documentação de não conformidades.',
    competencies: [
      'Estruturar relatórios técnicos laboratoriais com rigor metodológico e rastreabilidade',
      'Aplicar normas ABNT para citações, referências, tabelas e gráficos técnicos',
      'Documentar desvios analíticos, ações corretivas e validações de rotina',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-basico/03-metodologia-relatorios',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-04',
    courseId: CLINICAL_COURSE_ID,
    order: 4,
    code: 'AC-104',
    moduleId: 1,
    moduleTitle: 'Módulo I — Básico',
    title: 'Fundamentos de Físico-Química',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Soluções, concentrações (molaridade, normalidade, diluições seriadas), pH, soluções-tampão, equilíbrio ácido-base, espectrofotometria básica e termodinâmica aplicada ao laboratório.',
    competencies: [
      'Calcular e preparar soluções, reagentes e diluições seriadas com exatidão volumétrica',
      'Compreender equilíbrio ácido-base, escala de pH e atuação de sistemas tampão biológicos',
      'Relacionar princípios de espectrofotometria e lei de Beer-Lambert a dosagens clínicas',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-basico/04-fisico-quimica',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-05',
    courseId: CLINICAL_COURSE_ID,
    order: 5,
    code: 'AC-105',
    moduleId: 1,
    moduleTitle: 'Módulo I — Básico',
    title: 'Fundamentos de Anatomia e Fisiologia Humana',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Organização sistêmica do corpo humano: sistemas circulatório, renal, digestório, respiratório, endócrino e imunológico correlacionados aos principais marcadores laboratoriais.',
    competencies: [
      'Identificar estruturas anatômicas relevantes para punção venosa, arterial e coletas biológicas',
      'Correlacionar a fisiologia orgânica com parâmetros hematológicos, bioquímicos e urinários',
      'Reconhecer mecanismos de homeostase e alterações fisiopatológicas básicas',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-basico/05-anatomia-fisiologia',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-06',
    courseId: CLINICAL_COURSE_ID,
    order: 6,
    code: 'AC-106',
    moduleId: 1,
    moduleTitle: 'Módulo I — Básico',
    title: 'Educação em Saúde e Primeiros Socorros',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Promoção e prevenção em saúde, resposta inicial a intercorrências em sala de coleta (síncope vasovagal, hipoglicemia, reação anafilática), suporte básico de vida e acidentes ocupacionais.',
    competencies: [
      'Reconhecer sinais de emergência clínica durante o atendimento ao paciente no laboratório',
      'Executar condutas iniciais de primeiros socorros e acionar protocolos de urgência',
      'Desenvolver ações educativas de prevenção de agravos junto à comunidade e pacientes',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-basico/06-educacao-saude-socorros',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-07',
    courseId: CLINICAL_COURSE_ID,
    order: 7,
    code: 'AC-107',
    moduleId: 1,
    moduleTitle: 'Módulo I — Básico',
    title: 'Gestão em Saúde',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Organização de serviços laboratoriais públicos e privados, gestão de estoque e insumos diagnósticos, fluxos operacionais, indicadores de desempenho e legislação sanitária (RDC ANVISA).',
    competencies: [
      'Compreender o funcionamento administrativo e regulatório de laboratórios clínicos no SUS e rede privada',
      'Controlar prazos de validade, rastreabilidade de lotes e armazenamento de reagentes',
      'Interpretar indicadores operacionais de qualidade e tempo de resposta (TAT)',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-basico/07-gestao-saude',
    totalLessons: 1,
  },

  // =====================================================================
  // MÓDULO I — ESPECÍFICO (5 disciplinas x 10h = 50 horas)
  // =====================================================================
  {
    id: 'ac-disc-08',
    courseId: CLINICAL_COURSE_ID,
    order: 8,
    code: 'AC-108',
    moduleId: 2,
    moduleTitle: 'Módulo I — Específico',
    title: 'Qualidade e Segurança do Paciente e Biossegurança',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Níveis de biossegurança (NB-1 a NB-4), uso de EPIs e EPCs, NR-32, gerenciamento de resíduos de serviços de saúde (PGRSS), controle interno/externo da qualidade e metas de segurança do paciente.',
    competencies: [
      'Aplicar barreiras de contenção, EPIs, cabines de segurança biológica e descarte correto de perfurocortantes',
      'Implementar protocolos de identificação segura do paciente e rastreabilidade de amostras',
      'Interpretar cartas-controle de Levey-Jennings e regras de Westgard no controle de qualidade analítico',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-especifico/08-biosseguranca-qualidade',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-09',
    courseId: CLINICAL_COURSE_ID,
    order: 9,
    code: 'AC-109',
    moduleId: 2,
    moduleTitle: 'Módulo I — Específico',
    title: 'Biologia Celular',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Estrutura e fisiologia celular procariótica e eucariótica, organelas, membrana plasmática, transporte transmembrana, ciclo celular, mitose/meiose e técnicas básicas de microscopia.',
    competencies: [
      'Diferenciar estruturas celulares eucarióticas e procarióticas em preparações microscópicas',
      'Operar microscópio óptico com ajuste de iluminação, objetivas e imersão em óleo',
      'Correlacionar alterações morfofisiológicas celulares a processos patológicos e diagnósticos',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-especifico/09-biologia-celular',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-10',
    courseId: CLINICAL_COURSE_ID,
    order: 10,
    code: 'AC-110',
    moduleId: 2,
    moduleTitle: 'Módulo I — Específico',
    title: 'Fundamentos de Patologia Clínica',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Mecanismos de lesão celular, inflamação aguda e crônica, distúrbios hemodinâmicos, neoplasias e integração das fases pré-analítica, analítica e pós-analítica no diagnóstico laboratorial.',
    competencies: [
      'Compreender a correlação entre processos patológicos e alterações em exames laboratoriais',
      'Identificar interferentes pré-analíticos, analíticos e pós-analíticos nos laudos clínicos',
      'Reconhecer valores críticos que demandam comunicação imediata à equipe médica',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-especifico/10-patologia-clinica',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-11',
    courseId: CLINICAL_COURSE_ID,
    order: 11,
    code: 'AC-111',
    moduleId: 2,
    moduleTitle: 'Módulo I — Específico',
    title: 'Coleta e Manipulação de Amostras Biológicas',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Técnicas de flebotomia a vácuo e seringa, ordem correta dos tubos e anticoagulantes (EDTA, citrato, fluoreto, heparina, gel separador), preparo do paciente, centrifugação, transporte e critérios de rejeição.',
    competencies: [
      'Executar coleta de sangue venoso seguindo a ordem padronizada dos tubos e assepsia rigorosa',
      'Orientar pacientes quanto ao preparo adequado para coleta de urina, fezes, escarro e secreções',
      'Processar, centrifugar, aliquotar e acondicionar amostras biológicas garantindo estabilidade analítica',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-especifico/11-coleta-amostras',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-12',
    courseId: CLINICAL_COURSE_ID,
    order: 12,
    code: 'AC-112',
    moduleId: 2,
    moduleTitle: 'Módulo I — Específico',
    title: 'Hematologia',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Hematopoese, eritrograma, leucograma, plaquetograma, confecção e coloração de esfregaço sanguíneo (Panótico/May-Grünwald-Giemsa), índices hematimétricos, coagulograma e imuno-hematologia básica.',
    competencies: [
      'Preparar e corar extensões sanguíneas para análise morfológica em microscopia óptica',
      'Interpretar parâmetros do hemograma automatizado e correlacionar com contagem diferencial manual',
      'Executar provas básicas de hemostasia (TP, TTPA) e tipagem sanguínea ABO/Rh',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-1-especifico/12-hematologia',
    totalLessons: 1,
  },

  // =====================================================================
  // MÓDULO II — ESPECÍFICO (4 disciplinas x 10h = 40 horas)
  // =====================================================================
  {
    id: 'ac-disc-13',
    courseId: CLINICAL_COURSE_ID,
    order: 13,
    code: 'AC-201',
    moduleId: 3,
    moduleTitle: 'Módulo II — Específico',
    title: 'Imuno-sorologia',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Interação antígeno-anticorpo, testes rápidos imunocromatográficos, aglutinação em látex, ELISA, quimioluminescência, imunofluorescência e triagem sorológica de doenças infecciosas e autoimunes.',
    competencies: [
      'Executar reações de aglutinação, testes rápidos e ensaios imunoenzimáticos (ELISA)',
      'Compreender sensibilidade, especificidade, janela imunológica e efeito pró-zona',
      'Realizar leitura e controle de qualidade de reações sorológicas em rotina clínica',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-2-especifico/13-imuno-sorologia',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-14',
    courseId: CLINICAL_COURSE_ID,
    order: 14,
    code: 'AC-202',
    moduleId: 3,
    moduleTitle: 'Módulo II — Específico',
    title: 'Urinálise',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Exame qualitativo de urina (EAS / Tipo I): análise física (cor, aspecto, densidade), química (tiras reagentes) e microscópica do sedimento urinário (células, leucócitos, hemácias, cilindros e cristais).',
    competencies: [
      'Realizar exame físico e leitura padronizada de tiras reagentes químicas urinárias',
      'Centrifugar e identificar elementos figurados do sedimento urinário à microscopia',
      'Detectar interferentes de coleta, conservação inadequada e contaminação de amostras urinárias',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-2-especifico/14-urinalise',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-15',
    courseId: CLINICAL_COURSE_ID,
    order: 15,
    code: 'AC-203',
    moduleId: 3,
    moduleTitle: 'Módulo II — Específico',
    title: 'Bioquímica',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Dosagens bioquímicas clínicas: perfil glicêmico, lipídico, função renal (ureia, creatinina), função hepática (TGO/TGP, bilirrubinas, fosfatase alcalina), proteínas, eletrólitos e automação analítica.',
    competencies: [
      'Operar espectrofotômetros e analisadores bioquímicos semiautomáticos e automatizados',
      'Calibrar ensaios enzimáticos e colorimétricos verificando linearidade e controles internos',
      'Correlacionar marcadores bioquímicos séricos às principais disfunções metabólicas',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-2-especifico/15-bioquimica',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-16',
    courseId: CLINICAL_COURSE_ID,
    order: 16,
    code: 'AC-204',
    moduleId: 3,
    moduleTitle: 'Módulo II — Específico',
    title: 'Parasitologia',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Exame parasitológico de fezes (EPF): métodos de Hoffman-Pons-Janer, Faust, Ritchie, Baermann-Moraes e Kato-Katz; morfologia de helmintos, protozoários intestinais e hemoparasitos.',
    competencies: [
      'Executar técnicas de sedimentação espontânea, centrífugo-flutuação e exame direto a fresco',
      'Identificar microscopicamente cistos, trofozoítos, ovos e larvas de parasitos de interesse clínico',
      'Preparar esfregaços espessos (gota espessa) e delgados para pesquisa de hemoparasitos',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-2-especifico/16-parasitologia',
    totalLessons: 1,
  },

  // =====================================================================
  // MÓDULO III — ESPECÍFICO (3 disciplinas x 10h = 30 horas)
  // =====================================================================
  {
    id: 'ac-disc-17',
    courseId: CLINICAL_COURSE_ID,
    order: 17,
    code: 'AC-301',
    moduleId: 4,
    moduleTitle: 'Módulo III — Específico',
    title: 'Microbiologia I',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Morfologia e fisiologia bacteriana, esterilização e preparo de meios de cultura, técnicas de semeadura por esgotamento, coloração de Gram, coloração de Ziehl-Neelsen e cocos/bacilos de importância clínica.',
    competencies: [
      'Preparar, esterilizar em autoclave e controlar a esterilidade de meios de cultura laboratoriais',
      'Executar coloração diferencial de Gram e pesquisa de BAAR (Ziehl-Neelsen) com precisão',
      'Realizar semeadura qualitativa e quantitativa para isolamento de colônias bacterianas',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-3-especifico/17-microbiologia-1',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-18',
    courseId: CLINICAL_COURSE_ID,
    order: 18,
    code: 'AC-302',
    moduleId: 4,
    moduleTitle: 'Módulo III — Específico',
    title: 'Microbiologia II',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Provas bioquímicas de identificação bacteriana (catalase, coagulase, TSI, citrato, urease, indol), uroculturas, hemoculturas, coproculturas, teste de sensibilidade aos antimicrobianos (BrCAST/CLSI) e micologia clínica.',
    competencies: [
      'Interpretar séries bioquímicas de identificação para enterobactérias e bactérias não fermentadoras',
      'Executar e medir halos de inibição no antibiograma por disco-difusão (Kirby-Bauer)',
      'Processar amostras micológicas diretas (KOH) e cultivos para fungos leveduriformes e filamentosos',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-3-especifico/18-microbiologia-2',
    totalLessons: 1,
  },
  {
    id: 'ac-disc-19',
    courseId: CLINICAL_COURSE_ID,
    order: 19,
    code: 'AC-303',
    moduleId: 4,
    moduleTitle: 'Módulo III — Específico',
    title: 'Técnicas Especiais em Laboratório de Análises Clínicas',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Diagnóstico molecular (extração de ácidos nucleicos, PCR convencional e PCR em tempo real - RT-qPCR), eletroforese de proteínas e hemoglobinas, gasometria arterial, citometria de fluxo e automação integrada.',
    competencies: [
      'Compreender o fluxo unidirecional e controle de contaminação em laboratórios de biologia molecular',
      'Interpretar princípios operacionais de PCR em tempo real, eletroforese e gasometria clínica',
      'Integrar sistemas laboratoriais informatizados (LIS) e interfaceamento de equipamentos',
    ],
    localMaterialPath: '/cursos/analises-clinicas/modulo-3-especifico/19-tecnicas-especiais',
    totalLessons: 1,
  },

  // =====================================================================
  // ETAPA ÚNICA (1 componente x 10h = 10 horas)
  // =====================================================================
  {
    id: 'ac-disc-20',
    courseId: CLINICAL_COURSE_ID,
    order: 20,
    code: 'AC-401',
    moduleId: 5,
    moduleTitle: 'Etapa Única',
    title: 'Estágio Supervisionado',
    hours: CLINICAL_DISCIPLINE_HOURS,
    summary:
      'Componente preparatório da Etapa Única (10h no pré-curso): simulação integrada de rotina laboratorial nas bancadas de coleta, hematologia, bioquímica, urinálise, parasitologia, imunologia e microbiologia, mantendo distinção documental frente ao estágio supervisionado oficial da matriz CETAM.',
    competencies: [
      'Integrar protocolos pré-analíticos, analíticos e pós-analíticos em cenários simulados de rotina clínica',
      'Elaborar relatórios consolidados de estágio, registros de biossegurança e rastreabilidade de amostras',
      'Compreender os requisitos regulamentares que distinguem o pré-curso preparatório (10h) do estágio curricular supervisionado oficial',
    ],
    localMaterialPath: '/cursos/analises-clinicas/etapa-unica/20-estagio-supervisionado',
    totalLessons: 1,
  },
];
