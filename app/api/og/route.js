import sharp from 'sharp';

export const runtime = 'nodejs';

function escapeText(text) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function lines(value) {
    const text = value.replace(/[\x00-\x1f]/g, ' ').trim().replace(/\s+/g, ' ').slice(0, 80);
    if (text.length <= 24) return [text];
    const space = text.lastIndexOf(' ', 24);
    const cut = space > 9 ? space : 24;
    const rest = text.slice(cut).trim();
    return [text.slice(0, cut), rest.length > 24 ? rest.slice(0, 23) + '…' : rest];
}

export async function GET(request) {
    const params = new URL(request.url).searchParams;
    const title = lines(params.get('title') || 'Which AI');
    const subtitle = (params.get('subtitle') || 'AI tools directory').replace(/[\x00-\x1f]/g, ' ').slice(0, 52);
    const graphic = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
        <rect width="1200" height="630" fill="#050e24"/>
        <g stroke="#487fde" stroke-width="2" fill="none" opacity=".55">
            ${Array.from({length: 30}, (_, i) => `<path d="M 760 630 Q ${900+i*12} ${500-i*12} 1220 ${40+i*18}"/>`).join('')}
        </g>
        <g font-family="sans-serif" fill="#f3f6ff" font-weight="bold">
            <text x="78" y="106" font-size="44">Which <tspan fill="#83aeff">AI</tspan></text>
            ${title.map((line, i) => `<text x="78" y="${title.length === 1 ? 320 : 272 + 86*i}" font-size="${line.length > 18 ? 58 : 74}">${escapeText(line)}</text>`).join('')}
            <text x="80" y="465" font-size="30" fill="#adcaff">${escapeText(subtitle)}</text>
        </g>
    </svg>`;
    const png = await sharp(Buffer.from(graphic)).png().toBuffer();
    return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' } });
}
