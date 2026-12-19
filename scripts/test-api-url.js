#!/usr/bin/env node

/**
 * Script de diagnóstico y verificación de conexión Supabase
 * Uso: VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... node scripts/test-api-url.js
 */

import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

if (!SUPABASE_URL || !ANON_KEY) {
  console.error('❌ Faltan VITE_SUPABASE_URL y/o VITE_SUPABASE_ANON_KEY en el entorno (.env).')
  process.exit(1)
}

async function main() {
  console.log('🚀 Diagnóstico de Conexión Supabase Database')
  console.log('=============================================')
  console.log(`Supabase URL: ${SUPABASE_URL}\n`)

  try {
    const client = createClient(SUPABASE_URL, ANON_KEY)

    console.log('🔍 Consultando tabla blog_articles...')
    const { data, error, status } = await client
      .from('blog_articles')
      .select('id, title, category, is_published')
      .limit(5)

    if (error) {
      console.log('❌ Error:', error)
      process.exit(1)
    }

    console.log(`✅ ¡CONEXIÓN EXITOSA! (HTTP ${status})`)
    console.log(`📊 Artículos encontrados: ${data?.length || 0}`)
    if (data && data.length > 0) {
      data.forEach((article, idx) => {
        console.log(`   ${idx + 1}. [${article.category}] ${article.title}`)
      })
    }
  } catch (err) {
    console.error('❌ Error fatal:', err)
    process.exit(1)
  }
}

main()
