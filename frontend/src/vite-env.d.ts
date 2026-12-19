/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `api` (padrão no dev e no build) ou `local` (catálogo e reserva simulada). Ver src/api/cliente.ts. */
  readonly VITE_FONTE_DADOS?: 'api' | 'local';
}
