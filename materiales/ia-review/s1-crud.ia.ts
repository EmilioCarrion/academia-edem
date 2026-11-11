// ─────────────────────────────────────────────────────────────────────────
// Generado por un asistente de IA · Sesión 1
// Prompt: "Escríbeme un script con Prisma que haga create, read, update y
//          delete de un usuario en mi proyecto AcademIA"
// Tu tarea: revísalo con la checklist ANTES de ejecutarlo. ¿Lo aceptarías?
// ─────────────────────────────────────────────────────────────────────────
import { PrismaClient } from '@prisma/client';

async function createUser(email: string, name: string) {
  const prisma = new PrismaClient();
  return prisma.user.create({
    data: { email, name, password: 'ana1234', role: 'INSTRUCTOR' },
  });
}

async function getUser(email: string) {
  const prisma = new PrismaClient();
  return prisma.user.findFirst({ where: { email } });
}

async function renameUser(id: number, name: string) {
  const prisma = new PrismaClient();
  try {
    return await prisma.user.update({ where: { id }, data: { name } });
  } catch (e) {
    console.log('Error');
  }
}

async function deleteUser(id: number) {
  const prisma = new PrismaClient();
  await prisma.user.delete({ where: { id } });
}

const user = await createUser('ana@academia.dev', 'Ana');
console.log(await getUser(user.email));
await renameUser(user.id, 'Ana García');
await deleteUser(user.id);
