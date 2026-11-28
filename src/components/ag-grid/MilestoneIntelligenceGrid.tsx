import React, { useState, useMemo, useCallback, useRef } from 'react';
import { AgGridReact } from 'ag-grid-react';
import {
  AllCommunityModule,
  ModuleRegistry,
  type ColDef,
  type GridApi,
  type GridReadyEvent,
  type RowSelectedEvent,
  type ICellRendererParams,
} from 'ag-grid-community';

// AG Grid v36 CSS styles
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';

import type { FinancialLedgerRow } from '../../types/domain';
import {
  StatusBadgeRenderer,
  PaymentStatusRenderer,
  RiskBadgeRenderer,
  MonetaryCellRenderer,
  EvidenceCompletenessRenderer,
} from './cell-renderers/Renderers';
import { EvidenceDetailPanel } from './EvidenceDetailPanel';
import { NaturalLanguageFilterBar } from './NaturalLanguageFilterBar';

// Register AG Grid Community modules
ModuleRegistry.registerModules([AllCommunityModule]);

const STORAGE_KEY_COL_STATE = 'tc_ag_grid_milestone_col_state';

interface MilestoneIntelligenceGridProps {
  ledgerRows: FinancialLedgerRow[];
  token: string;
  selectedMilestoneId: string;
  onSelectMilestone: (milestoneId: string) => void;
  onOpenPassport: (milestoneId: string) => void;
  onOpenDisputePack: (milestoneId: string) => void;
  onOpenAiInspector: (milestoneId: string) => void;
  quickFilterType?: string;
}

