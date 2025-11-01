# Event Handlers Setup Guide

The custom component now supports click events similar to the old `test_event_handler.js`. The payloads are stored in component state and can be accessed in Retool event handlers.

## How It Works

When you click:
- **"🧭 Investigate" button** → Triggers `investigateClick` event and stores payload in `investigatePayload` property
- **"✨ AI Summary" tab** → Triggers `aiSummaryClick` event and stores payload in `aiSummaryPayload` property

## Setting Up Event Handlers in Retool

### 1. Investigate Click Event Handler

**Setup:**
1. Select your `riskCardsComponent1` component
2. Go to **Interaction** section
3. Click **+** next to **Event handlers**
4. Select **investigateClick** event

**Handler Code (replicates old `test_event_handler.js` behavior):**

```javascript
// Get the payload from component state
const payload = riskCardsComponent1.investigatePayload;

if (payload) {
  console.log("Investigate Click Payload:", payload);
  
  // Set the selectedKpiContext temporary state (same as old handler)
  if (typeof selectedKpiContext !== 'undefined') {
    selectedKpiContext.setValue({
      entity: payload.entity,
      kpi: payload.kpi,
      rank: payload.rank,
      drivers: payload.drivers,
      subEntities: payload.subEntities,
      filters: payload.filters || {
        sales_rep: select2?.selectedItem || select2?.value || null,
        channel: select3?.selectedItem || select3?.value || null,
        team: select4?.selectedItem || select4?.value || null,
        date_range: dateRange1?.value || null
      }
    });
    console.log("✅ Set 'selectedKpiContext' temporary state");
  } else {
    console.warn("'selectedKpiContext' temporary state is not defined");
  }
  
  // Optionally trigger a query
  // queryToInvestigate.trigger();
}
```

### 2. AI Summary Click Event Handler

**Setup:**
1. Select your `riskCardsComponent1` component
2. Go to **Interaction** section
3. Click **+** next to **Event handlers**
4. Select **aiSummaryClick** event

**Handler Code (replicates old `test_event_handler.js` behavior):**

```javascript
// Get the payload from component state
const payload = riskCardsComponent1.aiSummaryPayload;

if (payload) {
  console.log("AI Summary Click Payload:", payload);
  
  // Get the risk index
  const riskIndex = payload.aiSummaryIndex;
  
  // Get the full risk object from the risks data
  const riskObject = top_risk_table_transformer.value[riskIndex];
  
  if (riskObject && typeof aiSummaryRisk !== 'undefined') {
    aiSummaryRisk.setValue(riskObject);
    console.log(`✅ Set 'aiSummaryRisk' temporary state with risk object at index ${riskIndex}`);
  } else {
    console.warn(`Could not find risk object at index ${riskIndex} or 'aiSummaryRisk' state is not defined`);
  }
}
```

## Complete Event Handler Setup

### Option 1: Simple Setup (Recommended)

Create two event handlers directly in Retool:

**Event Handler 1: investigateClick**
```javascript
selectedKpiContext.setValue(riskCardsComponent1.investigatePayload);
```

**Event Handler 2: aiSummaryClick**
```javascript
const payload = riskCardsComponent1.aiSummaryPayload;
const riskObject = top_risk_table_transformer.value[payload.aiSummaryIndex];
if (riskObject) {
  aiSummaryRisk.setValue(riskObject);
}
```

### Option 2: Full Setup (with error handling)

**Event Handler 1: investigateClick**
```javascript
// --- Investigate Click Handler ---
const payload = riskCardsComponent1.investigatePayload;

if (!payload) {
  console.warn("No investigate payload found");
  return;
}

console.log("Investigate Click - Payload:", payload);

// Ensure filters are present
const fullPayload = {
  entity: payload.entity,
  kpi: payload.kpi,
  rank: payload.rank,
  drivers: payload.drivers || [],
  subEntities: payload.subEntities || [],
  filters: payload.filters || {
    sales_rep: select2?.selectedItem || select2?.value || null,
    channel: select3?.selectedItem || select3?.value || null,
    team: select4?.selectedItem || select4?.value || null,
    date_range: dateRange1?.value || null
  }
};

// Set temporary state
if (typeof selectedKpiContext !== 'undefined') {
  selectedKpiContext.setValue(fullPayload);
  console.log("✅ Set 'selectedKpiContext' temporary state");
} else {
  console.warn("'selectedKpiContext' temporary state not found. Create a temporary state with this name.");
}

// Optionally trigger queries or update other components
// queryToInvestigate.trigger();
```

**Event Handler 2: aiSummaryClick**
```javascript
// --- AI Summary Click Handler ---
const payload = riskCardsComponent1.aiSummaryPayload;

if (!payload || typeof payload.aiSummaryIndex === 'undefined') {
  console.warn("No AI summary payload found or missing index");
  return;
}

console.log("AI Summary Click - Payload:", payload);

const riskIndex = payload.aiSummaryIndex;
const risks = top_risk_table_transformer.value || [];

if (riskIndex >= 0 && riskIndex < risks.length) {
  const riskObject = risks[riskIndex];
  
  if (typeof aiSummaryRisk !== 'undefined') {
    aiSummaryRisk.setValue(riskObject);
    console.log(`✅ Set 'aiSummaryRisk' temporary state with risk object at index ${riskIndex}`);
  } else {
    console.warn("'aiSummaryRisk' temporary state not found. Create a temporary state with this name.");
  }
} else {
  console.warn(`Invalid risk index: ${riskIndex}. Total risks: ${risks.length}`);
}
```

## Component State Properties

The component exposes these properties that you can access:

| Property | Type | Description |
|----------|------|-------------|
| `investigatePayload` | Object | Contains `{entity, kpi, rank, drivers, subEntities, filters}` |
| `aiSummaryPayload` | Object | Contains `{aiSummaryIndex}` |

These are automatically updated when you click the buttons/tabs, and can be accessed in event handlers using:
- `{{ riskCardsComponent1.investigatePayload }}`
- `{{ riskCardsComponent1.aiSummaryPayload }}`

## Troubleshooting

### Event not firing?
- Check browser console for errors
- Verify event handler is properly bound to the component
- Make sure you're using the correct event name: `investigateClick` or `aiSummaryClick`

### Payload is empty?
- Check that the component has received risks data
- Verify the component is properly deployed/updated
- Check browser console logs - the component logs what payloads are being created

### Temporary states not found?
- Make sure you've created temporary states named:
  - `selectedKpiContext` (for investigate clicks)
  - `aiSummaryRisk` (for AI summary clicks)
- Check spelling - they're case-sensitive

### Filters not working?
- The component reads filters from its `filters` prop
- Make sure you've bound the filters prop in component settings
- The event handler can also read filters directly from components if needed

## Comparison with Old Handler

| Old Handler (`test_event_handler.js`) | New Component |
|---------------------------------------|---------------|
| Decoded JSON from HTML click | Stores payload in component state |
| Read filters from global components | Gets filters from component prop |
| Set `selectedKpiContext` state | Same - handled in event handler |
| Set `aiSummaryRisk` state | Same - handled in event handler |

The new approach is cleaner because:
- ✅ No JSON encoding/decoding needed
- ✅ Payloads are typed and validated
- ✅ Filters are already collected and included
- ✅ Easier to debug (check component properties)

