import { metadataFor } from '@/lib/seo.mjs';
import React, { Suspense } from 'react'
import Search from '@/app/components/Search';

export const metadata = metadataFor('/search', 'Search AI tools', 'Search the Which AI directory by task, feature or tool name.', { noindex: true });

const SearchPage = () => {
  return (
    <Suspense>
      <Search />
    </Suspense>
  )
}

export default SearchPage