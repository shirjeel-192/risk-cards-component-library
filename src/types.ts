/**
 * TypeScript interfaces for Risk Cards Component
 */

export interface Risk {
  kpi: string;
  impactOnRevenue: number;
  actual: string | number;
  target: string | number;
  entityName: string;
  selectedLookbackPeriod: string | number;
  explanation: string;
  subEntities?: any[];
  entityId?: string;
}

export interface RiskRow {
  headline: string;
  emoji: string;
  kpi: string;
  impact: number;
  impactStr: string;
  perfStr: string;
  drivers: string[];
  subEntities: any[];
  explanation: string;
  rank: number;
  label: string;
  badgeColor: string;
  badgeTextColor: string;
  entityName: string;
  aiSummaryBadge: string;
  aiContentRaw: string;
  originalRisk: Risk;
}

export interface Filters {
  sales_rep?: string | null;
  channel?: string | null;
  team?: string | null;
  date_range?: any | null;
}

export interface InvestigatePayload {
  entity: string;
  kpi: string;
  rank: number;
  drivers: string[];
  subEntities: any[];
  filters?: Filters;
}

export interface AISummaryPayload {
  aiSummaryIndex: number;
}

export interface RiskCardsComponentProps {
  risks?: Risk[];
  targetRemaining?: number;
  aiSummaryRaw?: string;
  queryToTrigger?: string;
  filters?: Filters;
  onInvestigateClick?: (payload: InvestigatePayload) => void;
  onAISummaryClick?: (payload: AISummaryPayload) => void;
}