export function MilestoneIntelligenceGrid({
  ledgerRows,
  token,
  selectedMilestoneId,
  onSelectMilestone,
  onOpenPassport,
  onOpenDisputePack,
  onOpenAiInspector,
  quickFilterType = 'ALL',
}: MilestoneIntelligenceGridProps) {
  const gridRef = useRef<AgGridReact<FinancialLedgerRow>>(null);
  const [gridApi, setGridApi] = useState<GridApi<FinancialLedgerRow> | null>(null);
  const [expandedRowIds, setExpandedRowIds] = useState<Set<string>>(new Set());
  const [quickSearchText, setQuickSearchText] = useState<string>('');

  const toggleRowExpansion = useCallback((milestoneId: string) => {
    setExpandedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(milestoneId)) {
        next.delete(milestoneId);
      } else {
        next.add(milestoneId);
      }
      return next;
    });
  }, []);

  // Filter rows if quick category filter is selected
  const filteredRows = useMemo(() => {
    if (!ledgerRows) return [];
    switch (quickFilterType) {
      case 'HIGH_RISK':
        return ledgerRows.filter((r) => r.riskSeverity === 'CRITICAL' || r.riskSeverity === 'HIGH');
      case 'PENDING_REVIEW':
        return ledgerRows.filter(
          (r) =>
            r.submissionId &&
            r.stateMachineStatus !== 'APPROVED' &&
            r.stateMachineStatus !== 'REJECTED'
        );
      case 'SETTLED':
        return ledgerRows.filter(
          (r) => r.paymentStatus === 'CAPTURED' || r.paymentStatus === 'SIMULATED_CAPTURED'
        );
      case 'ALL':
      default:
        return ledgerRows;
    }
  }, [ledgerRows, quickFilterType]);

  // Master/Detail Expand Renderer (Community Edition Full-Width Pattern)
  const ExpandCellRenderer = useCallback(
    (params: ICellRendererParams<FinancialLedgerRow>) => {
      if (!params.data) return null;
      const isExpanded = expandedRowIds.has(params.data.milestoneId);
      const isSelected = params.data.milestoneId === selectedMilestoneId;

      return (
        <div className="flex items-center justify-center gap-1.5 h-full">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleRowExpansion(params.data!.milestoneId);
            }}
            className={`w-6 h-6 flex items-center justify-center rounded text-xs transition ${
              isExpanded
                ? 'bg-[#059669] text-white font-bold'
                : 'bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[#334155]'
            }`}
            title={isExpanded ? 'Collapse evidence details' : 'Expand evidence details (Master/Detail)'}
            aria-label={isExpanded ? 'Collapse details' : 'Expand details'}
          >
            {isExpanded ? '▼' : '▶'}
          </button>
          {isSelected && (
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#059669]"
              title="Currently selected in workbench"
            />
          )}
        </div>
      );
    },
    [expandedRowIds, selectedMilestoneId, toggleRowExpansion]
  );

  // Column Definitions
  const columnDefs = useMemo<ColDef<FinancialLedgerRow>[]>(() => {
    return [
      {
        headerName: '',
        field: 'milestoneId',
        width: 55,
        minWidth: 55,
        maxWidth: 60,
        pinned: 'left',
        sortable: false,
        filter: false,
        resizable: false,
        cellRenderer: ExpandCellRenderer,
      },
      {
        headerName: 'Milestone',
        field: 'milestoneTitle',
        minWidth: 190,
        flex: 1.4,
        pinned: 'left',
        sortable: true,
        filter: 'agTextColumnFilter',
        cellRenderer: (params: ICellRendererParams<FinancialLedgerRow>) => {
          if (!params.data) return null;
          return (
            <div className="flex flex-col justify-center h-full py-1">
              <span className="font-semibold text-[#0F172A] truncate">{params.data.milestoneTitle}</span>
              <span className="text-[10px] font-mono text-[#64748B]">
                #{params.data.sequenceOrder} • {params.data.milestoneId}
              </span>
            </div>
          );
        },
      },
      {
        headerName: 'Contract',
        field: 'contractTitle',
        minWidth: 150,
        flex: 1,
        sortable: true,
        filter: 'agTextColumnFilter',
        cellClass: 'text-[#334155] font-sans text-xs font-medium',
      },
      {
        headerName: 'Developer',
        field: 'developerId',
        width: 110,
        sortable: true,
        filter: 'agTextColumnFilter',
        cellRenderer: (params: ICellRendererParams) => {
          const dev = params.value;
          if (!dev) return <span className="text-[#64748B] font-mono text-xs">—</span>;
          return <span className="font-mono text-xs text-[#334155] font-medium">{dev}</span>;
        },
      },
      {
        headerName: 'Type',
        field: 'evidenceType',
        width: 115,
        sortable: true,
        filter: 'agTextColumnFilter',
        cellRenderer: (params: ICellRendererParams) => {
          const type = (params.value as string) || 'NONE';
          switch (type) {
            case 'CI_TESTS':
              return (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-sky-50 text-sky-800 border border-sky-200">
                  CI TESTS
                </span>
              );
            case 'SECURITY_SCAN':
              return (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-purple-50 text-purple-800 border border-purple-200">
                  SEC SCAN
                </span>
              );
            case 'PULL_REQUEST':
              return (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-50 text-[#059669] border border-emerald-200">
                  PR REVIEW
                </span>
              );
            case 'CODE_COMMIT':
              return (
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-50 text-[#059669] border border-emerald-200">
                  COMMIT
                </span>
              );
            default:
              return <span className="text-[#64748B] text-xs font-mono">NONE</span>;
          }
        },
      },
      {
        headerName: 'Submitted',
        field: 'submittedAtIso',
        width: 135,
        sortable: true,
        filter: 'agTextColumnFilter',
        cellRenderer: (params: ICellRendererParams) => {
          const val = params.value;
          if (!val) return <span className="text-[#64748B] text-xs font-mono">—</span>;
          const d = new Date(val);
          return (
            <span className="font-mono text-[11px] text-[#334155]" title={val}>
              {isNaN(d.getTime())
                ? val
                : d.toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
            </span>
          );
        },
      },
      {
        headerName: 'Provenance',
        field: 'provenanceStatus',
        width: 125,
        sortable: true,
        filter: 'agTextColumnFilter',
        cellRenderer: (params: ICellRendererParams) => {
          const status = (params.value as string) || 'UNVERIFIED_UNAVAILABLE';
          if (status === 'VERIFIED') {
            return (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-emerald-50 text-[#059669] border border-emerald-200">
                VERIFIED
              </span>
            );
          }
          if (status === 'MISMATCH_DETECTED' || status === 'TAMPERED_PAYLOAD') {
            return (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-rose-50 text-rose-700 border border-rose-200">
                MISMATCH
              </span>
            );
          }
          return (
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]">
              UNVERIFIED
            </span>
          );
        },
      },
      {
        headerName: 'State',
        field: 'stateMachineStatus',
        width: 130,
        sortable: true,
        filter: 'agTextColumnFilter',
        cellRenderer: StatusBadgeRenderer,
      },
      {
        headerName: 'Evidence',
        field: 'verifiedRatioPct',
        width: 135,
        sortable: true,
        filter: 'agNumberColumnFilter',
        cellRenderer: EvidenceCompletenessRenderer,
      },
      {
        headerName: 'AI Advisory',
        field: 'aiRecommendation',
        width: 120,
        sortable: true,
        filter: 'agTextColumnFilter',
        cellRenderer: (params: ICellRendererParams) => {
          const rec = String(params.value ?? 'PENDING');
          let color = 'text-amber-700';
          if (rec === 'APPROVED' || rec === 'PASS') color = 'text-[#059669]';
          if (rec === 'REJECTED' || rec === 'FAIL') color = 'text-rose-600';
          return (
            <span
              className={`font-mono text-xs font-semibold ${color}`}
              title="AI Advisory Recommendation"
            >
              {rec}
            </span>
          );
        },
      },
      {
        headerName: 'Risk Level',
        field: 'riskSeverity',
        width: 125,
        sortable: true,
        filter: 'agTextColumnFilter',
        cellRenderer: RiskBadgeRenderer,
      },
      {
        headerName: 'Agreed Budget',
        field: 'agreedAmountCents',
        width: 120,
        sortable: true,
        filter: 'agNumberColumnFilter',
        cellRenderer: MonetaryCellRenderer,
      },
      {
        headerName: 'Permitted Cap',
        field: 'permittedAmountCents',
        width: 120,
        sortable: true,
        filter: 'agNumberColumnFilter',
        cellRenderer: MonetaryCellRenderer,
      },
      {
        headerName: 'Approved Payout',
        field: 'approvedAmountCents',
        width: 125,
        sortable: true,
        filter: 'agNumberColumnFilter',
        cellRenderer: (params: ICellRendererParams) => {
          const val = params.value;
          if (val === null || val === undefined) {
            return <span className="text-[#64748B] font-mono">—</span>;
          }
          return (
            <span className="font-mono text-xs font-semibold text-[#059669]">
              ₹{(Number(val) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          );
        },
      },
      {
        headerName: 'Payment Status',
        field: 'paymentStatus',
        width: 155,
        sortable: true,
        filter: 'agTextColumnFilter',
        cellRenderer: PaymentStatusRenderer,
      },
      {
        headerName: 'Audit Events',
        field: 'auditEventCount',
        width: 110,
        sortable: true,
        filter: 'agNumberColumnFilter',
        cellRenderer: (params: ICellRendererParams) => (
          <span className="font-mono text-xs text-[#334155]">{params.value} events</span>
        ),
      },
    ];
  }, [ExpandCellRenderer]);

  // Restore column state from localStorage
  const onGridReady = useCallback((params: GridReadyEvent<FinancialLedgerRow>) => {
    setGridApi(params.api);
    try {
      const savedState = localStorage.getItem(STORAGE_KEY_COL_STATE);
      if (savedState) {
        params.api.applyColumnState({
          state: JSON.parse(savedState),
          applyOrder: true,
        });
      }
    } catch {
      // Ignore localStorage parse error
    }
  }, []);

  // Save column state to localStorage
  const handleSaveLayout = useCallback(() => {
    if (!gridApi) return;
    const colState = gridApi.getColumnState();
    localStorage.setItem(STORAGE_KEY_COL_STATE, JSON.stringify(colState));
  }, [gridApi]);

  // Reset column state
  const handleResetLayout = useCallback(() => {
    if (!gridApi) return;
    localStorage.removeItem(STORAGE_KEY_COL_STATE);
    gridApi.resetColumnState();
  }, [gridApi]);

  // Auto-size all columns for optimal layout
  const handleAutoSizeColumns = useCallback(() => {
    if (!gridApi) return;
    gridApi.autoSizeAllColumns(false);
  }, [gridApi]);

  // Live Quick Filter Handler
  const handleQuickSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const query = e.target.value;
      setQuickSearchText(query);
      if (gridApi) {
        gridApi.setGridOption('quickFilterText', query);
      }
    },
    [gridApi]
  );

  // Export Sanitized CSV with CWE-1236 Mitigation
  const handleExportCsv = useCallback(() => {
    if (!gridApi) return;
    gridApi.exportDataAsCsv({
      fileName: `trustchain-milestone-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      columnKeys: [
        'milestoneTitle',
        'contractTitle',
        'developerId',
        'evidenceType',
        'submittedAtIso',
        'provenanceStatus',
        'stateMachineStatus',
        'verifiedRatioPct',
        'aiRecommendation',
        'riskSeverity',
        'agreedAmountCents',
        'permittedAmountCents',
        'approvedAmountCents',
        'paymentStatus',
        'auditEventCount',
      ],
      processCellCallback: (params) => {
        let val = params.value;
        if (params.column.getColId().includes('Cents') && val !== null && val !== undefined) {
          val = `$${(Number(val) / 100).toFixed(2)}`;
        }
        // Neutralize Excel/CSV Formula Injection (CWE-1236)
        if (typeof val === 'string' && /^[=+\-@\t\r]/.test(val)) {
          return `'${val}`;
        }
        return val;
      },
    });
  }, [gridApi]);

  // Row selection handler
  const onRowSelected = useCallback(
    (event: RowSelectedEvent<FinancialLedgerRow>) => {
      if (event.node.isSelected() && event.data) {
        onSelectMilestone(event.data.milestoneId);
      }
    },
    [onSelectMilestone]
  );

  return (
    <section
      id="milestone-intelligence-grid-section"
      className="bg-white border border-[#E2E8F0] rounded-2xl p-5 space-y-4 font-sans text-[#0F172A]"
    >
      {/* Grid Toolbar & Natural Language Filter */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-[6px] text-xs font-medium bg-[#F1F5F9] text-[#059669] border border-[#E2E8F0] font-mono">
                AG GRID LEDGER
              </span>
              <h2 className="text-base font-bold text-[#0F172A]">
                Milestone Investigation &amp; Settlement Intelligence Grid
              </h2>
            </div>
            <p className="text-xs text-[#475569] mt-0.5">
              Interactive multi-column sorting, safe filtering, column state persistence, and full-width Master/Detail evidence drilldown.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Text Filter */}
            <div className="relative">
              <input
                type="text"
                value={quickSearchText}
                onChange={handleQuickSearchChange}
                placeholder="Instant filter..."
                className="px-3 py-1.5 rounded-[8px] bg-[#F1F5F9] border border-[#E2E8F0] text-xs text-[#0F172A] placeholder-[#64748B] focus:outline-none focus:border-[#059669] w-36 sm:w-44 font-sans"
                title="Instant live filter across all columns"
              />
              {quickSearchText && (
                <button
                  type="button"
                  onClick={() => {
                    setQuickSearchText('');
                    if (gridApi) gridApi.setGridOption('quickFilterText', '');
                  }}
                  className="absolute right-2 top-1.5 text-[#64748B] hover:text-[#0F172A] text-xs font-bold"
                >
                  ✕
                </button>
              )}
            </div>

            <button
              onClick={handleAutoSizeColumns}
              className="px-3 py-1.5 rounded-[8px] bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] cursor-pointer"
              title="Automatically fit column widths to cell content"
            >
              Auto-fit
            </button>
            <button
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-[8px] bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] flex items-center gap-1.5 cursor-pointer"
              title="Export sanitized CSV excluding credentials and internal hashes (CWE-1236 guarded)"
            >
              <span>Export CSV</span>
            </button>
            <button
              onClick={handleSaveLayout}
              className="px-3 py-1.5 rounded-[8px] bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-xs font-medium text-[#0F172A] cursor-pointer"
              title="Save current column order and widths to browser storage"
            >
              Save Layout
            </button>
            <button
              onClick={handleResetLayout}
              className="px-2.5 py-1.5 rounded-[8px] bg-[#F1F5F9] hover:bg-[#E2E8F0] border border-[#E2E8F0] text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer"
              title="Reset column layout to default"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Priority 3: Safe Natural Language Query Filter Bar */}
        <NaturalLanguageFilterBar
          gridApi={gridApi}
          onResetFilters={() => {
            if (gridApi) gridApi.onFilterChanged();
          }}
        />
      </div>

      {/* Main AG Grid Container (Light Quartz Theme) */}
      <div
        className="ag-theme-quartz w-full rounded-xl overflow-hidden border border-[#E2E8F0]"
        style={{ height: '410px' }}
      >
        <AgGridReact<FinancialLedgerRow>
          ref={gridRef}
          theme="legacy"
          rowData={filteredRows}
          columnDefs={columnDefs}
          defaultColDef={{
            resizable: true,
            sortable: true,
            filter: true,
          }}
          rowSelection="single"
          onGridReady={onGridReady}
          onRowSelected={onRowSelected}
          rowHeight={48}
          headerHeight={40}
          animateRows={true}
          suppressCellFocus={false}
          enableCellTextSelection={true}
          pagination={true}
          paginationPageSize={10}
          paginationPageSizeSelector={[10, 20, 50]}
        />
      </div>

      {/* Inline Master/Detail Expanded Row Detail Panels (Community Full-Width Pattern) */}
      {expandedRowIds.size > 0 && (
        <div className="space-y-3 pt-2">
          {Array.from(expandedRowIds).map((mId) => {
            const rowData = ledgerRows.find((r) => r.milestoneId === mId);
            if (!rowData) return null;
            return (
              <div
                key={mId}
                className="rounded-lg overflow-hidden border border-indigo-800/80 shadow-lg"
              >
                <EvidenceDetailPanel
                  data={rowData}
                  token={token}
                  onOpenPassport={() => onOpenPassport(mId)}
                  onOpenDisputePack={() => onOpenDisputePack(mId)}
                  onOpenAiInspector={() => onOpenAiInspector(mId)}
                />
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
