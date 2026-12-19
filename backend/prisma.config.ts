import 'dotenv/config';
import { definePrismaConfig } from 'prisma/config';
import { defineConfig as ormConfig, postgres16, postgresDriver  } from '@prisma/orm-postgres/config';

export default definePrismaConfig({
  orm: ormConfig({
    contract: {
      
      path: './prisma/contract.prisma',
      requiredCapabilities: [...postgres16, ...postgresDriver],
    
    },
    db: {
      connection: process.env.DATABASE_URL,
    },
  }),
});