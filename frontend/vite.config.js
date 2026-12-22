import process from 'node:process';
import { defineConfig, loadEnv } from 'vite';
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

export default defineConfig(({mode})=>{
    const env=loadEnv(mode,process.cwd(),'VITE_');
    const origem=env.VITE_ORIGEM_PUBLICA;
    let imagem='/icone-512.png';
    if(origem){try{const u=new URL(origem);if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.pathname==='/'&&!u.search&&!u.hash)imagem=u.origin+imagem;}catch{/* origem opcional inválida: usa caminho local */}}
    return {
    plugins: [react(), tailwindcss(), {name:'cuidar-imagem-social',transformIndexHtml(html){return html.replace('property="og:image" content="/icone-512.png"',`property="og:image" content="${imagem}"`);}}],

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
};
});
