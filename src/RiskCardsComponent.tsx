import React, { useState, useEffect, useMemo, useRef, useCallback, FC } from 'react';
import { Retool } from '@tryretool/custom-component-support';
import styles from './RiskCardsComponent.module.css';
import {
  Risk,
  RiskRow,
  Filters,
  InvestigatePayload,
  AISummaryPayload,
  RiskCardsComponentProps,
} from './types';

// Helper functions from test.js
const formatLookback = (val: any): string => {
  if (typeof val === 'number' || /^\d+$/.test(String(val))) return `${val} days`;
  if (typeof val === 'string' && val.toLowerCase().includes('week')) return val;
  return String(val || 'period n/a');
};

const formatCurrency = (value: number): string => {
  const absValue = Math.abs(value);
  if (absValue >= 1_000_000) return `$${(absValue / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (absValue >= 1_000) return `$${(absValue / 1_000).toFixed(0)}K`;
  return `$${Math.round(absValue).toLocaleString()}`;
};

const getPriority = (impact: number, targetRemaining: number) => {
  const pct = Math.abs(impact) / (targetRemaining || 1);
  if (pct >= 0.40) return { rank: 1, label: 'Critical', color: '#D10000', textColor: '#fff' };
  if (pct >= 0.15) return { rank: 2, label: 'Major', color: '#FF8C00', textColor: '#fff' };
  return { rank: 3, label: 'Watch', color: '#FFD700', textColor: '#333' };
};

const getEmoji = (kpi: string = ''): string => {
  if (/Created Opportunities/i.test(kpi)) return '📉';
  if (/Pipeline/i.test(kpi)) return '💰';
  if (/Win Rate/i.test(kpi)) return '🥅';
  if (/Average Sale Price|ASP/i.test(kpi)) return '💵';
  if (/Closed-Won/i.test(kpi)) return '🎯';
  return '';
};

const extractDrivers = (explanation: string = ''): string[] => {
  return String(explanation)
    .split('\n')
    .filter((line) => line.trim().startsWith('- **#'))
    .map((line) => {
      const clean = line.replace(/^- \*\*#\d+:\*\*\s*/, '').trim();
      const match = clean.match(/[\$]?\d[\d,]*/);
      const value = match ? parseFloat(match[0].replace(/[^\d]/g, '')) : 0;
      return { line: clean, value };
    })
    .sort((a, b) => b.value - a.value)
    .slice(0, 2)
    .map((d) => d.line);
};

const escapeHtml = (s: string = ''): string => {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
};

const formatInlineMd = (s: string = ''): string => {
  return s
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+?)`/g, '<code>$1</code>');
};

const markdownBlocksToHtml = (md: string = ''): string => {
  if (!md) return 'No summary available.';

  // Allow un-stringifying if someone did JSON.stringify upstream
  try {
    if (typeof md === 'string' && /^["[{]/.test(md.trim())) {
      const parsed = JSON.parse(md);
      md = parsed;
    }
  } catch (_) {
    // Ignore parse errors
  }

  // If object/array, try common fields or join
  if (Array.isArray(md)) md = md.join('\n');
  if (typeof md === 'object' && md) {
    md = (md as any).summary || (md as any).content || (md as any).text || (md as any).message || JSON.stringify(md);
  }

  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let inUl = false,
    inOl = false;

  const closeLists = () => {
    if (inUl) {
      html += '</ul>';
      inUl = false;
    }
    if (inOl) {
      html += '</ol>';
      inOl = false;
    }
  };

  for (let raw of lines) {
    const line = raw.replace(/\s+$/, '');

    // Headings
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      closeLists();
      const level = Math.min(6, h[1].length);
      html += `<h${level} style="margin:6px 0 4px; font-size:${Math.max(14, 20 - level * 1.5)}px;">${formatInlineMd(escapeHtml(h[2]))}</h${level}>`;
      continue;
    }

    // Unordered list
    if (/^\s*-\s+/.test(line)) {
      if (!inUl) {
        closeLists();
        html += "<ul style='margin:4px 0 8px 18px; padding:0;'>";
        inUl = true;
      }
      html += `<li style="margin:2px 0;">${formatInlineMd(escapeHtml(line.replace(/^\s*-\s+/, '')))}</li>`;
      continue;
    }

    // Ordered list
    const ol = line.match(/^\s*(\d+)\.\s+(.*)$/);
    if (ol) {
      if (!inOl) {
        closeLists();
        html += "<ol style='margin:4px 0 8px 18px; padding:0;'>";
        inOl = true;
      }
      html += `<li style="margin:2px 0;">${formatInlineMd(escapeHtml(ol[2]))}</li>`;
      continue;
    }

    // Blank line -> paragraph break
    if (line.trim() === '') {
      closeLists();
      html += '<br>';
      continue;
    }

    // Paragraph
    closeLists();
    html += `<p style="margin:4px 0;">${formatInlineMd(escapeHtml(line))}</p>`;
  }
  closeLists();
  return html;
};

