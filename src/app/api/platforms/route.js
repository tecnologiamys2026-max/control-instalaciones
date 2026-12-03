import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ensurePlatformsSeeded } from '@/lib/seed';

export async function GET() {
  try {
    await ensurePlatformsSeeded();
    const platforms = await prisma.ispPlatform.findMany({
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return NextResponse.json(platforms);
  } catch (error) {
    console.error('Error GET /api/platforms:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ error: 'El nombre de la plataforma es obligatorio' }, { status: 400 });
    }
    const count = await prisma.ispPlatform.count();
    const created = await prisma.ispPlatform.create({
      data: {
        name,
        description: body.description ? String(body.description).trim() : null,
        active: true,
        sortOrder: count + 1,
      },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error('Error POST /api/platforms:', error);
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
    if (body.name !== undefined && String(body.name).trim()) {
      data.name = String(body.name).trim();
    }
    if (body.description !== undefined) {
      data.description = body.description ? String(body.description).trim() : null;
    }
    if (body.active !== undefined) {
      data.active = Boolean(body.active);
    }
    const updated = await prisma.ispPlatform.update({ where: { id }, data });
    return NextResponse.json(updated);
  } catch (error) {
    console.error('Error PATCH /api/platforms:', error);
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
    await prisma.ispPlatform.delete({ where: { id } });
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('Error DELETE /api/platforms:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
