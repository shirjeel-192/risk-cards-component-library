# Risk Cards Custom Component Library

A Retool custom component library for displaying risk cards with live streaming AI summary support.

## Features

- **Live Streaming Support**: Displays AI summaries as they stream in, without waiting for the complete response
- **Interactive Risk Cards**: Displays risk information with priority badges, tooltips, and detailed explanations
- **Smooth Auto-Scroll**: Automatically scrolls to active cards when tabs are opened
- **Event Publishing**: Publishes events to Retool app for handling investigate and AI summary clicks
- **Responsive Design**: Adapts to different screen sizes with responsive tooltips and layouts
- **Collapsible Sections**: Click tabs again to collapse expanded content

## Installation

### Prerequisites

- Node.js v20 or later
- Retool account with Admin permissions
- Retool API access token with Custom Component Libraries read/write scopes

### Setup

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd custom-component-risk-cards
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Login to Retool**
   ```bash
   npx retool-ccl login
   ```
   You'll need an API access token from Retool Settings > API Access Tokens

4. **Build the component**
   ```bash
   npm run build
   ```

5. **Deploy to Retool**
   ```bash
   npm run deploy
   ```

## Development

### Start Development Mode

```bash
npm run dev
```

This syncs changes to Retool every time you modify a file. You can test component changes in any Retool app.

### Build

```bash
npm run build
```

Compiles TypeScript to JavaScript in the `dist/` directory.

### Deploy

```bash
npm run deploy
```

Creates an immutable version of the component in Retool.

## Usage in Retool

### Add Component to Canvas

1. Open the **Add components** panel in Retool
2. Find your component library (named "Risk Cards Library")
3. Drag **RiskCardsComponent** onto the canvas

### Configure Component Properties

Bind the following properties in the component Inspector:

#### Required Properties

- **risks**: `{{ top_risk_table_transformer.value }}` - Array of risk objects
- **targetRemaining**: `{{ target_revenue_booking.data[0]?.targetRevenueRemaining || 1 }}` - Target revenue remaining
- **aiSummaryRaw**: `{{ query1.data || "" }}` - Streaming AI summary data

#### Optional Properties

- **filters**: Object with filter values (for event payload)
  ```javascript
  {
    sales_rep: {{ select2.selectedItem }},
    channel: {{ select3.selectedItem }},
    team: {{ select4.selectedItem }},
    date_range: {{ dateRange1.value }}
  }
  ```

### Enable Streaming in Query

For `query1` to stream data:

1. Open the query settings for `query1`
2. Go to the **Advanced** tab
3. Enable **"Stream response data and update app model incrementally"**
4. Save the query

### Event Handlers

See [EVENT_HANDLERS_SETUP.md](./EVENT_HANDLERS_SETUP.md) for detailed event handler setup instructions.

## Project Structure

```
custom-component-risk-cards/
├── src/
│   ├── RiskCardsComponent.tsx    # Main component
│   ├── RiskCardsComponent.module.css  # Styles
│   ├── types.ts                   # TypeScript interfaces
│   └── index.tsx                  # Exports
├── dist/                          # Compiled output (generated)
├── node_modules/                  # Dependencies (generated)
├── package.json
├── tsconfig.json
└── README.md
```

## Features Breakdown

### 1. Live Streaming

The component detects when `aiSummaryRaw` is being updated incrementally:
- Shows streaming indicator while data arrives
- Updates AI Summary section progressively as chunks arrive
- Auto-hides streaming indicator after completion

### 2. Auto-Scroll

When clicking tabs (AI Summary or Details):
- Smoothly scrolls the card to the top of the visible area
- Only scrolls within the component container, not the entire page
- Handles cases where collapsing other cards moves the active card
- Scrolls automatically when streaming starts (content expands)

### 3. Collapsible Sections

- Click "View Details & Top Drivers" to expand/collapse
- Click "✨ AI Summary" to expand/collapse
- Plus icon changes to minus (−) when expanded
- Events only fire on expand, not on collapse

### 4. Loading States

- Shows "✨ Generating summary..." when AI Summary is clicked but data is empty
- Animated dots (., .., ...) while loading
- Disappears once data starts streaming

## Data Structure

### Risk Object Structure

```typescript
interface Risk {
  kpi: string;                      // KPI name
  impactOnRevenue: number;           // Impact on revenue (negative numbers)
  actual: string | number;           // Actual value
  target: string | number;           // Target value
  entityName: string;                // Entity name
  selectedLookbackPeriod: string | number;  // Lookback period
  explanation: string;               // Detailed explanation (markdown supported)
  subEntities?: any[];               // Optional sub-entities
}
```

## Documentation

- [COMPILE_COMMANDS.md](./COMPILE_COMMANDS.md) - Build and compilation commands
- [EVENT_HANDLERS_SETUP.md](./EVENT_HANDLERS_SETUP.md) - Event handler configuration
- [FIXES_APPLIED.md](./FIXES_APPLIED.md) - Issues fixed and solutions
- [IMPROVEMENTS.md](./IMPROVEMENTS.md) - Recent improvements and features

## Limitations

- Custom component libraries aren't supported in Retool Mobile
- Individual library revisions cannot be larger than 10MB (30MB in dev mode)
- Custom components must be written in React and TypeScript
- When downloading pages as PDF, custom components are not included

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Commit your changes (`git commit -m 'Add amazing feature'`)
5. Push to the branch (`git push origin feature/amazing-feature`)
6. Open a Pull Request

## License

MIT

## Support

For issues or questions:
1. Check the documentation files in this repository
2. Review Retool's [Custom Component Libraries documentation](https://docs.retool.com/apps/guides/custom/custom-component-libraries)
3. Check browser console for runtime errors

