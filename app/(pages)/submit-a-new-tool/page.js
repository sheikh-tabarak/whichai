import { metadataFor } from '@/lib/seo.mjs';
import React from 'react'
import AddNewTool from '@/app/components/AddNewTool';

export const metadata = metadataFor('/submit-a-new-tool', 'Submit an AI tool', 'List your AI software for review. Describe its features, pricing, supported platforms, integrations and use cases.', { noindex: false });

export default function NewToolPage() {
  return (
    <AddNewTool />
  )
}