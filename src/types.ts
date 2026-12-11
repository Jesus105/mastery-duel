export type Mode = 'exam' | 'career' | 'hobby';

export interface Pillar {
  id: string;
  name: string;
  priority: 'Alta' | 'Media' | string;
  why: string;
  topics: string[];
  starter_topic: string;
}

export interface ResearchedSource {
  title: string;
  url: string;
}

export interface Course {
  id: string;
  title: string;
  goal: string;
  mode: Mode;
  profile_context: string | null;
  summary: string | null;
  weeks: number;
  pillars: Pillar[];
  researched_sources: ResearchedSource[];
  created_at: string;
}

export interface OnboardingPreset {
  id: string;
  mode: Mode;
  badge: string;
  icon: string;
  title: string;
  goal: string;
  profileContext: string;
  previewPillars: string[];
  hook: string;
}

export const ONBOARDING_PRESETS: OnboardingPreset[] = [
  {
    id: 'medicina-facmed',
    mode: 'exam',
    badge: 'Universidad · Examen',
    icon: '🩺',
    title: 'Medicina · FacMed 1er Semestre',
    goal: 'Estudio Medicina en la FacMed UNAM, 1er semestre — quiero aprobar todos mis parciales',
    profileContext: 'Voy entrando a primer semestre; necesito dominar el plan de estudios oficial y entrenar con el estilo de examen de mis profesores.',
    previewPillars: ['Anatomía Humana', 'Bioquímica y Biología Molecular', 'Embriología Humana', 'Biología Celular e Histología'],
    hook: 'Investiga tu plan de estudios y entrena con los exámenes muestra de tus profes.',
  },
  {
    id: 'da-to-ai',
    mode: 'career',
    badge: 'Salto de Carrera',
    icon: '💼',
    title: 'Data Analyst → AI Engineer',
    goal: 'Soy Data Analyst y quiero convertirme en AI Engineer',
    profileContext: 'Ya domino SQL, dashboards y análisis exploratorio. Quiero cerrar mis brechas reales en Python, LLMs, agentes, dbt, Airflow y producción.',
    previewPillars: ['Python & APIs de LLMs', 'Sistemas de Conocimiento & Evals', 'Orquestación: dbt & Airflow', 'Agentes y Automatizaciones'],
    hook: 'Analiza roadmap.sh y vacantes reales para atacar solo tus brechas críticas.',
  },
  {
    id: 'italiano-viaje',
    mode: 'hobby',
    badge: 'Idioma · Meta Personal',
    icon: '🇮🇹',
    title: 'Italiano Práctico para Viajar',
    goal: 'Quiero aprender italiano desde cero para desenvolverme en un viaje a Italia en 5 semanas',
    profileContext: 'Hablo español nativo, tengo 25 min al día y quiero evitar los típicos falsos amigos.',
    previewPillars: ['Supervivencia y Trato Diario', 'Passato Prossimo vs Imperfetto', 'Falsos Amigos Español–Italiano', 'Restaurantes, Trenes y Cultura'],
    hook: 'Ejes prácticos y situaciones reales con corrección inmediata sin relleno.',
  },
];
