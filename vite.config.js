import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' عشان يشتغل على GitHub Pages أو أي استضافة في فولدر فرعي
export default defineConfig({
  plugins: [react()],
  base: './',
})
