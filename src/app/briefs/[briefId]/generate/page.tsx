import { PromptGenerateClient } from '@/components/decision-gate/PromptGenerateClient';

export default async function BriefGeneratePromptPage({
  params,
}: {
  params: Promise<{ briefId: string }>;
}) {
  const { briefId } = await params;
  return <PromptGenerateClient briefId={decodeURIComponent(briefId)} />;
}
