import { prisma } from '@/lib/prisma';

export const DEFAULT_ISP_PLATFORMS = [
  {
    name: 'WispHub',
    description: 'Incluye configuración de Transferencias Bancarias y tag Solicitud Chatbot en Soporte Técnico.',
    sortOrder: 1,
  },
  {
    name: 'Mikrowisp',
    description: 'Integración de plantillas y mensajería saliente con Mikrowisp.',
    sortOrder: 2,
  },
  {
    name: 'Domi',
    description: 'Integración de plantillas y mensajería saliente con Domi.',
    sortOrder: 3,
  },
];

export const DEFAULT_STEP_TEMPLATES = [
  {
    title: 'Registro del cliente en la plataforma',
    description: 'Crear la cuenta del cliente en la plataforma y validar sus credenciales iniciales.',
    sortOrder: 1,
    platformScope: null,
    requiresSmartOlt: false,
    requiresRegistroMercantil: false,
  },
  {
    title: 'Ingreso del cliente y entrenamiento del bot',
    description: 'Confirmar que el cliente entre a la plataforma y entrenar el bot con la información de su ISP.',
    sortOrder: 2,
    platformScope: null,
    requiresSmartOlt: false,
    requiresRegistroMercantil: false,
  },
  {
    title: 'Configurar Pusher',
    description: 'Configurar llaves y canales de Pusher para eventos y notificaciones en tiempo real.',
    sortOrder: 3,
    platformScope: null,
    requiresSmartOlt: false,
    requiresRegistroMercantil: false,
  },
  {
    title: 'Creación de perfil en Facebook / Meta',
    description: 'Crear o vincular el perfil y portafolio comercial del cliente en Facebook / Meta.',
    sortOrder: 4,
    platformScope: null,
    requiresSmartOlt: false,
    requiresRegistroMercantil: false,
  },
  {
    title: 'Validación con Registro Mercantil en Meta',
    description: 'Cargar datos del Registro Mercantil y completar la validación comercial del negocio.',
    sortOrder: 5,
    platformScope: null,
    requiresSmartOlt: false,
    requiresRegistroMercantil: true,
  },
  {
    title: 'Agregar número telefónico en Meta',
    description: 'Registrar y verificar el número de WhatsApp del cliente dentro de Meta.',
    sortOrder: 6,
    platformScope: null,
    requiresSmartOlt: false,
    requiresRegistroMercantil: false,
  },
  {
    title: 'Conectar número en la plataforma',
    description: 'Regresar a la plataforma y realizar la conexión oficial del número de WhatsApp.',
    sortOrder: 7,
    platformScope: null,
    requiresSmartOlt: false,
    requiresRegistroMercantil: false,
  },
  {
    title: 'Actualizar plantillas con Meta',
    description: 'Sincronizar y verificar la aprobación de plantillas de mensajes con Meta.',
    sortOrder: 8,
    platformScope: null,
    requiresSmartOlt: false,
    requiresRegistroMercantil: false,
  },
  {
    title: 'Verificar que el bot esté respondiendo',
    description: 'Enviar mensajes de prueba y comprobar que el bot responde correctamente.',
    sortOrder: 9,
    platformScope: null,
    requiresSmartOlt: false,
    requiresRegistroMercantil: false,
  },
  {
    title: 'Crear plantillas y conexión de mensajería en plataforma ISP',
    description: 'Ir a la plataforma ISP (WispHub/Mikrowisp/Domi), crear plantillas y conectar la mensajería.',
    sortOrder: 10,
    platformScope: null,
    requiresSmartOlt: false,
    requiresRegistroMercantil: false,
  },
  {
    title: 'Configurar WispHub: Transferencias Bancarias y tag "Solicitud Chatbot"',
    description: 'En WispHub, activar Transferencias Bancarias y agregar en Soporte Técnico el tag "Solicitud Chatbot".',
    sortOrder: 11,
    platformScope: 'WispHub',
    requiresSmartOlt: false,
    requiresRegistroMercantil: false,
  },
  {
    title: 'Verificar SmartOLT (conexión y potencias)',
    description: 'Comprobar que SmartOLT esté conectado correctamente y se visualicen las potencias.',
    sortOrder: 12,
    platformScope: null,
    requiresSmartOlt: true,
    requiresRegistroMercantil: false,
  },
  {
    title: 'Verificación final de conexión ISP y salida de mensajes',
    description: 'Validar que la conexión general esté correcta y los mensajes salgan sin errores.',
    sortOrder: 13,
    platformScope: null,
    requiresSmartOlt: false,
    requiresRegistroMercantil: false,
  },
];

export async function ensurePlatformsSeeded() {
  const count = await prisma.ispPlatform.count();
  if (count === 0) {
    await prisma.ispPlatform.createMany({
      data: DEFAULT_ISP_PLATFORMS,
    });
  }
}

export async function ensureTemplatesSeeded() {
  await ensurePlatformsSeeded();
  const count = await prisma.stepTemplate.count();
  if (count === 0) {
    await prisma.stepTemplate.createMany({
      data: DEFAULT_STEP_TEMPLATES,
    });
    return;
  }

  // Si aún no hay clientes creados y están los 7 pasos genéricos iniciales, actualizar a los pasos ISP reales
  const clientCount = await prisma.clientInstallation.count();
  if (clientCount === 0 && count === 7) {
    const first = await prisma.stepTemplate.findFirst({ orderBy: { sortOrder: 'asc' } });
    if (first?.title === 'Recepción de datos y accesos del cliente') {
      await prisma.stepTemplate.deleteMany();
      await prisma.stepTemplate.createMany({
        data: DEFAULT_STEP_TEMPLATES,
      });
    }
  }
}
