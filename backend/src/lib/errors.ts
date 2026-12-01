import { Prisma } from '@prisma/client';

/**
 * Error con código HTTP pensado para mostrarse al usuario.
 */
export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}

/** Errores internos de Prisma: contienen rutas, consultas y detalles del esquema que no deben salir al cliente. */
function isInternalError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError ||
    error instanceof Prisma.PrismaClientUnknownRequestError ||
    error instanceof Prisma.PrismaClientValidationError ||
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientRustPanicError
  );
}

/**
 * Mensaje de error seguro para devolver al cliente.
 * Las reglas de negocio lanzan `Error('mensaje para el jugador')` y ese mensaje se conserva;
 * los errores internos (base de datos, fallos inesperados) se registran en el servidor
 * y se sustituyen por un mensaje genérico.
 */
export function publicErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && !isInternalError(error) && error.message) {
    return error.message;
  }
  console.error('[error interno]', error);
  return fallback;
}
