import { PromptResultClient } from '@/components/decision-gate/PromptResultClient';

export default async function BriefPromptResultPage({
  params,
}: {
  params: Promise<{ briefId: string }>;
}) {
  const { briefId } = await params;
  return <PromptResultClient briefId={decodeURIComponent(briefId)} />;
}