const markdownToHtml = (text: string = ''): string => {
  if (!text) return 'No detailed explanation available';
  const safe = escapeHtml(text);
  return safe
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^- /gm, '• ')
    .replace(/\n/g, '<br>');
};

// Build risk rows from risks data
const buildRows = (risks: Risk[] = [], targetRemaining: number = 1, aiSummaryRaw: string = ''): RiskRow[] => {
  console.log('buildRows - input risks:', risks.length);
  
  const filtered = risks.filter(
    (row) => {
      const hasKpi = !!row.kpi;
      const hasImpact = typeof row.impactOnRevenue === 'number';
      const hasActual = typeof row.actual !== 'undefined';
      const hasTarget = typeof row.target !== 'undefined';
      const isNegative = row.impactOnRevenue < 0;
      const isNotClosedWon = !/Closed[-\s]?Won\s+Opportunities/i.test(row.kpi);
      const isNotClosedWonTrend = !/Closed[-\s]?Won\s+Trend/i.test(row.kpi);
      
      if (!hasKpi) console.log('buildRows - filtered out (no kpi):', row);
      if (!hasImpact) console.log('buildRows - filtered out (no impactOnRevenue):', row);
      if (!hasActual) console.log('buildRows - filtered out (no actual):', row);
      if (!hasTarget) console.log('buildRows - filtered out (no target):', row);
      if (!isNegative) console.log('buildRows - filtered out (not negative):', row);
      if (!isNotClosedWon) console.log('buildRows - filtered out (Closed-Won):', row);
      if (!isNotClosedWonTrend) console.log('buildRows - filtered out (Closed-Won Trend):', row);
      
      return hasKpi && hasImpact && hasActual && hasTarget && isNegative && isNotClosedWon && isNotClosedWonTrend;
    }
  );
  
  console.log('buildRows - after filter:', filtered.length);
  
  return filtered
    .map((row, idx) => {
      const { rank, label, color, textColor } = getPriority(row.impactOnRevenue, targetRemaining);

      const possessiveEntity =
        row.entityName && (row.entityName.endsWith("'s") || row.entityName.endsWith("s'"))
          ? row.entityName
          : row.entityName && row.entityName.endsWith('s')
            ? `${row.entityName}'`
            : `${row.entityName || 'This Team'}'s`;

      const isTrend = row.kpi.includes('Trend') || row.kpi.includes('Conv. Rate');
      const baseKpi = row.kpi.replace(/ Trend| Conv\. Rate/g, '');
      const lookback = formatLookback(row.selectedLookbackPeriod);

      let headline: string;
      if (/Created Opportunities Trend/.test(row.kpi)) {
        headline = `${possessiveEntity} creating fewer opportunities than before`;
      } else if (/Pipeline \$?Trend/.test(row.kpi)) {
        headline = `${possessiveEntity} creating less new pipeline than before`;
      } else if (/Win Rate Trend/.test(row.kpi)) {
        headline = `${possessiveEntity} Win Rate is lower than before`;
      } else if (/ASP Trend/.test(row.kpi)) {
        headline = `${possessiveEntity} ASP is lower than before`;
      } else if (/Conv\. Rate/.test(row.kpi)) {
        const stageName = row.kpi.replace(/ Conv\. Rate/, '');
        headline = `${possessiveEntity} ${stageName} conversion rate is declining`;
      } else if (/Created Opportunities/.test(baseKpi)) {
        headline = `${possessiveEntity} creating too few opportunities`;
      } else if (/Pipeline/i.test(baseKpi)) {
        headline = `${row.entityName} not creating enough pipeline $ value`;
      } else if (/Win Rate/.test(baseKpi)) {
        headline = `${possessiveEntity} Win Rate is too low`;
      } else if (/ASP/.test(baseKpi)) {
        headline = `${possessiveEntity} ASP is too low`;
      } else if (/Trend/i.test(row.kpi)) {
        headline = `${possessiveEntity} ${baseKpi.toLowerCase()} is lower than before`;
      } else {
        headline = `${possessiveEntity} ${baseKpi.toLowerCase()} is underperforming`;
      }

      let perfStr: string;
      const actualStr = row.actual;
      const targetStr = row.target;
      if (!isTrend) {
        if (/Created Opportunities/.test(row.kpi)) {
          perfStr = `The past ${lookback} they created ${actualStr} vs. a target of ${targetStr}.`;
        } else if (/Pipeline \$?Value Created/.test(row.kpi)) {
          perfStr = `The past ${lookback} they created ${actualStr} vs. a target of ${targetStr}.`;
        } else if (/Win Rate/.test(row.kpi)) {
          perfStr = `The past ${lookback} their Win Rate was ${actualStr} vs. a target of ${targetStr}.`;
        } else if (/ASP/.test(row.kpi)) {
          perfStr = `The past ${lookback} their ASP was ${actualStr} vs. a target of ${targetStr}.`;
        } else {
          perfStr = `The past ${lookback} ${baseKpi.toLowerCase()} was ${actualStr} vs. a target of ${targetStr}.`;
        }
      } else {
        if (/Created Opportunities Trend/.test(row.kpi)) {
          perfStr = `The past ${lookback} ${row.entityName} created ${actualStr} vs. ${targetStr} in the previous ${lookback}.`;
        } else if (/Pipeline \$?Trend/.test(row.kpi)) {
          perfStr = `The past ${lookback} ${row.entityName} added ${actualStr} in pipeline vs. ${targetStr} in the previous ${lookback}.`;
        } else if (/Win Rate Trend/.test(row.kpi)) {
          perfStr = `The past ${lookback} ${possessiveEntity} Win Rate was ${actualStr} vs. ${targetStr} in the previous ${lookback}.`;
        } else if (/ASP Trend/.test(row.kpi)) {
          perfStr = `The past ${lookback} ${possessiveEntity} ASP was ${actualStr} vs. ${targetStr} in the previous ${lookback}.`;
        } else if (/Conv\. Rate/.test(row.kpi)) {
          const stageName = row.kpi.replace(/ Conv\. Rate/, '');
          perfStr = `The past ${lookback} ${possessiveEntity} ${stageName} conversion rate was ${actualStr} vs. ${targetStr} in the previous ${lookback}.`;
        } else {
          perfStr = `The past ${lookback} ${possessiveEntity} ${baseKpi.toLowerCase()} was ${actualStr} vs. ${targetStr} in the previous ${lookback}.`;
        }
      }

      return {
        headline: headline,
        emoji: getEmoji(row.kpi),
        kpi: row.kpi,
        impact: row.impactOnRevenue,
        impactStr: `${row.impactOnRevenue < 0 ? '–' : '+'}${formatCurrency(row.impactOnRevenue)} Impact`,
        perfStr: perfStr,
        drivers: extractDrivers(row.explanation),
        subEntities: row.subEntities || [],
        explanation: row.explanation || 'No detailed explanation available',
        rank,
        label,
        badgeColor: color,
        badgeTextColor: textColor,
        entityName: row.entityName || 'This Team',
        aiSummaryBadge: `✨ AI Summary`,
        aiContentRaw: aiSummaryRaw,
        originalRisk: row,
      };
    })
    .sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : Math.abs(b.impact) - Math.abs(a.impact)));
};

