require('dotenv').config();
const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({ adapter });

  const messages = await prisma.message.findMany({
    orderBy: { createdAt: 'desc' },
    take: 10,
  });
  console.log('Last 10 messages in database:');
  console.log(JSON.stringify(messages, null, 2));

  await prisma.$disconnect();
  await pool.end();
}

main()
  .catch(e => console.error(e));
