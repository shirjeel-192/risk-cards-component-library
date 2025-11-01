# Compilation Commands

## Quick Start

```bash
# Navigate to the component directory
cd "/Users/personal/Downloads/IoR_transformer/custom cumponent - risk cards"

# Install dependencies (first time only)
npm install

# Compile TypeScript to JavaScript
npm run build
```

## Detailed Commands

### 1. Navigate to Directory

```bash
cd "/Users/personal/Downloads/IoR_transformer/custom cumponent - risk cards"
```

### 2. Install Dependencies (First Time Only)

```bash
npm install
```

This installs:
- `@tryretool/custom-component-support` - Retool's custom component library
- `react` and `react-dom` - React framework
- `@types/react`, `@types/node`, `typescript` - Development dependencies

### 3. Compile TypeScript

```bash
npm run build
```

This runs `tsc` (TypeScript compiler) and generates JavaScript files in the `dist/` directory.

### 4. Development Mode (with Retool)

For development with live sync to Retool:

```bash
# First, login to Retool
npx retool-ccl login

# Then start dev mode (auto-compiles and syncs)
npm run dev
```

### 5. Deploy to Production

When ready to deploy:

```bash
# First, ensure you're logged in
npx retool-ccl login

# Initialize library (first time only)
npx retool-ccl init

# Deploy
npm run deploy
```

## Output

After compilation:
- **Source files**: `src/**/*.tsx` → **Compiled files**: `dist/**/*.js`
- **Type declarations**: `dist/**/*.d.ts`

## Troubleshooting

### If `npm install` fails:

```bash
# Clear npm cache
npm cache clean --force

# Try again
npm install
```

### If compilation fails:

```bash
# Check TypeScript errors
npm run build

# Fix any errors in src/RiskCardsComponent.tsx
```

### If Retool CLI fails:

```bash
# Update retool-ccl
npx retool-ccl --version

# Check if you're logged in
npx retool-ccl login
```

## Full Workflow

```bash
# 1. Navigate
cd "/Users/personal/Downloads/IoR_transformer/custom cumponent - risk cards"

# 2. Install (first time only)
npm install

# 3. Compile
npm run build

# 4. Login to Retool (first time only)
npx retool-ccl login

# 5. Initialize library (first time only)
npx retool-ccl init

# 6. Start development (auto-compiles and syncs)
npm run dev

# 7. When ready, deploy
npm run deploy
```

## Success Indicators

✅ **Installation successful**: No errors, `node_modules/` directory created  
✅ **Compilation successful**: No errors, `dist/` directory created with `.js` files  
✅ **Dev mode successful**: Component appears in Retool component library
