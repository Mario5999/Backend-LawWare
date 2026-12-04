import type pg from 'pg';
import { withServiceTransaction } from '../infrastructure/database/service-transaction.js';

export type CurrentLegalDocuments = {
  privacy: {
    id: string;
    version: string;
    content: string;
    hash: string;
  } | null;
  terms: {
    id: string;
    version: string;
    title: string;
    content: string;
    hash: string;
  } | null;
};

export async function getCurrentLegalDocuments(pool: pg.Pool): Promise<CurrentLegalDocuments> {
  return withServiceTransaction(pool, 'privacy', undefined, async client => {
    const [privacy, terms] = await Promise.all([
      client.query<{ id_aviso: string; version: string; contenido: string; hash_contenido: string }>(
        `SELECT id_aviso, version, contenido, hash_contenido
         FROM lawware.aviso_privacidad
         WHERE estado = 'VIGENTE'`,
      ),
      client.query<{ id_terminos_version: string; version: string; titulo: string; contenido: string; hash_contenido: string }>(
        `SELECT id_terminos_version, version, titulo, contenido, hash_contenido
         FROM lawware.terminos_condiciones_version
         WHERE estado = 'VIGENTE'`,
      ),
    ]);

    const privacyDocument = privacy.rows[0];
    const termsDocument = terms.rows[0];
    return {
      privacy: privacyDocument ? {
        id: privacyDocument.id_aviso,
        version: privacyDocument.version,
        content: privacyDocument.contenido,
        hash: privacyDocument.hash_contenido,
      } : null,
      terms: termsDocument ? {
        id: termsDocument.id_terminos_version,
        version: termsDocument.version,
        title: termsDocument.titulo,
        content: termsDocument.contenido,
        hash: termsDocument.hash_contenido,
      } : null,
    };
  });
}