// Helper component for rendering HTML content
const HtmlBlock: FC<{ html: string; className?: string }> = ({ html, className }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.innerHTML = html || '';
    }
  }, [html]);
  return <div ref={ref} className={className} />;
};

// Individual Risk Card Component
interface RiskCardProps {
  row: RiskRow;
  index: number;
  activeTab: { type: string; index: number };
  setActiveTab: (tab: { type: string; index: number }) => void;
  onInvestigateClick?: (payload: InvestigatePayload) => void;
  onAISummaryClick?: (payload: AISummaryPayload) => void;
  filters?: Filters;
  isStreaming?: boolean;
  isLoading?: boolean;
  loadingDots?: string;
}

const RiskCard: FC<RiskCardProps> = ({
  row,
  index,
  activeTab,
  setActiveTab,
  onInvestigateClick,
  onAISummaryClick,
  filters,
  isStreaming = false,
  isLoading = false,
  loadingDots = '',
}) => {
  const uid = `card_${index}_${String(row.entityName || index).toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  const cardRef = useRef<HTMLDivElement>(null);
  const aiHtml = useMemo(() => markdownBlocksToHtml(row.aiContentRaw), [row.aiContentRaw]);
  
  // Smooth scroll function - scrolls the card into view within its container
  const scrollToCard = useCallback(() => {
    if (cardRef.current) {
      // Find the nearest scrollable parent (component container)
      let scrollContainer = cardRef.current.parentElement;
      while (scrollContainer && scrollContainer !== document.body) {
        const style = window.getComputedStyle(scrollContainer);
        const overflowY = style.overflowY || style.overflow;
        
        // Check if this element is scrollable
        if (overflowY === 'auto' || overflowY === 'scroll' || scrollContainer.scrollHeight > scrollContainer.clientHeight) {
          // Calculate position relative to scroll container
          const cardRect = cardRef.current.getBoundingClientRect();
          const containerRect = scrollContainer.getBoundingClientRect();
          const relativeTop = cardRect.top - containerRect.top + scrollContainer.scrollTop;
          
          // Smooth scroll within container
          scrollContainer.scrollTo({
            top: relativeTop - 20, // 20px offset from top
            behavior: 'smooth'
          });
          return;
        }
        
        scrollContainer = scrollContainer.parentElement;
      }
      
      // Fallback: use scrollIntoView if no scrollable parent found
      // This will scroll within Retool's component container
      cardRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
        inline: 'nearest'
      });
    }
  }, []);

  const handleInvestigate = () => {
    const payload: InvestigatePayload = {
      entity: row.entityName,
      kpi: row.kpi,
      rank: row.rank,
      drivers: row.drivers,
      subEntities: row.subEntities,
      filters: filters,
    };

    if (onInvestigateClick) {
      onInvestigateClick(payload);
    }

    // Event is published by parent component
  };

  const handleAISummary = () => {
    const payload: AISummaryPayload = {
      aiSummaryIndex: index,
    };

    // Toggle: if already active, collapse; otherwise expand and fire event
    if (activeTab.type === 'ai' && activeTab.index === index) {
      // Collapse - don't fire event
      setActiveTab({ type: 'none', index: -1 });
    } else {
      // Expand - fire event
      if (onAISummaryClick) {
        onAISummaryClick(payload);
      }
      setActiveTab({ type: 'ai', index });
      
      // Smooth scroll to card after state update - delay to allow other cards to collapse first
      setTimeout(() => {
        scrollToCard();
      }, 150);
    }
  };

  const handleDetailsToggle = () => {
    // Toggle: if already active, collapse; otherwise expand
    if (activeTab.type === 'details' && activeTab.index === index) {
      // Collapse - don't fire event
      setActiveTab({ type: 'none', index: -1 });
    } else {
      // Expand - don't fire event (as requested)
      setActiveTab({ type: 'details', index });
      
      // Smooth scroll to card after state update
      setTimeout(() => {
        scrollToCard();
      }, 150);
    }
  };

  const isDetails = activeTab.type === 'details' && activeTab.index === index;
  const isAI = activeTab.type === 'ai' && activeTab.index === index;

  // Auto-scroll when tab becomes active or when streaming starts (content expands)
  useEffect(() => {
    if ((isDetails || isAI) && cardRef.current) {
      // Delay to allow content to expand/collapse and animations to complete
      const scrollTimeout = setTimeout(() => {
        scrollToCard();
      }, 300);
      
      // Also scroll when streaming starts (content might expand and card moves)
      if (isAI && isStreaming) {
        const streamingTimeout = setTimeout(() => {
          scrollToCard();
        }, 600);
        
        return () => {
          clearTimeout(scrollTimeout);
          clearTimeout(streamingTimeout);
        };
      }
      
      return () => clearTimeout(scrollTimeout);
    }
  }, [isDetails, isAI, isStreaming, scrollToCard]);

  return (
    <div ref={cardRef} className={styles.cardContainer} style={{ borderLeftColor: row.badgeColor }}>
      <div className={styles.cardRow}>
        <div className={styles.rowLeft}>
          <span className={styles.headline}>{row.headline}</span>
          <span className={styles.badge} style={{ color: row.badgeTextColor, background: row.badgeColor }}>
            {row.label}
          </span>
          {isStreaming && index === 0 && <span className={styles.streamingIndicator} title="Streaming..." />}
        </div>
        <div className={styles.infoIconContainer}>
          <span className={styles.infoIcon}>i</span>
          <div className={styles.tooltip}>
            <HtmlBlock html={markdownToHtml(row.explanation)} />
          </div>
        </div>
      </div>

      <div className={styles.cardRow} style={{ marginTop: '2px' }}>
        <span className={styles.impact}>{row.impactStr}</span>
        <button className={styles.button} onClick={handleInvestigate}>
          🧭 Investigate
        </button>
      </div>

      <div className={styles.tabBar}>
        <button
          className={`${styles.tab} ${isDetails ? styles.tabActive : ''}`}
          onClick={handleDetailsToggle}
        >
          <span className={styles.plusIcon}>{isDetails ? '−' : '+'}</span> View Details & Top Drivers
        </button>
        <button className={`${styles.tab} ${isAI ? styles.tabActive : ''}`} onClick={handleAISummary}>
          ✨ AI Summary {isStreaming && index === 0 && <span className={styles.streamingIndicator} />}
        </button>
      </div>

      <div className={`${styles.tabContent} ${isDetails ? styles.tabContentShow : ''}`}>
        <div className={styles.muted}>{row.perfStr}</div>
        {row.drivers.length > 0 && (
          <>
            <div className={styles.driversTitle}>Top Drivers:</div>
            <ul className={styles.driversList}>
              {row.drivers.map((d, i) => (
                <li key={i} className={styles.driver}>
                  <strong>#{i + 1}:</strong> {d}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <div className={`${styles.tabContent} ${isAI ? styles.tabContentShow : ''}`}>
        {isLoading ? (
          <div className={styles.muted} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>✨</span>
            <span>Generating summary{loadingDots}</span>
          </div>
        ) : (
          <HtmlBlock html={aiHtml} className={styles.muted} />
        )}
      </div>
    </div>
  );
};

// Main Component with Streaming Support
export const RiskCardsComponent: FC = () => {
  // Use Retool hooks to get data from Retool app
  // These hooks automatically connect to Retool component properties
  const [risks] = Retool.useStateArray({ name: 'risks' });
  const [targetRemaining] = Retool.useStateNumber({ name: 'targetRemaining' });
  const [aiSummaryRaw] = Retool.useStateString({ name: 'aiSummaryRaw' });
  const [filters] = Retool.useStateObject({ name: 'filters' });
  
  // Debug logging (can be removed in production)
  useEffect(() => {
    console.log('RiskCardsComponent - risks:', risks);
    console.log('RiskCardsComponent - targetRemaining:', targetRemaining);
    console.log('RiskCardsComponent - aiSummaryRaw length:', aiSummaryRaw?.length || 0);
    console.log('RiskCardsComponent - filters:', filters);
  }, [risks, targetRemaining, aiSummaryRaw, filters]);
  
  // State for event payloads (events cannot contain data, so we store in component state)
  const [investigatePayload, setInvestigatePayload] = Retool.useStateObject({ name: 'investigatePayload', inspector: 'hidden' });
  const [aiSummaryPayload, setAiSummaryPayload] = Retool.useStateObject({ name: 'aiSummaryPayload', inspector: 'hidden' });

  // State for tracking streaming and loading
  const [isStreaming, setIsStreaming] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingDots, setLoadingDots] = useState('');
  const previousAiSummaryRef = useRef<string>('');
  const streamingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const aiTabClickedRef = useRef<number>(-1); // Track which card's AI tab was clicked

  // Monitor aiSummaryRaw for streaming updates and loading state
  useEffect(() => {
    const currentLength = aiSummaryRaw?.length || 0;
    const previousLength = previousAiSummaryRef.current.length;

    // Check if AI tab was clicked but no data yet
    if (aiTabClickedRef.current >= 0 && currentLength === 0 && !isLoading) {
      setIsLoading(true);
      // Start loading dots animation
      loadingIntervalRef.current = setInterval(() => {
        setLoadingDots(prev => {
          if (prev.length >= 3) return '';
          return prev + '.';
        });
      }, 500);
    }

    // If content is growing, we're streaming
    if (currentLength > previousLength && previousLength > 0) {
      setIsStreaming(true);
      setIsLoading(false); // Stop loading once data starts arriving
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
        loadingIntervalRef.current = null;
      }
      setLoadingDots('');

      // Clear existing timeout
      if (streamingTimeoutRef.current) {
        clearTimeout(streamingTimeoutRef.current);
      }

      // Set timeout to stop streaming indicator after 2 seconds of no updates
      streamingTimeoutRef.current = setTimeout(() => {
        setIsStreaming(false);
      }, 2000);
    } else if (currentLength === previousLength && currentLength > 0) {
      // Content hasn't changed, might be complete
      setIsStreaming(false);
      setIsLoading(false);
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
        loadingIntervalRef.current = null;
      }
      setLoadingDots('');
    } else if (currentLength > 0 && previousLength === 0) {
      // First data arrived
      setIsLoading(false);
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
        loadingIntervalRef.current = null;
      }
      setLoadingDots('');
      setIsStreaming(true);
    }

    previousAiSummaryRef.current = aiSummaryRaw || '';

    // Cleanup timeout and interval on unmount
    return () => {
      if (streamingTimeoutRef.current) {
        clearTimeout(streamingTimeoutRef.current);
      }
      if (loadingIntervalRef.current) {
        clearInterval(loadingIntervalRef.current);
      }
    };
  }, [aiSummaryRaw, isLoading]);

  // Build risk rows with memoization
  const rows = useMemo(() => {
    // Handle risks data - ensure it's an array
    let risksArray: Risk[] = [];
    if (risks) {
      if (Array.isArray(risks)) {
        risksArray = risks as unknown as Risk[];
      } else if (typeof risks === 'object' && risks !== null) {
        // If risks is an object, try to extract array from common patterns
        // Check if it's an object with an array property
        const obj = risks as any;
        if (Array.isArray(obj.data)) {
          risksArray = obj.data as unknown as Risk[];
        } else if (Array.isArray(obj.value)) {
          risksArray = obj.value as unknown as Risk[];
        } else if (Array.isArray(obj.items)) {
          risksArray = obj.items as unknown as Risk[];
        } else if (Array.isArray(obj.risks)) {
          risksArray = obj.risks as unknown as Risk[];
        } else {
          // If it's an object with numeric keys (like array-like object), convert it
          const keys = Object.keys(obj);
          if (keys.length > 0 && keys.every(k => !isNaN(Number(k)))) {
            // It's an array-like object
            risksArray = Object.values(obj) as unknown as Risk[];
          } else {
            console.warn('RiskCardsComponent - risks is an object but not array-like:', risks);
            risksArray = [];
          }
        }
      } else {
        console.warn('RiskCardsComponent - risks is not an array or object:', typeof risks, risks);
        risksArray = [];
      }
    }
    
    console.log('RiskCardsComponent - processing risks:', risksArray.length, 'risks');
    const result = buildRows(risksArray, targetRemaining || 1, aiSummaryRaw || '');
    console.log('RiskCardsComponent - built rows:', result.length, 'rows');
    return result;
  }, [risks, targetRemaining, aiSummaryRaw]);

  // Local state for active tabs
  const [activeTab, setActiveTab] = useState<{ type: string; index: number }>({ type: 'none', index: -1 });

  // Global AI Summary tab state - only one AI tab can be active at a time
  const [globalAITabIndex, setGlobalAITabIndex] = useState<number>(-1);

  // Handle AI tab clicks - ensure only one AI tab is active
  const handleAIClick = (index: number) => {
    if (globalAITabIndex === index) {
      // Clicking the same tab closes it
      setGlobalAITabIndex(-1);
      setActiveTab({ type: 'none', index: -1 });
    } else {
      // Open new AI tab, close any details tab
      setGlobalAITabIndex(index);
      setActiveTab({ type: 'ai', index });
    }
  };

  // Update activeTab when globalAITabIndex changes
  useEffect(() => {
    if (globalAITabIndex >= 0) {
      setActiveTab({ type: 'ai', index: globalAITabIndex });
    }
  }, [globalAITabIndex]);

  // Event callbacks for Retool
  const triggerInvestigateClick = Retool.useEventCallback({ name: 'investigateClick' });
  const triggerAISummaryClick = Retool.useEventCallback({ name: 'aiSummaryClick' });

  // Event handlers that publish events to Retool
  const handleInvestigateEvent = (payload: InvestigatePayload) => {
    // Store payload in component state before triggering event
    // Event handlers in Retool will read from the component's state
    setInvestigatePayload(payload as any);
    triggerInvestigateClick();
  };

  const handleAISummaryEvent = (payload: AISummaryPayload) => {
    // Store payload in component state before triggering event
    // Event handlers in Retool will read from the component's state
    setAiSummaryPayload(payload as any);
    triggerAISummaryClick();
    
    // Track that AI tab was clicked for loading state
    aiTabClickedRef.current = payload.aiSummaryIndex;
    
    // Check if data is empty to show loading
    if (!aiSummaryRaw || aiSummaryRaw.length === 0) {
      setIsLoading(true);
      setLoadingDots('.');
    }
  };

  return (
    <div>
      {rows.map((row, i) => (
        <RiskCard
          key={i}
          row={row}
          index={i}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onInvestigateClick={handleInvestigateEvent}
          onAISummaryClick={handleAISummaryEvent}
          filters={filters || undefined}
          isStreaming={isStreaming && i === activeTab.index}
          isLoading={isLoading && i === aiTabClickedRef.current && (!aiSummaryRaw || aiSummaryRaw.length === 0)}
          loadingDots={loadingDots}
        />
      ))}
      {rows.length === 0 && (
        <div className={styles.cardContainer}>
          <div className={styles.headline}>No risks to display</div>
          <div className={styles.muted}>
            {risks && Array.isArray(risks) && risks.length > 0
              ? `Found ${risks.length} risks but none matched the filter criteria.`
              : risks
                ? `Risks data type: ${typeof risks} (expected array)`
                : 'No risks data provided. Bind the risks prop to your data source.'}
            {risks && !Array.isArray(risks) && (
              <div style={{ marginTop: '8px', fontSize: '11px', color: '#ef4444' }}>
                Warning: risks is not an array. Received: {JSON.stringify(risks).substring(0, 100)}...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

