import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Configurações compartilhadas
const dominiosPermitidos = [
    '.trycloudflare.com',
    'abolishable-shroudless-doug.ngrok-free.dev',
];

const proxyApi = {
    '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
    },
};

export default defineConfig({
    plugins: [react(), tailwindcss()],

    // Ambiente de desenvolvimento
    server: {
        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        allowedHosts: dominiosPermitidos,
        proxy: proxyApi,
        headers: {
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'no-referrer',
        },
    },

    // Ambiente de produção (preview)
    preview: {
        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        allowedHosts: dominiosPermitidos,
        proxy: proxyApi,
        headers: {
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'no-referrer',
        },
    },
});