// ─────────────────────────────────────────────────────────────────────────
// Generado por un asistente de IA · Sesión 3
// Prompt: "Genera el repositorio y el servicio de courses para mi API Express
//          con Prisma: listar paginado, obtener por id, crear, editar, borrar"
// Tu tarea: encuentra lo que falta o está mal. Pista: hay al menos 5 cosas.
// ─────────────────────────────────────────────────────────────────────────
import type { Request, Response } from 'express';
import { prisma } from '../db.js';

export const coursesRepository = {
  findMany: (page: number, pageSize: number) =>
    prisma.course.findMany({ skip: (page - 1) * pageSize, take: pageSize }),
  findById: (id: number) => prisma.course.findUniqueOrThrow({ where: { id } }),
  create: (data: any) => prisma.course.create({ data }),
  update: (id: number, data: any) => prisma.course.update({ where: { id }, data }),
  delete: (id: number) => prisma.course.delete({ where: { id } }),
};

export const coursesController = {
  list: async (req: Request, res: Response) => {
    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 10;
    res.json(await coursesRepository.findMany(page, pageSize));
  },
  get: async (req: Request, res: Response) => {
    res.json(await coursesRepository.findById(Number(req.params.id)));
  },
  create: async (req: Request, res: Response) => {
    res.json(await coursesRepository.create(req.body));
  },
  remove: async (req: Request, res: Response) => {
    await coursesRepository.delete(Number(req.params.id));
    res.json({ ok: true });
  },
};
