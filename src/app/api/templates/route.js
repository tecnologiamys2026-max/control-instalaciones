import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { DEFAULT_STEP_TEMPLATES, ensureTemplatesSeeded } from '@/lib/seed';

export async function GET() {
  try {
    await ensureTemplatesSeeded();
    const templates = await prisma.stepTemplate.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return NextResponse.json(templates);
  } catch (error) {
    console.error('Error GET /api/templates:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();

    if (body.action === 'reset_defaults') {
      await prisma.stepTemplate.deleteMany();
      await prisma.stepTemplate.createMany({ data: DEFAULT_STEP_TEMPLATES });
      const templates = await prisma.stepTemplate.findMany({
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      });
      return NextResponse.json(templates, { status: 201 });
    }

    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ error: 'El título del paso es obligatorio' }, { status: 400 });
    }
    const count = await prisma.stepTemplate.count();
    const created = await prisma.stepTemplate.create({
      data: {
        title,
        description: body.description ? String(body.description).trim() : null,
        platformScope: body.platformScope ? String(body.platformScope).trim() : null,
        requiresSmartOlt: Boolean(body.requiresSmartOlt),
        requiresRegistroMercantil: Boolean(body.requiresRegistroMercantil),
        sortOrder: count + 1,
        active: true,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/templates:', error);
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
      const all = await prisma.stepTemplate.findMany({
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      });
      const idx = all.findIndex((t) => t.id === id);
      const swapIdx = body.move === 'up' ? idx - 1 : idx + 1;
      if (idx >= 0 && swapIdx >= 0 && swapIdx < all.length) {
        const reordered = [...all];
        const [moved] = reordered.splice(idx, 1);
        reordered.splice(swapIdx, 0, moved);
        await Promise.all(
          reordered.map((item, position) =>
            prisma.stepTemplate.update({
              where: { id: item.id },
              data: { sortOrder: position + 1 },
            })
          )
        );
      }
      return NextResponse.json({ reordered: true });
    }

    const data = {};
    if (body.title !== undefined && String(body.title).trim()) {
      data.title = String(body.title).trim();
    }
    if (body.description !== undefined) {
      data.description = body.description ? String(body.description).trim() : null;
    }
    if (body.platformScope !== undefined) {
      data.platformScope = body.platformScope ? String(body.platformScope).trim() : null;
    }
    if (body.requiresSmartOlt !== undefined) {
      data.requiresSmartOlt = Boolean(body.requiresSmartOlt);
    }
    if (body.requiresRegistroMercantil !== undefined) {
      data.requiresRegistroMercantil = Boolean(body.requiresRegistroMercantil);
    }
    if (body.active !== undefined) data.active = Boolean(body.active);
    if (body.sortOrder !== undefined) data.sortOrder = Number(body.sortOrder);

    const updated = await prisma.stepTemplate.update({ where: { id }, data });
    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error PATCH /api/templates:', error);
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
    await prisma.stepTemplate.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('Error DELETE /api/templates:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
