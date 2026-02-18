# Task 001: Project Setup & Tooling

## Status: ❌ Not Started

## Overview
Establish the complete project infrastructure with modern Node.js tooling, TypeScript configuration, and development workflow.

## Goals
- Set up package.json with all required dependencies
- Configure TypeScript for optimal development and build
- Establish code quality tooling (ESLint, Prettier)
- Create basic project structure
- Set up development scripts

## Deliverables

### 1. package.json
```json
{
  "name": "keymux",
  "version": "0.1.0",
  "description": "Lightweight multi-key API proxy for LLMs",
  "main": "dist/index.js",
  "type": "module",
  "bin": {
    "keymux": "dist/cli.js"
  },
  "scripts": {
    "dev": "tsx --watch src/index.ts",
    "build": "tsc",
    "start": "node dist/index.js",
    "test": "vitest",
    "test:watch": "vitest --watch",
    "lint": "eslint src/",
    "lint:fix": "eslint src/ --fix",
    "format": "prettier --write src/",
    "clean": "rm -rf dist/",
    "prepare": "npm run build"
  },
  "dependencies": {
    "hono": "^4.0.0",
    "zod": "^3.22.0",
    "commander": "^11.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "tsx": "^4.0.0",
    "typescript": "^5.3.0",
    "vitest": "^1.0.0",
    "@typescript-eslint/eslint-plugin": "^6.0.0",
    "@typescript-eslint/parser": "^6.0.0",
    "eslint": "^8.0.0",
    "prettier": "^3.0.0"
  },
  "keywords": [
    "llm",
    "proxy",
    "api",
    "load-balancer",
    "openai",
    "anthropic",
    "rate-limit"
  ],
  "author": "KeyMux Team",
  "license": "MIT",
  "repository": {
    "type": "git",
    "url": "https://github.com/princetechs/keymux.git"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

### 2. tsconfig.json
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Node",
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "allowSyntheticDefaultImports": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "removeComments": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "types": ["node", "vitest/globals"]
  },
  "include": ["src/**/*", "tests/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

### 3. ESLint Configuration (.eslintrc.json)
```json
{
  "root": true,
  "parser": "@typescript-eslint/parser",
  "parserOptions": {
    "ecmaVersion": 2022,
    "sourceType": "module",
    "project": "./tsconfig.json"
  },
  "plugins": ["@typescript-eslint"],
  "extends": [
    "eslint:recommended",
    "@typescript-eslint/recommended",
    "@typescript-eslint/recommended-requiring-type-checking"
  ],
  "rules": {
    "@typescript-eslint/no-unused-vars": "error",
    "@typescript-eslint/explicit-function-return-type": "warn",
    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/prefer-const": "error",
    "no-console": "warn"
  },
  "ignorePatterns": ["dist/", "node_modules/"]
}
```

### 4. Prettier Configuration (.prettierrc)
```json
{
  "semi": true,
  "trailingComma": "es5",
  "singleQuote": true,
  "printWidth": 80,
  "tabWidth": 2,
  "useTabs": false
}
```

### 5. Vitest Configuration (vitest.config.ts)
```typescript
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    coverage: {
      reporter: ['text', 'json', 'html'],
      exclude: ['node_modules/', 'dist/', 'tests/'],
    },
  },
});
```

### 6. Basic Project Structure
```
src/
├── index.ts              # Main entry point
├── cli.ts                # CLI interface
├── server.ts             # HTTP server
├── config.ts             # Configuration management
├── types.ts              # Type definitions
├── router.ts             # Request routing
├── providers/            # Provider adapters
│   └── base.ts
├── strategies/           # Rotation strategies
│   └── base.ts
├── middleware/           # HTTP middleware
│   └── index.ts
├── dashboard/            # Web dashboard
│   └── index.ts
└── utils/                # Utilities
    └── logger.ts
```

### 7. Git Configuration (.gitignore)
```
# Dependencies
node_modules/
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# Build outputs
dist/
build/
*.tsbuildinfo

# Environment variables
.env
.env.local
.env.production

# Logs
logs/
*.log

# Runtime data
pids/
*.pid
*.seed
*.pid.lock

# Coverage directory used by tools like istanbul
coverage/

# IDE files
.vscode/
.idea/
*.swp
*.swo

# OS files
.DS_Store
Thumbs.db

# Temporary files
tmp/
temp/
```

## Implementation Steps

### Step 1: Initialize Project
```bash
cd /home/ec2-user/.openclaw/workspace/keymux
npm init -y
```

### Step 2: Install Dependencies
```bash
# Production dependencies
npm install hono@^4.0.0 zod@^3.22.0 commander@^11.0.0

# Development dependencies  
npm install -D @types/node@^20.0.0 tsx@^4.0.0 typescript@^5.3.0 \
  vitest@^1.0.0 @typescript-eslint/eslint-plugin@^6.0.0 \
  @typescript-eslint/parser@^6.0.0 eslint@^8.0.0 prettier@^3.0.0
```

### Step 3: Create Configuration Files
- Create all configuration files as specified above
- Update package.json with proper metadata and scripts

### Step 4: Create Basic Structure
```bash
mkdir -p src/{providers,strategies,middleware,dashboard,utils}
mkdir -p tests/{unit,integration}
mkdir -p docs
```

### Step 5: Create Basic TypeScript Files
- Create placeholder TypeScript files with basic exports
- Ensure TypeScript compilation works

### Step 6: Verify Setup
```bash
npm run lint        # Should pass with no errors
npm run build       # Should compile successfully
npm run test        # Should run (even with no tests)
```

## Success Criteria
- [ ] `npm install` completes without errors
- [ ] `npm run build` produces clean dist/ output
- [ ] `npm run lint` passes with no errors
- [ ] `npm run test` runs successfully
- [ ] TypeScript compilation is fast (<5s)
- [ ] All configuration files are properly formatted
- [ ] Project structure matches specification

## Dependencies
- Node.js 18+ installed
- npm/yarn package manager
- Basic command line tools

## Estimated Time
2 hours

## Notes
- Keep dependencies minimal - only add what's absolutely necessary
- Ensure all tooling works together (ESLint + Prettier + TypeScript)
- Set up for both development and production builds
- Use latest stable versions of all tools

## Next Task
Task 002: Configuration System