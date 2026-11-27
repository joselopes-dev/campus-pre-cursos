import type { FixationQuizData } from './fixation-quizzes.ts';

export const CLINICAL_FIXATION_QUIZZES: Record<string, FixationQuizData> = {
  'ac-disc-01': {
    disciplineId: 'ac-disc-01',
    disciplineCode: 'AC-101',
    lessonId: 'ac-disc-01-aula-1',
    lessonTitle: 'Aula 01: Leitura Técnica, POPs e Terminologia em Análises Clínicas',
    questions: [
      {
        question: '1. Em Português Instrumental aplicado a Análises Clínicas, qual é a principal característica de um Procedimento Operacional Padrão (POP)?',
        options: [
          'Linguagem subjetiva e poética para livre interpretação do analista.',
          'Redação objetiva, impessoal, sequencial e padronizada que assegura reprodutibilidade técnica.',
          'Uso exclusivo de gírias regionais sem definição de materiais ou etapas.',
        ],
      },
      {
        question: '2. Por que o domínio da terminologia científica correta é essencial na comunicação entre setores do laboratório?',
        options: [
          'Para evitar ambiguidades no registro de amostras, não conformidades e laudos técnicos.',
          'Apenas para tornar os documentos mais longos.',
          'Para dispensar o uso de identificação do paciente nos tubos.',
        ],
      },
      {
        question: '3. Ao elaborar uma nota técnica sobre rejeição de amostra hemolisada, qual postura redacional é adequada?',
        options: [
          'Descrever o fato objetivamente, informar o critério técnico de rejeição e orientar nova coleta.',
          'Atribuir culpa pessoal sem indicar solução ou critério normativo.',
          'Omitir o motivo técnico no sistema laboratorial.',
        ],
      },
    ],
    correctAnswers: [1, 0, 0],
    explanation: 'A redação técnica laboratorial exige objetividade, impessoalidade, precisão terminológica e rastreabilidade documental.',
  },
  'ac-disc-02': {
    disciplineId: 'ac-disc-02',
    disciplineCode: 'AC-102',
    lessonId: 'ac-disc-02-aula-1',
    lessonTitle: 'Aula 01: Ética Profissional, Sigilo e Humanização no Atendimento',
    questions: [
      {
        question: '1. Sobre o sigilo profissional e dados sensíveis de saúde no laboratório clínico, é correto afirmar que:',
        options: [
          'Resultados de exames podem ser comentados livremente em áreas comuns do laboratório.',
          'Dados clínicos e diagnósticos são sigilosos e protegidos ética e legalmente (incluindo a LGPD).',
          'Apenas exames de imagem exigem confidencialidade.',
        ],
      },
      {
        question: '2. O que caracteriza o atendimento humanizado na sala de coleta?',
        options: [
          'Escuta respeitosa, explicação clara do procedimento, privacidade e redução da ansiedade do paciente.',
          'Apressar o paciente sem confirmar nome completo e preparo pré-analítico.',
          'Realizar a punção sem informar o paciente antes da coleta.',
        ],
      },
      {
        question: '3. Diante de um erro pré-analítico identificado após a coleta, qual é a conduta ética correta?',
        options: [
          'Liberar um resultado estimado sem comunicar o ocorrido.',
          'Registrar a não conformidade com transparência e providenciar coleta adequada para segurança do paciente.',
          'Alterar manualmente os dados sem registro no sistema.',
        ],
      },
    ],
    correctAnswers: [1, 0, 1],
    explanation: 'A ética e a humanização unem confidencialidade rigorosa, respeito ao paciente e transparência na segurança diagnóstica.',
  },
  'ac-disc-03': {
    disciplineId: 'ac-disc-03',
    disciplineCode: 'AC-103',
    lessonId: 'ac-disc-03-aula-1',
    lessonTitle: 'Aula 01: Estruturação de Relatórios Técnicos Laboratoriais (ABNT)',
    questions: [
      {
        question: '1. Qual elemento é indispensável em um relatório técnico de validação ou ensaio laboratorial?',
        options: [
          'Rastreabilidade de metodologia, equipamentos, lotes de reagentes e critérios de aceitação.',
          'Opiniões pessoais sem respaldo em medições ou referências.',
          'Exclusão da seção de resultados numéricos e unidades de medida.',
        ],
      },
      {
        question: '2. Na apresentação de dados laboratoriais segundo normas técnicas, tabelas e gráficos devem:',
        options: [
          'Conter título informativo, numeração sequencial, unidades corretas e fonte dos dados.',
          'Ser inseridos sem legenda nem indicação das unidades utilizadas.',
          'Substituir integralmente a conclusão técnica.',
        ],
      },
      {
        question: '3. Para que serve a padronização bibliográfica conforme as normas da ABNT?',
        options: [
          'Garantir credibilidade científica, verificabilidade das fontes e prevenção ao plágio.',
          'Impedir a leitura de artigos internacionais.',
          'Remover a necessidade de metodologia descrita.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'Relatórios técnicos confiáveis dependem de rastreabilidade experimental, padronização ABNT e clareza na apresentação de dados.',
  },
  'ac-disc-04': {
    disciplineId: 'ac-disc-04',
    disciplineCode: 'AC-104',
    lessonId: 'ac-disc-04-aula-1',
    lessonTitle: 'Aula 01: Soluções, pH, Tampões e Espectrofotometria Clínica',
    questions: [
      {
        question: '1. Qual é a função principal de uma solução-tampão em reações bioquímicas e enzimáticas?',
        options: [
          'Alterar bruscamente a temperatura da amostra.',
          'Resistir a variações significativas de pH quando pequenas quantidades de ácido ou base são adicionadas.',
          'Aumentar a turbidez óptica da cubeta.',
        ],
      },
      {
        question: '2. De acordo com a Lei de Beer-Lambert aplicada à espectrofotometria clínica, a absorbância é:',
        options: [
          'Diretamente proporcional à concentração do analito e ao caminho óptico dentro da faixa linear.',
          'Inversamente proporcional ao caminho óptico da cubeta.',
          'Independente do comprimento de onda selecionado.',
        ],
      },
      {
        question: '3. Ao realizar uma diluição 1:10 de soro em solução salina (volume final 1,0 mL), utiliza-se:',
        options: [
          '100 µL de soro + 900 µL de diluente.',
          '500 µL de soro + 500 µL de diluente.',
          '10 µL de soro + 990 µL de diluente.',
        ],
      },
    ],
    correctAnswers: [1, 0, 0],
    explanation: 'Soluções-tampão mantêm o pH ótimo de reação, a Lei de Beer-Lambert relaciona absorbância à concentração, e diluição 1:10 equivale a 1 parte de amostra para 9 de diluente.',
  },
  'ac-disc-05': {
    disciplineId: 'ac-disc-05',
    disciplineCode: 'AC-105',
    lessonId: 'ac-disc-05-aula-1',
    lessonTitle: 'Aula 01: Anatomia Vascular, Homeostase e Sistemas Orgânicos',
    questions: [
      {
        question: '1. Qual região anatômica reúne as veias de primeira escolha (mediana cubital, cefálica e basílica) para punção venosa?',
        options: [
          'Fossa antecubital.',
          'Região dorsal do pé como primeira opção rotineira.',
          'Região cervical lateral.',
        ],
      },
      {
        question: '2. Qual órgão é o principal responsável pela filtração glomerular e manutenção do equilíbrio hidroeletrolítico avaliado na urinálise?',
        options: [
          'Pâncreas.',
          'Rins (néfrons).',
          'Baço.',
        ],
      },
      {
        question: '3. O termo "homeostase" na fisiologia humana refere-se à:',
        options: [
          'Capacidade do organismo de manter o equilíbrio dinâmico do meio interno.',
          'Paralisação completa das reações metabólicas celulares.',
          'Coagulação espontânea no interior dos vasos sadios.',
        ],
      },
    ],
    correctAnswers: [0, 1, 0],
    explanation: 'A fossa antecubital abriga as veias preferenciais para coleta, os néfrons renais realizam filtração urinária e a homeostase mantém o equilíbrio fisiológico.',
  },
  'ac-disc-06': {
    disciplineId: 'ac-disc-06',
    disciplineCode: 'AC-106',
    lessonId: 'ac-disc-06-aula-1',
    lessonTitle: 'Aula 01: Intercorrências em Sala de Coleta e Suporte Básico',
    questions: [
      {
        question: '1. Caso um paciente apresente palidez, sudorese fria e tontura (síncope vasovagal) durante a coleta, qual é a primeira conduta segura?',
        options: [
          'Continuar a punção mantendo o paciente em pé.',
          'Interromper a coleta imediatamente, retirar a agulha com segurança, deitar o paciente e elevar membros inferiores se seguro.',
          'Oferecer café quente imediatamente enquanto o paciente caminha.',
        ],
      },
      {
        question: '2. Em caso de acidente com material perfurocortante potencialmente contaminado, o profissional deve:',
        options: [
          'Espremer intensamente a lesão e aplicar álcool puro sem notificar ninguém.',
          'Lavar com água e sabão (ou soro fisiológico em mucosas), comunicar imediatamente a chefia/CCIH e iniciar protocolo de atendimento ocupacional.',
          'Aguardar o fim do expediente para lavar a região.',
        ],
      },
      {
        question: '3. Qual é o foco da Educação em Saúde no contexto laboratorial?',
        options: [
          'Orientar corretamente sobre preparo para exames, prevenção de doenças transmissíveis e adesão ao cuidado.',
          'Substituir a prescrição médica de medicamentos.',
          'Restringir informações sobre prevenção ao paciente.',
        ],
      },
    ],
    correctAnswers: [1, 1, 0],
    explanation: 'Na síncope interrompe-se o procedimento protegendo o paciente; acidentes biológicos exigem lavagem imediata e notificação protocolar.',
  },
  'ac-disc-07': {
    disciplineId: 'ac-disc-07',
    disciplineCode: 'AC-107',
    lessonId: 'ac-disc-07-aula-1',
    lessonTitle: 'Aula 01: Gestão Laboratorial, Insumos e Legislação Sanitária',
    questions: [
      {
        question: '1. O indicador conhecido como TAT (Turnaround Time) no laboratório clínico mede:',
        options: [
          'O tempo decorrido entre o recebimento/coleta da amostra e a liberação do laudo.',
          'A temperatura média da geladeira de reagentes.',
          'O custo unitário das ponteiras descartáveis.',
        ],
      },
      {
        question: '2. No controle de estoque de reagentes diagnósticos, o princípio FEFO (First Expired, First Out) significa:',
        options: [
          'Utilizar primeiro os lotes com data de validade mais próxima do vencimento, desde que íntegros.',
          'Descartar sempre os reagentes mais novos.',
          'Misturar lotes diferentes no mesmo frasco.',
        ],
      },
      {
        question: '3. A rastreabilidade de lotes de kits diagnósticos e calibradores permite:',
        options: [
          'Investigar rapidamente desvios analíticos e garantir confiabilidade regulatória conforme normas da ANVISA.',
          'Eliminar a necessidade de controle de qualidade interno.',
          'Reduzir o uso de identificação por código de barras.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'TAT monitora agilidade diagnóstica, FEFO previne perdas de insumos e rastreabilidade sustenta auditorias sanitárias.',
  },
  'ac-disc-08': {
    disciplineId: 'ac-disc-08',
    disciplineCode: 'AC-108',
    lessonId: 'ac-disc-08-aula-1',
    lessonTitle: 'Aula 01: Biossegurança, NR-32, PGRSS e Controle de Qualidade',
    questions: [
      {
        question: '1. Segundo a NR-32 e boas práticas de biossegurança, é proibido nos postos de trabalho laboratorial:',
        options: [
          'Utilizar jaleco fechado e luvas de procedimento.',
          'Reencapar agulhas manualmente, consumir alimentos ou usar calçados abertos.',
          'Descartar perfurocortantes em coletor rígido identificado.',
        ],
      },
      {
        question: '2. Resíduos biológicos potencialmente infectantes pertencem a qual grupo segundo a classificação da ANVISA (RDC 222/2018)?',
        options: [
          'Grupo A (resíduos com possível presença de agentes biológicos).',
          'Grupo D (resíduos comuns recicláveis).',
          'Grupo C (rejeitos radioativos exclusivamente).',
        ],
      },
      {
        question: '3. Para que serve o gráfico de Levey-Jennings no Controle Interno da Qualidade (CIQ)?',
        options: [
          'Monitorar diariamente a precisão e exatidão dos ensaios por meio de desvios-padrão em torno da média do controle.',
          'Registrar a escala de férias da equipe técnica.',
          'Substituir a calibração dos equipamentos.',
        ],
      },
    ],
    correctAnswers: [1, 0, 0],
    explanation: 'A NR-32 proíbe reencape de agulhas e alimentos na bancada; resíduos biológicos são Grupo A; Levey-Jennings acompanha a estabilidade analítica.',
  },
  'ac-disc-09': {
    disciplineId: 'ac-disc-09',
    disciplineCode: 'AC-109',
    lessonId: 'ac-disc-09-aula-1',
    lessonTitle: 'Aula 01: Organização Celular e Microscopia Óptica',
    questions: [
      {
        question: '1. Qual organela celular eucariótica é responsável pela respiração celular e produção principal de ATP?',
        options: [
          'Mitocôndria.',
          'Complexo de Golgi apenas para secreção.',
          'Centríolo.',
        ],
      },
      {
        question: '2. Na microscopia óptica, ao utilizar a objetiva de 100x, por que se aplica óleo de imersão?',
        options: [
          'Para igualar o índice de refração entre a lâmina e a lente frontal, reduzindo perda de luz e aumentando a resolução.',
          'Para corar imediatamente bactérias vivas.',
          'Para colar permanentemente a lâmina à platina.',
        ],
      },
      {
        question: '3. Qual característica distingue células procarióticas (como bactérias) de células eucarióticas?',
        options: [
          'Ausência de carioteca (envelope nuclear delimitando o material genético) e de organelas membranosas.',
          'Presença obrigatória de mitocôndrias múltiplas.',
          'Presença de núcleo verdadeiro envolto por dupla membrana.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'Mitocôndrias geram ATP, o óleo de imersão otimiza o índice de refração em 100x e procariontes não possuem carioteca.',
  },
  'ac-disc-10': {
    disciplineId: 'ac-disc-10',
    disciplineCode: 'AC-110',
    lessonId: 'ac-disc-10-aula-1',
    lessonTitle: 'Aula 01: Fases do Exame Laboratorial e Fisiopatologia Diagnóstica',
    questions: [
      {
        question: '1. Em qual fase do processo laboratorial concentra-se a maior porcentagem de erros em análises clínicas?',
        options: [
          'Fase pré-analítica (preparo, identificação, coleta, transporte e armazenamento).',
          'Impressão gráfica do cabeçalho do laudo.',
          'Somente na leitura automática de código de barras final.',
        ],
      },
      {
        question: '2. O que significa "valor crítico" em Patologia Clínica?',
        options: [
          'Resultado que indica risco iminente à vida do paciente, exigindo comunicação imediata e documentada à equipe assistencial.',
          'Qualquer resultado dentro da faixa de referência normal.',
          'Valor correspondente ao preço de custo do exame.',
        ],
      },
      {
        question: '3. A hemólise intensa em uma amostra de soro interfere fortemente em qual dosagem, elevando falsamente seu valor?',
        options: [
          'Potássio (K+) e LDH, liberados do interior das hemácias rompidas.',
          'Apenas tipagem sanguínea reversa sem impacto iônico.',
          'Nenhuma dosagem sofre interferência por hemólise.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'A fase pré-analítica concentra a maioria dos erros, valores críticos exigem comunicação imediata e hemólise libera potássio e LDH intracelulares.',
  },
  'ac-disc-11': {
    disciplineId: 'ac-disc-11',
    disciplineCode: 'AC-111',
    lessonId: 'ac-disc-11-aula-1',
    lessonTitle: 'Aula 01: Flebotomia, Ordem dos Tubos e Critérios Pré-Analíticos',
    questions: [
      {
        question: '1. Na coleta de sangue venoso com múltiplos tubos (sistema a vácuo CLSI), qual deve ser respeitado quanto ao tubo de tampa azul (citrato)?',
        options: [
          'Deve ser coletado antes dos tubos com EDTA/heparina (após frascos de hemocultura e, quando indicado, tubo seco/descarte) e respeitar a proporção exata sangue/anticoagulante.',
          'Deve ser sempre o último tubo, após o tubo de fluoreto.',
          'Pode ser preenchido apenas até 20% do volume marcado sem problema.',
        ],
      },
      {
        question: '2. Qual anticoagulante é o padrão ouro para realização do hemograma completo por preservar a morfologia celular?',
        options: [
          'EDTA (ácido etilenodiaminotetracético — tampa roxa).',
          'Fluoreto de sódio (tampa cinza).',
          'Tubo com gel separador sem anticoagulante (tampa amarela).',
        ],
      },
      {
        question: '3. Quanto tempo máximo o garrote (torniquete) deve permanecer aplicado antes da punção venosa para evitar hemoconcentração?',
        options: [
          'Até 1 minuto.',
          'Entre 5 e 10 minutos.',
          'O tempo que for necessário, mesmo após terminar todos os tubos.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'A ordem dos tubos evita contaminação cruzada de aditivos, o EDTA preserva a morfologia hematológica e o garroteamento não deve exceder 1 minuto.',
  },
  'ac-disc-12': {
    disciplineId: 'ac-disc-12',
    disciplineCode: 'AC-112',
    lessonId: 'ac-disc-12-aula-1',
    lessonTitle: 'Aula 01: Hemograma, Esfregaço Sanguíneo e Hemostasia',
    questions: [
      {
        question: '1. O índice hematimétrico VCM (Volume Corpuscular Médio) avalia principalmente:',
        options: [
          'O tamanho médio das hemácias (classificando em microcíticas, normocíticas ou macrocíticas).',
          'A contagem total de plaquetas circulantes.',
          'A concentração sérica de bilirrubina indireta.',
        ],
      },
      {
        question: '2. Na contagem diferencial de leucócitos em adultos saudáveis, qual célula representa normalmente a maior porcentagem circulante?',
        options: [
          'Neutrófilo segmentado.',
          'Basófilo.',
          'Eosinófilo.',
        ],
      },
      {
        question: '3. Qual tubo e fração da amostra são utilizados para os testes de coagulação TP e TTPA?',
        options: [
          'Plasma obtido de tubo com citrato de sódio 3,2% (tampa azul).',
          'Soro obtido de tubo seco sem anticoagulante.',
          'Sangue total congelado em tubo de fluoreto.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'O VCM mede o tamanho médio eritrocitário, neutrófilos são os leucócitos predominantes e testes de coagulação usam plasma citratado.',
  },
  'ac-disc-13': {
    disciplineId: 'ac-disc-13',
    disciplineCode: 'AC-201',
    lessonId: 'ac-disc-13-aula-1',
    lessonTitle: 'Aula 01: Reações Antígeno-Anticorpo, ELISA e Testes Rápidos',
    questions: [
      {
        question: '1. O que é o "efeito pró-zona" em testes sorológicos de aglutinação ou precipitação?',
        options: [
          'Resultado falso-negativo causado por excesso extremo de anticorpos impedindo a formação da rede de aglutinação, corrigido por diluição da amostra.',
          'Aumento da sensibilidade pela ausência total de anticorpos.',
          'Contaminação bacteriana exclusiva de placas de Petri.',
        ],
      },
      {
        question: '2. No contexto do imunodiagnóstico, "janela imunológica" corresponde ao período entre:',
        options: [
          'A infecção inicial pelo agente e o momento em que o organismo produz anticorpos (ou marcadores) detectáveis pelo teste.',
          'A coleta do sangue e a centrifugação do tubo.',
          'A validade de dois kits comerciais distintos.',
        ],
      },
      {
        question: '3. Em um teste rápido imunocromatográfico válido, qual linha deve obrigatoriamente aparecer para validar o ensaio?',
        options: [
          'A linha Controle (C).',
          'Somente a linha Teste (T), dispensando o controle.',
          'Nenhuma linha visível.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'O efeito pró-zona gera falso-negativo por excesso de anticorpo; janela imunológica precede a soroconversão; a linha Controle (C) valida o teste rápido.',
  },
  'ac-disc-14': {
    disciplineId: 'ac-disc-14',
    disciplineCode: 'AC-202',
    lessonId: 'ac-disc-14-aula-1',
    lessonTitle: 'Aula 01: Exame Físico, Químico e Sedimentoscopia Urinária',
    questions: [
      {
        question: '1. Na sedimentoscopia urinária, a presença de cilindros leucocitários sugere fortemente:',
        options: [
          'Processo inflamatório ou infeccioso no parênquima renal (como pielonefrite).',
          'Contaminação exclusiva por talco da luva.',
          'Apenas consumo elevado de água antes do exame.',
        ],
      },
      {
        question: '2. Por que a amostra de urina para EAS (Tipo I) deve ser processada idealmente em até 2 horas após a coleta (ou refrigerada)?',
        options: [
          'Para evitar proliferação bacteriana, alcalinização do pH, lise celular e degradação de cilindros.',
          'Para que a glicose aumente espontaneamente na urina.',
          'Para transformar cristais em hemácias.',
        ],
      },
      {
        question: '3. A positividade para nitrito na tira reagente urinária indica frequentemente:',
        options: [
          'Presença de bactérias redutoras de nitrato em nitrito (comuns em infecções urinárias por enterobactérias).',
          'Hemorragia muscular aguda.',
          'Excesso de vitamina C ingerida.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'Cilindros se formam nos túbulos renais; demora no processamento degrada elementos do sedimento; nitrito positivo sinaliza bacteriúria redutora.',
  },
  'ac-disc-15': {
    disciplineId: 'ac-disc-15',
    disciplineCode: 'AC-203',
    lessonId: 'ac-disc-15-aula-1',
    lessonTitle: 'Aula 01: Metabolismo Glicídico, Lipídico, Renal e Hepático',
    questions: [
      {
        question: '1. Para dosagem de glicose plasmática quando não há centrifugação imediata, qual tubo evita a glicólise pelas células sanguíneas?',
        options: [
          'Tubo com fluoreto de sódio / EDTA (tampa cinza).',
          'Tubo com citrato de sódio sem conservante.',
          'Tubo com heparina mantido em estufa a 37 °C por 6 horas.',
        ],
      },
      {
        question: '2. Quais dosagens são clássicas para avaliação da função glomerular renal?',
        options: [
          'Creatinina sérica e ureia (associadas à taxa de filtração glomerular estimada).',
          'Amilase e lipase exclusivamente.',
          'TSH e T4 livre.',
        ],
      },
      {
        question: '3. As enzimas AST (TGO) e ALT (TGP) são principalmente marcadores bioquímicos de:',
        options: [
          'Lesão hepatocelular (função/integridade hepática).',
          'Coagulação extrínseca exclusivamente.',
          'Absorção intestinal de parasitos.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'O fluoreto inibe a enolase evitando consumo de glicose; creatinina e ureia avaliam função renal; AST/ALT sinalizam lesão hepática.',
  },
  'ac-disc-16': {
    disciplineId: 'ac-disc-16',
    disciplineCode: 'AC-204',
    lessonId: 'ac-disc-16-aula-1',
    lessonTitle: 'Aula 01: Métodos Parasitológicos e Morfologia Diagnóstica',
    questions: [
      {
        question: '1. O método de Hoffman, Pons e Janer (Lutz) baseia-se em qual princípio físico para pesquisa de ovos e cistos nas fezes?',
        options: [
          'Sedimentação espontânea em água.',
          'Centrífugo-flutuação em sulfato de zinco.',
          'Termohidrotropismo positivo para larvas.',
        ],
      },
      {
        question: '2. Qual método parasitológico é especificamente indicado para pesquisa de larvas de Strongyloides stercoralis?',
        options: [
          'Método de Baermann-Moraes (ou Rugai).',
          'Coloração de Gram direta.',
          'Espectrofotometria UV.',
        ],
      },
      {
        question: '3. Na técnica de Faust, utiliza-se sulfato de zinco (densidade 1,180 g/mL) principalmente para:',
        options: [
          'Flutuação de cistos de protozoários (como Giardia lamblia) e ovos leves.',
          'Sedimentação exclusiva de ovos pesados de Schistosoma mansoni.',
          'Cultura de bactérias anaeróbias.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'Hoffman usa sedimentação espontânea, Baermann-Moraes concentra larvas por termohidrotropismo e Faust usa flutuação em sulfato de zinco.',
  },
  'ac-disc-17': {
    disciplineId: 'ac-disc-17',
    disciplineCode: 'AC-301',
    lessonId: 'ac-disc-17-aula-1',
    lessonTitle: 'Aula 01: Meios de Cultura, Semeadura e Coloração de Gram',
    questions: [
      {
        question: '1. Na coloração diferencial de Gram, qual é a cor final apresentada pelas bactérias Gram-positivas e Gram-negativas, respectivamente?',
        options: [
          'Roxo/violeta (retêm cristal violeta) e vermelho/rosa (coradas pela safranina/fucsina).',
          'Amarelo e verde fluorescente.',
          'Ambas ficam sempre incolores.',
        ],
      },
      {
        question: '2. Qual é o objetivo da técnica de semeadura por esgotamento em estrias em placa de Petri?',
        options: [
          'Diluir progressivamente o inóculo na superfície do ágar para obter colônias isoladas e puras.',
          'Misturar diferentes espécies intencionalmente no mesmo ponto.',
          'Solidificar o caldo nutritivo em temperatura ambiente.',
        ],
      },
      {
        question: '3. Qual método padrão é utilizado para esterilização de meios de cultura resistentes ao calor úmido?',
        options: [
          'Autoclavagem (vapor saturado sob pressão, tipicamente 121 °C por 15 a 20 minutos).',
          'Lavagem simples com água corrente fria.',
          'Exposição rápida à luz fluorescente comum.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'Gram-positivas retêm o complexo cristal violeta-iodo (roxo) e Gram-negativas coram-se pelo contracorante (rosa/vermelho); esgotamento isola colônias.',
  },
  'ac-disc-18': {
    disciplineId: 'ac-disc-18',
    disciplineCode: 'AC-302',
    lessonId: 'ac-disc-18-aula-1',
    lessonTitle: 'Aula 01: Identificação Bioquímica, Antibiograma e Micologia',
    questions: [
      {
        question: '1. A prova da catalase positiva diferencia principalmente:',
        options: [
          'Staphylococcus spp. (catalase positivos) de Streptococcus spp. (catalase negativos).',
          'Vírus de protozoários intestinais.',
          'Fungos dimórficos de helmintos.',
        ],
      },
      {
        question: '2. No antibiograma por disco-difusão (Kirby-Bauer), qual meio de cultura padrão é preconizado pelos comitês (BrCAST/CLSI)?',
        options: [
          'Ágar Mueller-Hinton.',
          'Ágar Sabouraud com cloranfenicol.',
          'Ágar CLED exclusivamente.',
        ],
      },
      {
        question: '3. Para pesquisa direta de fungos em raspados de pele, unhas ou pelos, qual clarificante é rotineiramente utilizado?',
        options: [
          'Hidróxido de potássio (KOH 10% a 20%).',
          'Ácido clorídrico concentrado.',
          'EDTA sólido puro.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'Catalase distingue Staphylococcus de Streptococcus; Mueller-Hinton é padrão no antibiograma; KOH clarifica queratina para visualização fúngica.',
  },
  'ac-disc-19': {
    disciplineId: 'ac-disc-19',
    disciplineCode: 'AC-303',
    lessonId: 'ac-disc-19-aula-1',
    lessonTitle: 'Aula 01: Biologia Molecular (PCR), Eletroforese e Automação LIS',
    questions: [
      {
        question: '1. Em um laboratório de biologia molecular (PCR/RT-qPCR), por que o fluxo físico deve ser unidirecional?',
        options: [
          'Para evitar contaminação cruzada por amplicons entre áreas pré-PCR e pós-PCR, prevenindo falso-positivos.',
          'Para aumentar a temperatura dos termocicladores.',
          'Para dispensar o uso de ponteiras com filtro.',
        ],
      },
      {
        question: '2. Na técnica de PCR em tempo real (qPCR), o termo Ct (Cycle Threshold) indica:',
        options: [
          'O ciclo em que o sinal de fluorescência ultrapassa o limiar de detecção, sendo inversamente proporcional à carga alvo inicial.',
          'O tempo de centrifugação da amostra urinária.',
          'A voltagem aplicada na eletroforese em gel.',
        ],
      },
      {
        question: '3. O interfaceamento bidirecional entre analisadores laboratoriais e o sistema LIS contribui principalmente para:',
        options: [
          'Reduzir erros de transcrição manual, agilizar a liberação de laudos e manter rastreabilidade completa.',
          'Substituir a conferência crítica e validação analítica.',
          'Eliminar a necessidade de calibração dos equipamentos.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'O fluxo unidirecional previne contaminação por amplicons; menor Ct indica maior quantidade inicial de material genético alvo; LIS reduz erros de transcrição.',
  },
  'ac-disc-20': {
    disciplineId: 'ac-disc-20',
    disciplineCode: 'AC-401',
    lessonId: 'ac-disc-20-aula-1',
    lessonTitle: 'Aula 01: Integração Laboratorial Pré-Curso e Preparação para Estágio',
    questions: [
      {
        question: '1. Qual é a relação correta entre este componente de 10 horas no pré-curso CAMPUS IA e o Estágio Supervisionado oficial da matriz CETAM?',
        options: [
          'Este componente de 10h é uma etapa preparatória simulada do pré-curso, preservando a distinção formal frente à carga horária presencial do estágio supervisionado oficial.',
          'Substitui integralmente qualquer prática presencial em laboratório real sem supervisão.',
          'Dispensa as normas de biossegurança e registro ético durante o estágio.',
        ],
      },
      {
        question: '2. Na integração completa das bancadas clínicas (coleta, hematologia, bioquímica, urinálise, parasitologia, sorologia e microbiologia), a liberação segura de um laudo exige:',
        options: [
          'Coerência entre identificação do paciente, controle de qualidade aprovado, correlação clínica e validação técnica.',
          'Liberação automática mesmo com controle interno fora das regras de aceitação.',
          'Ignorar resultados críticos discordantes do histórico do paciente.',
        ],
      },
      {
        question: '3. Ao atuar em campo de estágio supervisionado em análises clínicas, qual conduta reflete postura profissional adequada?',
        options: [
          'Cumprir rigorosamente os POPs, biossegurança, sigilo ético e atuar sempre sob supervisão habilitada.',
          'Realizar procedimentos invasivos fora de sua competência sem orientação.',
          'Compartilhar fotos de amostras ou dados de pacientes em redes sociais.',
        ],
      },
    ],
    correctAnswers: [0, 0, 0],
    explanation: 'O componente de 10h prepara o estudante para integrar as bancadas laboratoriais com ética e segurança, mantendo clara distinção do estágio presencial oficial.',
  },
};
