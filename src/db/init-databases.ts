import { execSync } from 'child_process'
import fs from 'fs'

async function initDatabases() {
  const databases = process.argv.slice(2)
  
  if (databases.length === 0) {
    console.log('Usage: npm run db:init <db1> <db2> ...')
    console.log('Example: npm run db:init users customers analytics')
    process.exit(1)
  }

  // Create data directory
  if (!fs.existsSync('./data')) {
    fs.mkdirSync('./data', { recursive: true })
  }

  console.log(`Initializing ${databases.length} databases...`)

  for (const dbName of databases) {
    try {
      console.log(`Setting up database: ${dbName}`)
      
      // Set temporary DATABASE_URL for this specific database
      process.env.DATABASE_URL = `file:./data/${dbName}.bbl.mybible`
      
      // Push schema to create the database
      execSync('prisma db push', { stdio: 'inherit' })
      
      console.log(`✅ Database ${dbName} initialized`)
    } catch (error) {
      console.error(`❌ Failed to initialize ${dbName}:`, error)
    }
  }

  console.log('Database initialization complete!')
}
initDatabases().catch(console.error)