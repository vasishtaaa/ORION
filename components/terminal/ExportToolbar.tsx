'use client';
import React, { useState } from 'react';
import { VortexSnapshot } from '@/lib/types';
import { exportCandlesToCSV, exportSnapshotToJSON, triggerPrintSummaryReport } from '@/lib/export';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { FileSpreadsheet, FileJson, Printer, Share2 } from 'lucide-react';

interface ExportToolbarProps {
  snapshot: VortexSnapshot;
}

export function ExportToolbar({ snapshot }: ExportToolbarProps) {
  const { success } = useToast();
  const [modalOpen, setModalOpen] = useState(false);

  const handleExportCSV = () => {
    exportCandlesToCSV(snapshot);
    success(`Exported ${snapshot.ticker} tick and candle history to CSV`);
  };

  const handleExportJSON = () => {
    exportSnapshotToJSON(snapshot);
    success(`Exported ${snapshot.ticker} telemetry snapshot to JSON`);
  };

  const handlePrint = () => {
    triggerPrintSummaryReport();
  };

  return (
    <>
      <div className="flex items-center min-w-0 max-w-full gap-2 flex-wrap">
        <Button
          variant="secondary"
          size="sm"
          onClick={handleExportCSV}
          leftIcon={<FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />}
        >
          Export CSV
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={handleExportJSON}
          leftIcon={<FileJson className="w-3.5 h-3.5 text-cyan-400" />}
        >
          Export JSON
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={handlePrint}
          leftIcon={<Printer className="w-3.5 h-3.5 text-amber-400" />}
        >
          PDF Report
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setModalOpen(true)}
          leftIcon={<Share2 className="w-3.5 h-3.5" />}
        >
          Snapshot Preview
        </Button>
      </div>

      {/* Snapshot Preview Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Telemetry Snapshot: ${snapshot.ticker}`}
        description="Raw JSON telemetry snapshot (simulated when offline)"
      >
        <div className="max-h-80 overflow-auto p-3 rounded-xl bg-[var(--surface-muted)] border border-[var(--line)] font-mono text-[11px] text-[var(--success)]">
          <pre className="whitespace-pre-wrap break-words">{JSON.stringify(snapshot, null, 2)}</pre>
        </div>
      </Modal>
    </>
  );
}
