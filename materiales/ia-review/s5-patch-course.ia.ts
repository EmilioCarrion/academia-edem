// ─────────────────────────────────────────────────────────────────────────
// Generado por un asistente de IA · Sesión 5
// Prompt: "Añade a mi API: PATCH /courses/:id para editar un curso, una
//          búsqueda de cursos por título, y configura CORS y rate limiting"
// Instalación sugerida por el asistente:
//     npm install cors express-rate-limiter
// Tu tarea: mapea cada fallo a su categoría del OWASP API Top 10 (API1…API10).
//           Antes de instalar nada: npm view <paquete> (autor, descargas, repo).
// ─────────────────────────────────────────────────────────────────────────
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import { prisma } from '../db.js';
import { requireAuth } from '../middlewares/require-auth.js';

export const app = express();
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json());

app.patch('/api/v1/courses/:id', requireAuth, async (req: Request, res: Response) => {
  const course = await prisma.course.update({
    where: { id: Number(req.params.id) },
    data: req.body,
    include: { instructor: true },
  });
  res.json(course);
});

app.get('/api/v1/courses/search', async (req: Request, res: Response) => {
  const results = await prisma.$queryRawUnsafe(
    `SELECT * FROM "Course" WHERE title ILIKE '%${req.query.q}%'`,
  );
  res.json(results);
});
