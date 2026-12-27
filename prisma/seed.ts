import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import * as argon2 from 'argon2';
import 'dotenv/config';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const email = process.env.EMAIL_ADMIN;
  const password = process.env.PASSWORD_ADMIN;

  if (!email || !password) {
    throw new Error('EMAIL_ADMIN and PASSWORD_ADMIN are required.');
  }

  await prisma.admin.upsert({
    where: {
      email,
    },
    update: {},
    create: {
      email,
      passwordHash: await argon2.hash(password),
    },
  });

  console.log('Admin account seeded successfully');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
