import { KeyPoolCmsClient } from '@/components/cms/KeyPoolCmsClient';

export const metadata = {
  title: 'BriefReady — Private API Key Vault CMS',
  robots: { index: false, follow: false },
};

export default function CmsPage() {
  return <KeyPoolCmsClient />;
}
