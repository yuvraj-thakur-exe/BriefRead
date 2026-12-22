import type { Metadata } from 'next';
import { PoliciesContent } from '@/components/policies/PoliciesContent';

export const metadata: Metadata = {
  title: 'Policies & Privacy — BriefReady',
  description:
    'Terms of service, privacy guarantees, storage transparency, AI usage rules, and acceptable use policy for BriefReady.',
};

export default function PoliciesPage() {
  return <PoliciesContent />;
}
