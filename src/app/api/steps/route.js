import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(req) {
  try {
    const body = await req.json();
    const installationId = Number(body.installationId);
    const title = String(body.title || '').trim();
    if (!installationId || !title) {
      return NextResponse.json({ error: 'Datos incompletos' }, { status: 400 });
    }

    const count = await prisma.clientStep.count({ where: { installationId } });
    const step = await prisma.clientStep.create({
      data: {
        installationId,
        title,
        description: body.description ? String(body.description).trim() : null,
        completed: false,
        sortOrder: count + 1,
      },
    });
    return NextResponse.json(step, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/steps:', error);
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

    if (body.move === 'up' || body.move === 'down') {
      const current = await prisma.clientStep.findUnique({ where: { id } });
      if (!current) {
        return NextResponse.json({ error: 'Paso no encontrado' }, { status: 404 });
      }
      const siblings = await prisma.clientStep.findMany({
        where: { installationId: current.installationId },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      });
      const idx = siblings.findIndex((s) => s.id === id);
      const swapIdx = body.move === 'up' ? idx - 1 : idx + 1;
      if (idx >= 0 && swapIdx >= 0 && swapIdx < siblings.length) {
        const reordered = [...siblings];
        const [moved] = reordered.splice(idx, 1);
        reordered.splice(swapIdx, 0, moved);
        await Promise.all(
          reordered.map((item, position) =>
            prisma.clientStep.update({
              where: { id: item.id },
              data: { sortOrder: position + 1 },
            })
          )
        );
      }
      return NextResponse.json({ reordered: true });
    }

    const data = {};
    if (body.completed !== undefined) {
      const done = Boolean(body.completed);
      data.completed = done;
      data.completedAt = done ? new Date() : null;
    }
    if (body.title !== undefined && String(body.title).trim()) {
      data.title = String(body.title).trim();
    }
    if (body.description !== undefined) {
      data.description = body.description ? String(body.description).trim() : null;
    }

    const step = await prisma.clientStep.update({
      where: { id },
      data,
    });
    return NextResponse.json(step);
  } catch (error) {
    console.error('Error PATCH /api/steps:', error);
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
    await prisma.clientStep.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('Error DELETE /api/steps:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
