// ─────────────────────────────────────────────────────────────────────────
// Generado por un asistente de IA (Copilot, modo agente) · Sesión 6
// Prompt: "Escribe tests para coursesService.updateCourse"
// La suite pasa en verde. Tu tarea: ¿protege de algo?
//   1. Invierte la condición de ownership en courses.service.ts
//      (if (!isOwner && !isAdmin) → if (isOwner && !isAdmin)) y vuelve a correrla.
//   2. ¿Qué tests siguen en verde con el código roto? Esos no valen.
// ─────────────────────────────────────────────────────────────────────────
import { describe, expect, it, vi } from 'vitest';
import { AppError } from '../errors/app-error.js';
import { coursesRepository } from '../repositories/courses.repository.js';
import { coursesService } from './courses.service.js';

vi.mock('../repositories/courses.repository.js');

describe('coursesService.updateCourse', () => {
  it('llama al repositorio', async () => {
    vi.mocked(coursesRepository.findById).mockResolvedValue({ id: 1, instructorId: 1 } as never);
    vi.mocked(coursesRepository.update).mockResolvedValue({ id: 1, title: 'Nuevo' } as never);

    await coursesService.updateCourse(1, { id: 1, role: 'ADMIN' }, { title: 'Nuevo' }).catch(() => {});

    expect(coursesRepository.findById).toHaveBeenCalledWith(1);
  });

  it('devuelve el curso actualizado', async () => {
    vi.mocked(coursesRepository.update).mockResolvedValue({ id: 1, title: 'Nuevo' } as never);

    const updated = await coursesRepository.update(1, { title: 'Nuevo' });

    expect(updated.title).toBe('Nuevo');
  });

  it('lanza un error si algo va mal', async () => {
    vi.mocked(coursesRepository.findById).mockResolvedValue(null);

    await expect(
      coursesService.updateCourse(1, { id: 1, role: 'INSTRUCTOR' }, { title: 'x' }),
    ).rejects.toThrow(AppError);
  });
});
