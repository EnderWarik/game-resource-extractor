import { defineConfig } from 'vite';

export default defineConfig({
    build: {
        target: 'node20',
        ssr: true,
        rollupOptions: {
            input: 'src/main.ts',
            output: {
                format: 'esm'
            }
        }
    }
});
