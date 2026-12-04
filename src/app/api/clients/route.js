import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensureTemplatesSeeded } from '@/lib/seed';

export async function GET() {
  try {
    await ensureTemplatesSeeded();
    const clients = await prisma.clientInstallation.findMany({
      include: {
        steps: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
        followUps: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: [{ updatedAt: 'desc' }],
    });
    return NextResponse.json(clients);
  } catch (error) {
    console.error('Error GET /api/clients:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    await ensureTemplatesSeeded();
    const body = await req.json();
    const businessName = String(body.businessName || '').trim();
    const contactName = String(body.contactName || '').trim();
    const phone = String(body.phone || '').trim();

    if (!businessName || !contactName || !phone) {
      return NextResponse.json(
        { error: 'Empresa, contacto y teléfono son obligatorios' },
        { status: 400 }
      );
    }

    const ispPlatform = String(body.ispPlatform || 'WispHub').trim();
    const hasSmartOlt = Boolean(body.hasSmartOlt);
    const hasRegistroMercantil = Boolean(body.hasRegistroMercantil);
    const followUpDays = Number(body.followUpDays) || 30;
    const installDate = body.installDate ? new Date(body.installDate) : new Date();
    const nextFollowUpDate = body.nextFollowUpDate
      ? new Date(body.nextFollowUpDate)
      : new Date(installDate.getTime() + 24 * 60 * 60 * 1000); // Seguimiento al día siguiente

    const allTemplates = await prisma.stepTemplate.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });

    const applicableTemplates = allTemplates.filter((t) => {
      if (t.platformScope && t.platformScope.toLowerCase() !== ispPlatform.toLowerCase()) {
        return false;
      }
      if (t.requiresSmartOlt && !hasSmartOlt) {
        return false;
      }
      if (t.requiresRegistroMercantil && !hasRegistroMercantil) {
        return false;
      }
      return true;
    });

    const created = await prisma.clientInstallation.create({
      data: {
        businessName,
        contactName,
        phone,
        email: body.email ? String(body.email).trim() : null,
        serviceType: String(body.serviceType || 'Bot + Mensajería').trim(),
        ispPlatform,
        hasSmartOlt,
        hasRegistroMercantil,
        status: 'EN_PROCESO',
        followUpStage: 'DIA_SIGUIENTE',
        installDate,
        followUpDays,
        nextFollowUpDate,
        notes: body.notes ? String(body.notes).trim() : null,
        steps: {
          create: applicableTemplates.map((t, idx) => ({
            title: t.title,
            description: t.description || null,
            completed: false,
            sortOrder: idx + 1,
          })),
        },
      },
      include: {
        steps: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
        followUps: { orderBy: { createdAt: 'desc' } },
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/clients:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const body = await req.json();
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: 'ID inválido' }, { status: 400 });
    }

    const data = {};
    if (body.businessName !== undefined) data.businessName = String(body.businessName).trim();
    if (body.contactName !== undefined) data.contactName = String(body.contactName).trim();
    if (body.phone !== undefined) data.phone = String(body.phone).trim();
    if (body.email !== undefined) data.email = body.email ? String(body.email).trim() : null;
    if (body.serviceType !== undefined) data.serviceType = String(body.serviceType).trim();
    if (body.ispPlatform !== undefined) data.ispPlatform = String(body.ispPlatform).trim();
    if (body.hasSmartOlt !== undefined) data.hasSmartOlt = Boolean(body.hasSmartOlt);
    if (body.hasRegistroMercantil !== undefined) data.hasRegistroMercantil = Boolean(body.hasRegistroMercantil);
    if (body.status !== undefined) data.status = String(body.status).trim();
    if (body.followUpStage !== undefined) data.followUpStage = String(body.followUpStage).trim();
    if (body.followUpDays !== undefined) data.followUpDays = Number(body.followUpDays) || 30;
    if (body.installDate !== undefined && body.installDate) {
      data.installDate = new Date(body.installDate);
    }
    if (body.notes !== undefined) data.notes = body.notes ? String(body.notes).trim() : null;
    if (body.nextFollowUpDate !== undefined) {
      data.nextFollowUpDate = body.nextFollowUpDate ? new Date(body.nextFollowUpDate) : null;
    }

    const updated = await prisma.clientInstallation.update({
      where: { id },
      data,
      include: {
        steps: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] },
        followUps: { orderBy: { createdAt: 'desc' } },
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error PATCH /api/clients:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ error: 'ID requerido' }, { status: 400 });
    }
    await prisma.clientInstallation.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('Error DELETE /api/clients:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
