import { Suspense } from 'react';
import { DecisionGateClient } from '@/components/decision-gate/DecisionGateClient';

export default async function BriefDecisionsPage({
  params,
}: {
  params: Promise<{ briefId: string }>;
}) {
  const { briefId } = await params;
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#191919] p-8 text-xs text-[#9aa0a6]">Loading Decision Gate...</div>}>
      <DecisionGateClient briefId={decodeURIComponent(briefId)} />
    </Suspense>
  );
}
