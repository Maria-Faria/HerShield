/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  // strictPort: se a 5173 estiver ocupada, o Vite para com erro em vez de
  // subir em outra porta sem avisar (a usuária abriria a URL errada).
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,
    // API PHP local (php -S 127.0.0.1:8000). 127.0.0.1 e não localhost: o php -S
    // escuta só em IPv4 e, no Windows, localhost resolve primeiro para ::1.
    // Sem changeOrigin: o Host continua localhost:5173, que bate com o Origin
    // do navegador, e a API aceita os POST como mesma origem.
    proxy: { '/api': { target: 'http://127.0.0.1:8000' } },
  },
  // Nos testes, ícones ficam como URL de arquivo (e não data URL), para os
  // testes do modo discreto verificarem qual ícone está na tela (absorvente x caixa).
  build: mode === 'test' ? { assetsInlineLimit: 0 } : undefined,
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    // Folga para máquina ocupada (primeira execução, transformação a frio, outros
    // processos): com o padrão de 5 s, testes de jornada com user-event estouravam
    // o tempo sem erro de lógica. Ver também asyncUtilTimeout em setup.ts.
    testTimeout: 20_000,
    // Só o index.css passa pelo pipeline de CSS (tokens.test.ts lê o @theme com ?raw).
    css: { include: [/src\/index\.css/] },
  },
}));
