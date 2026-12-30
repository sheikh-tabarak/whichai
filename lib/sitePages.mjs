export const supportEmail = 'tabarak@devinsol.com';
export const feeNotice = 'The $1 submission fee is non-refundable once paid, including if your listing is rejected, except where applicable law requires otherwise.';
export const reviewNotice = 'We review completed submissions within 24 hours to decide whether to publish them. Publication is not guaranteed.';

export const pages = {
    faq: {
        title: 'Frequently asked questions',
        description: 'Learn how to find AI tools, compare prices, interpret recommendations and request changes to a listing on Which AI.',
        sections: [
            ['How do I find a tool for a task?', 'Describe your task on the homepage. Choose a more specific goal or skip that question, then pick a budget. The finder returns up to four matches. Browse all tools carries your answers and budget into the full results.'],
            ['How are recommendations selected?', 'The finder scores matches across names, descriptions, tags, features and supported capabilities. Your follow-up answer changes the ranking. When available, Google Gemini suggests related search terms. Only approved listings can appear. A match does not mean the product has been independently tested.'],
            ['Can I search without using Gemini?', 'Yes. Choose Search by keyword instead or use the tools directory. Standard keyword and filter searches do not call Gemini.'],
            ['What does free or freemium mean?', 'Free only selects tools listed as free. Free or freemium also includes tools with a free tier and paid options. Usage limits, trials and renewal terms vary. Check the provider’s current pricing before signing up.'],
            ['Why are some tools missing from a filter?', 'Older listings may lack platform or integration details. A filter only includes tools with a recorded match. Selecting multiple choices in one group accepts any of them. Selections across different groups must all match.'],
            ['Does payment guarantee publication?', feeNotice + ' ' + reviewNotice],
            ['How can I correct a listing?', 'Send the tool page URL, the correction and a public source through the contact page. To add a new product, use the submission form.'],
        ],
    },
    'submission-guidelines': {
        title: 'Submission guidelines',
        description: 'What to include in a Which AI listing, how categories work and what happens during review.',
        sections: [
            ['Before you submit', 'Use the official product URL, a working contact email and a display name you are comfortable publishing. Check for an existing listing first. Send corrections through Contact instead of submitting duplicates.'],
            ['Write a useful description', 'Explain who the product helps, what the user provides, and what the tool produces. Give a concrete example, identify any usage limits, and distinguish features available today from plans. Avoid unverifiable rankings or performance claims.'],
            ['Choose relevant filters', 'Select the main category first. Add other categories only when they describe a real use of the product. Choose its pricing model, platforms, integrations and inputs or outputs. Leave optional choices blank when unsure.'],
            ['What happens next?', reviewNotice + ' Automated checks help flag spam and prohibited content. We may request corrections or schedule an approved listing for later publication.'],
            ['What can cause rejection?', 'Misleading claims, copied material without permission, impersonation, spam, unsafe downloads, explicit content and unrelated links can lead to rejection. Submit only material you are entitled to share.'],
        ],
    },
    'privacy-policy': {
        title: 'Privacy policy',
        description: 'How Which AI handles searches, Gemini requests, listing submissions, external images and payment records, and how to make privacy requests.',
        sections: [
            ['Who handles your information?', 'Which AI is a directory created by Muhammad Tabarak and published by SMT Digital Tech. Email tabarak@devinsol.com for privacy questions, corrections and removal requests.'],
            ['Browsing and search', 'The website receives requests including an IP address, browser information and the requested URL. Hosting providers may record this information in access or error logs. Search terms, filters, finder answers and related terms can appear in URLs, browser history, logs and shared links. Check a link before sharing it.'],
            ['AI-assisted recommendations', 'When you choose a budget, the finder sends your task, refinement and budget to our server. If configured, Google Gemini receives the task and refinement to identify related terms. The directory applies the budget locally. Avoid sharing personal, confidential or sensitive information. For a search without Gemini, use keyword search.'],
            ['Submitting a tool', 'We use the submitted details, contact email, review history and quality checks to process listings and detect abuse. Your display name, product description, website and listing attributes can be public and indexed by search engines. The submitter email is for administration. Do not put private information in public fields.'],
            ['Wallet and payment data', 'If a fee applies, verification uses the network, token, amount, transaction hash and wallet address. Providers that process blockchain queries may receive transaction identifiers. Blockchain records are publicly accessible and outside our control. Never send a private key or recovery phrase.'],
            ['External services and cookies', 'The site may load logos from Logo.dev and icons from provider websites. Those services receive browser requests, including IP and referrer information. Sharing links, wallets and external tools have their own privacy practices. The directory uses URL parameters for filter state. Hosting and external services may use cookies or similar technologies.'],
            ['Retention and transfers', 'Listing records can remain while the listing is active. Review and payment records may be needed for abuse prevention, disputes or recordkeeping. The site has no automatic deletion schedule. Providers may process information outside your country. Contact us to ask about a specific record or request removal.'],
            ['Your choices', 'Depending on your location, you may be entitled to access, correct, delete or restrict use of information, object to processing or contact a privacy authority. Identify the listing or request and use the contact page. We may need to verify ownership before acting. Copies held by independent search engines or public blockchains may remain.'],
        ],
    },
    'terms-and-conditions': {
        title: 'Terms and conditions',
        description: 'Conditions for using Which AI, submitting listings, sharing content and following recommendations to third-party tools.',
        sections: [
            ['Using Which AI', 'These terms cover browsing the directory, using its finder and submitting listings. Use the service only if you can agree to these terms. If you submit on behalf of an organization, you must have authority to do so.'],
            ['Acceptable use', 'Do not impersonate others, submit false information, distribute harmful content, interfere with the service, bypass access controls or use automated requests that disrupt availability. We may restrict abusive activity or remove affected listings.'],
            ['Rights in your submission', 'You retain your rights in submitted material. By submitting, you give Which AI non-exclusive permission to store, format, edit for clarity and display the listing, including in directory search and share previews. You must have permission to provide any names, images and text you submit.'],
            ['Review and payment', feeNotice + ' ' + reviewNotice + ' We may correct, schedule or remove a listing. Payment does not guarantee traffic, placement or search ranking. Read Payments and refunds before sending funds.'],
            ['Recommendations and other websites', 'Results are informational and may be incomplete, inaccurate or out of date. Featured placement and verification labels do not guarantee security or suitability. Check provider terms, pricing, permissions and data practices yourself. Purchases from a listed provider are between you and that provider.'],
            ['Availability and responsibility', 'The directory may change or be unavailable. Use your own judgment before relying on a listing or AI-generated suggestion. To the extent permitted by law, we do not guarantee uninterrupted access, particular results or the performance of external products. Nothing here limits rights or remedies that cannot legally be excluded.'],
            ['Changes and questions', 'Updated terms will appear here. Review them before making another submission. For questions, disputes, rights complaints or removal requests, use the contact page and include the relevant listing URL.'],
        ],
    },
    'payments-and-refunds': {
        title: 'Payments and refunds',
        description: 'Check listing fees, wallet safety, transaction verification and how to request a payment review for a Which AI submission.',
        sections: [
            ['When is payment required?', 'Browsing is free. ' + feeNotice + ' Confirm the amount, token and network in the submission form. If payment details are missing or unclear, contact us before sending funds.'],
            ['Before sending funds', 'Check the exact address, network, token and amount shown in the form. Wallet or network fees may be separate. Sending to the wrong address or network may make recovery impossible. Never share your private key or seed phrase.'],
            ['What does the fee cover?', reviewNotice + ' The fee covers review only. It does not buy a featured position, a subscription to another tool or a specific search ranking. Keep your transaction hash.'],
            ['Payment failed or charged twice?', 'Do not repeat the transfer while its status is unclear. Contact us privately with the tool URL, transaction hash, network, amount and approximate time. Explain whether verification failed, the transfer was duplicated or another issue occurred.'],
            ['Can I get a refund if my listing is declined?', feeNotice + ' Contact us about duplicate or unrecognized payments. Purchases from a listed tool are handled by that provider.'],
        ],
    },
    contact: {
        title: 'Contact Which AI',
        description: 'Reach the creator of Which AI about listing corrections, privacy requests, payment issues, accessibility or intellectual property concerns.',
        sections: [
            ['Listing updates and removal', 'Include the Which AI listing URL, what needs to change and a link to the official source. If you represent the product, explain your role.'],
            ['Privacy and copyright', 'Identify the information or work at issue, where it appears and the action you are requesting. Contact the creator privately. Do not post personal documents, credentials or payment details in public comments.'],
            ['Technical and accessibility support', 'Describe the page, device, browser and steps that led to the problem. Remove sensitive details from screenshots. For payment help, consult Payments and refunds first.'],
        ],
    },
};
