import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req) {
  try {
    const body = await req.json();
    const installationId = Number(body.installationId);
    const notes = String(body.notes || '').trim();
    const dayLabel = String(body.dayLabel || 'Seguimiento').trim();
    const stage = body.stage ? String(body.stage).trim() : null;
    const messagingVerified = Boolean(body.messagingVerified);

    if (!installationId || !notes) {
      return NextResponse.json({ error: 'La nota de seguimiento es obligatoria' }, { status: 400 });
    }

    const log = await prisma.followUpLog.create({
      data: {
        installationId,
        dayLabel,
        stage,
        messagingVerified,
        notes,
      },
    });

    const updateData = {};
    if (body.nextFollowUpDays !== undefined && body.nextFollowUpDays !== null) {
      const days = Number(body.nextFollowUpDays);
      if (days > 0) {
        updateData.nextFollowUpDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
      } else if (days === 0) {
        updateData.nextFollowUpDate = null;
      }
    }
    if (body.nextStage) {
      updateData.followUpStage = String(body.nextStage);
    }
    if (body.newStatus) {
      updateData.status = String(body.newStatus);
    }

    if (Object.keys(updateData).length > 0) {
      await prisma.clientInstallation.update({
        where: { id: installationId },
        data: updateData,
      });
    }

    return NextResponse.json(log, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/followups:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
