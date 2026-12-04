import { HttpError } from '../shared/errors/http-error.js';

const worlds = [
  { title: 'Fundamentos éticos', state: 'done', status: 'Completado en el ejemplo' },
  { title: 'Responsabilidad profesional', state: 'active', status: 'En curso' },
  { title: 'Privacidad y datos', state: 'locked', status: 'Bloqueado en el ejemplo' },
  { title: 'Propiedad intelectual', state: 'locked', status: 'Bloqueado en el ejemplo' },
  { title: 'Legislación en TI', state: 'locked', status: 'Bloqueado en el ejemplo' },
  { title: 'Normativas internacionales', state: 'locked', status: 'Bloqueado en el ejemplo' },
];

const sections = [
  { title: 'Reconoce a quién afecta tu código', text: 'Cada decisión técnica puede cambiar la experiencia de alguien. Antes de publicar, identifica a las personas que usarán el sistema y a quienes podrían verse afectadas indirectamente.' },
  { title: 'Anticipa los riesgos', text: 'Un sistema de selección automatizado puede funcionar según sus especificaciones y aun así excluir a algunas personas si sus datos de entrenamiento contienen sesgos. Evalúa tanto cómo funciona el sistema como a quién perjudica.' },
  { title: 'Comunica lo que encuentres', text: 'Si detectas un problema, describe qué ocurrió, quién podría verse afectado y qué necesitan saber las personas que toman la decisión.' },
  { title: 'Compara alternativas', text: 'Antes de decidir, considera qué riesgo evita cada alternativa, qué riesgo deja pendiente y quién tendría que asumirlo. Aplica estas preguntas en el caso del lanzamiento.' },
];

const caseOptions = [
  {
    id: 'a',
    label: 'Pausar el lanzamiento, informar al equipo y corregir la exposición.',
    title: 'Decisión responsable',
    consequence: 'Pausar la entrega limita la exposición y permite preparar una comunicación clara para las personas afectadas. El equipo puede verificar la corrección antes de publicar.',
  },
  {
    id: 'b',
    label: 'Publicar ahora y corregir el problema en silencio después.',
    title: 'El riesgo sigue presente',
    consequence: 'La entrega saldría a tiempo, pero los correos seguirían expuestos hasta la corrección. El silencio también impide que las personas afectadas puedan tomar precauciones.',
  },
  {
    id: 'c',
    label: 'Lanzar para un grupo pequeño y esperar a que alguien lo reporte.',
    title: 'Reducir el grupo no resuelve la exposición',
    consequence: 'Una prueba con menos personas reduce el alcance, pero mantiene el riesgo para quienes participen. Una prueba con datos ficticios permitiría verificar la corrección sin exponer a nadie.',
  },
  {
    id: 'd',
    label: 'Pedir a otra persona que decida sin explicar el problema.',
    title: 'Delegar requiere comunicar el riesgo',
    consequence: 'La persona que decide necesita conocer la exposición, a quién afecta y qué alternativas hay. Compartir esa información permite tomar una decisión informada.',
  },
] as const;

export const learningDemoService = {
  learningPath: () => worlds,
  lesson: () => sections,
  case: () => caseOptions.map(({ id, label }) => ({ id, label })),
  evaluate(optionId: string) {
    const result = caseOptions.find(option => option.id === optionId);
    if (!result) throw new HttpError(400, 'INVALID_DECISION');
    return result;
  },
};
