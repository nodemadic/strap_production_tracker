# Unified Project Structure

```plaintext
strap-production-tracker/
├── .github/
│   └── workflows/
│       ├── ci.yaml
│       └── deploy.yaml
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── pages/
│   │   │   ├── hooks/
│   │   │   ├── services/
│   │   │   ├── stores/
│   │   │   ├── styles/
│   │   │   └── utils/
│   │   ├── public/
│   │   ├── tests/
│   │   ├── .env.example
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── tsconfig.json
│   │   └── vite.config.ts
│   └── api/
│       ├── src/
│       │   ├── controllers/
│       │   ├── services/
│       │   ├── repositories/
│       │   ├── middleware/
│       │   ├── routes/
│       │   ├── schemas/
│       │   ├── utils/
│       │   ├── websocket/
│       │   ├── jobs/
│       │   ├── prisma/
│       │   └── app.ts
│       ├── tests/
│       ├── .env.example
│       ├── package.json
│       ├── tsconfig.json
│       └── Dockerfile
├── packages/
│   ├── shared/
│   │   ├── src/
│   │   │   ├── types/
│   │   │   ├── constants/
│   │   │   └── utils/
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── ui/
│   │   ├── src/
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── config/
│       ├── eslint/
│       ├── typescript/
│       └── jest/
├── infrastructure/
│   ├── lib/
│   │   ├── ecs-stack.ts
│   │   ├── rds-stack.ts
│   │   ├── vpc-stack.ts
│   │   └── cdn-stack.ts
│   ├── bin/
│   ├── cdk.json
│   └── package.json
├── scripts/
│   ├── setup-dev.sh
│   ├── create-migration.sh
│   ├── seed-db.sh
│   └── deploy.sh
├── docker/
│   ├── dev/
│   │   └── docker-compose.yml
│   └── prod/
│       ├── api.Dockerfile
│       └── web.Dockerfile
├── docs/
│   ├── prd.md
│   ├── front-end-spec.md
│   ├── architecture.md
│   ├── api/
│   └── deployment/
├── e2e/
│   ├── tests/
│   ├── playwright.config.ts
│   └── package.json
├── .env.example
├── package.json
├── tsconfig.json
├── .gitignore
├── .dockerignore
└── README.md
```
