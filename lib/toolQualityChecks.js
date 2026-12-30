/**
 * Automated quality, bot/spam email, NSFW, URL, and duplicate checks
 * for WhichAI tool submissions and admin moderation.
 */

const DISPOSABLE_DOMAINS = new Set([
    "mailinator.com",
    "tempmail.com",
    "10minutemail.com",
    "trashmail.com",
    "guerrillamail.com",
    "sharklasers.com",
    "dispostable.com",
    "yopmail.com",
    "getnada.com",
    "crazymailing.com",
    "fakeinbox.com",
    "temp-mail.org",
    "throwawaymail.com",
    "maildrop.cc",
    "getairmail.com",
    "disposable.com",
    "spamgourmet.com",
    "byom.de",
    "burnermail.io",
    "mailnesia.com",
    "mytemp.email",
    "fake.com",
    "example.com",
    "test.com",
    // Observed AI-agent / automated submission inbox domains
    "agentmail.to",
    "mail.grokbot.com",
    "grokbot.com",
    "agent.qq.com",
    "inbox.8ake.com",
]);

const FREE_EMAIL_PROVIDERS = new Set([
    "gmail.com",
    "outlook.com",
    "hotmail.com",
    "yahoo.com",
    "icloud.com",
    "proton.me",
    "protonmail.com",
    "qq.com",
    "163.com",
    "126.com",
    "live.com",
    "me.com",
    "yandex.com",
    "foxmail.com",
]);

const SYSTEM_BOT_PREFIXES = [
    "noreply",
    "no-reply",
    "donotreply",
    "do-not-reply",
    "postmaster",
    "mailer-daemon",
    "daemon",
    "bounce",
    "bot",
    "crawler",
    "spider",
    "scraper",
    "testbot",
    "automail",
];

// Directory-submission-bot or spoofed local-parts observed in spam waves
const DIRECTORY_BOT_LOCALS = new Set([
    "whichai",
    "sheikhtabarak",
    "directories",
    "directory",
    "submit",
    "linksmith",
    "promotion",
    "signups",
]);

const ROLE_PREFIXES = new Set([
    "info",
    "sales",
    "support",
    "billing",
    "admin",
    "administrator",
    "contact",
    "jobs",
    "careers",
    "marketing",
    "help",
    "office",
    "service",
    "seo",
    "outreach",
    "gtm",
    "social",
    "profiles",
    "connect",
    "hello",
    "hi",
    "team",
    "mail",
    "listings",
]);

const HIGH_RISK_TLDS = new Set([
    "xyz", "top", "click", "link", "loan", "work", "gq", "cf", "ml", "tk",
    "site", "fun", "icu", "buzz", "bid", "vip", "asia", "store", "run",
]);

const NSFW_SPAM_REGEX =
    /\b(nsfw|undress|nudify|nude|deepnude|deepfakeporn|porn|hentai|xxx|clothoff|escort|casino|betting|crypto\s*drainer|hack\s*instagram)\b/i;

const BOT_UTM_REGEX =
    /(utm_medium=directories-bot|campaign=backlink|utm_source=https?%3a|utm_source=https?:)/i;

const PARKED_TITLE_REGEX =
    /(domain\s*(is\s*)?(for\s*sale|parked|expired)|godaddy|namecheap\s*parking|buy\s*this\s*domain|404\s*not\s*found|suspended|coming\s*soon|default\s*web\s*site)/i;

function calculateEntropy(str) {
    if (!str) return 0;
    const freqs = {};
    for (const ch of str) freqs[ch] = (freqs[ch] || 0) + 1;
    let entropy = 0;
    for (const k in freqs) {
        const p = freqs[k] / str.length;
        entropy -= p * Math.log2(p);
    }
    return entropy;
}

export function extractHost(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return "";
    const trimmed = rawUrl.trim();
    if (!trimmed) return "";
    try {
        const u = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
        return u.hostname.toLowerCase().replace(/^www\./, "");
    } catch {
        return "";
    }
}

export function normalizeToolUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return "";
    const trimmed = rawUrl.trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return `https://${trimmed}`;
}

export function isOwnerEmail(email) {
    return String(email || "").trim().toLowerCase() === "admin@sheikhtabarak.me";
}

export function isPrivateOrUnsafeHost(host) {
    if (!host) return true;
    const h = host.toLowerCase();
    if (
        h === "localhost" ||
        h.endsWith(".local") ||
        h.endsWith(".internal") ||
        /^127\./.test(h) ||
        /^10\./.test(h) ||
        /^192\.168\./.test(h) ||
        /^169\.254\./.test(h) ||
        /^0\./.test(h) ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
        h === "::1" ||
        h.startsWith("[")
    ) {
        return true;
    }
    return false;
}

/**
 * Evaluate submitter email trustworthiness.
 */
export function evaluateSubmitterEmail(email, toolUrl = "", submissionCount = 1) {
    const clean = String(email || "").trim().toLowerCase();
    const flags = [];
    let score = 100;

    if (!clean) {
        return {
            email: "",
            trust: "missing",
            isLikelyBot: true,
            isDisposable: false,
            domainMatch: false,
            score: 0,
            flags: ["Missing submitter email"],
        };
    }

    if (isOwnerEmail(clean)) {
        return {
            email: clean,
            trust: "owner",
            isLikelyBot: false,
            isDisposable: false,
            domainMatch: true,
            score: 100,
            flags: ["Site owner submission"],
        };
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    if (!emailRegex.test(clean) || clean.includes("..")) {
        return {
            email: clean,
            trust: "invalid",
            isLikelyBot: true,
            isDisposable: false,
            domainMatch: false,
            score: 0,
            flags: ["Malformed email syntax"],
        };
    }

    const [local, domain] = clean.split("@");
    const tld = domain.split(".").pop();
    const toolHost = extractHost(toolUrl);
    const isFree = FREE_EMAIL_PROVIDERS.has(domain);
    const domainMatch =
        !isFree &&
        Boolean(toolHost) &&
        (toolHost === domain || toolHost.endsWith(`.${domain}`) || domain.endsWith(`.${toolHost}`));

    let isDisposable = false;
    let isLikelyBot = false;

    if (
        DISPOSABLE_DOMAINS.has(domain) ||
        /grokbot|agentmail|tempmail|mailinator|guerrillamail|yopmail/i.test(domain)
    ) {
        isDisposable = true;
        isLikelyBot = true;
        score -= 85;
        flags.push(`Disposable or AI-agent inbox (${domain})`);
    }

    if (SYSTEM_BOT_PREFIXES.some((p) => local === p || local.startsWith(`${p}.`) || local.startsWith(`${p}_`) || local.startsWith(`${p}-`))) {
        isLikelyBot = true;
        score -= 70;
        flags.push(`Automated sender prefix (${local})`);
    } else if (DIRECTORY_BOT_LOCALS.has(local) || /whichai|sheikhtabarak/i.test(local)) {
        isLikelyBot = true;
        score -= 55;
        flags.push(`Directory-bot / spoofed alias (${local}@)`);
    } else if (ROLE_PREFIXES.has(local)) {
        score -= 15;
        flags.push(`Role-based email (${local}@)`);
    }

    if (HIGH_RISK_TLDS.has(tld)) {
        score -= 25;
        flags.push(`Low-reputation TLD (.${tld})`);
    }

    const entropy = calculateEntropy(local);
    if (
        (entropy > 3.7 && local.length > 10 && !local.includes(".")) ||
        /^[a-f0-9]{12,}$/i.test(local) ||
        /\d{6,}$/.test(local)
    ) {
        isLikelyBot = true;
        score -= 40;
        flags.push("High-entropy / generated email handle");
    }

    if (submissionCount >= 8) {
        isLikelyBot = true;
        score -= 45;
        flags.push(`High-volume burst submitter (${submissionCount} pending)`);
    } else if (submissionCount >= 4) {
        score -= 20;
        flags.push(`Repeat bulk submitter (${submissionCount} pending)`);
    }

    if (domainMatch && !isDisposable && !isLikelyBot) {
        score = Math.min(100, score + 10);
    }

    const finalScore = Math.max(0, Math.min(100, score));
    let trust = "human";
    if (isDisposable || isLikelyBot || finalScore < 40) {
        trust = "bot_or_risky";
    } else if (finalScore < 70) {
        trust = "review";
    } else if (domainMatch) {
        trust = "verified_domain";
    }

    return {
        email: clean,
        trust,
        isLikelyBot,
        isDisposable,
        domainMatch,
        score: finalScore,
        flags,
    };
}

/**
 * Evaluate full tool quality (email + URL + content + NSFW/spam).
 * Safe to call synchronously on every serialized tool with zero network I/O.
 */
export function evaluateToolQuality(tool, options = {}) {
    const emailCount = options.submitterPendingCount || 1;
    const emailResult = evaluateSubmitterEmail(tool?.posted_by_email, tool?.link, emailCount);
    const flags = [...emailResult.flags];
    let score = emailResult.score;

    const name = String(tool?.name || "").trim();
    const desc = String(tool?.description || "").trim();
    const longDesc = String(tool?.longDescription || "").trim();
    const link = String(tool?.link || "").trim();
    const host = extractHost(link);
    const textAll = `${name} ${desc} ${longDesc} ${(Array.isArray(tool?.tags) ? tool.tags : []).join(" ")}`;

    let isNsfwOrSpam = false;

    if (!host || !host.includes(".") || isPrivateOrUnsafeHost(host)) {
        score -= 60;
        flags.push("Missing, invalid, or unsafe website URL");
    } else {
        const hostTld = host.split(".").pop();
        if (HIGH_RISK_TLDS.has(hostTld) && !emailResult.flags.some((f) => f.includes(`.${hostTld}`))) {
            score -= 20;
            flags.push(`Low-reputation website TLD (.${hostTld})`);
        }
    }

    if (link.startsWith("http://")) {
        score -= 20;
        flags.push("Insecure HTTP URL (no HTTPS)");
    }

    if (BOT_UTM_REGEX.test(link)) {
        score -= 40;
        flags.push("Automated directory-bot or backlink-spam UTM tag");
    }

    if (NSFW_SPAM_REGEX.test(textAll)) {
        isNsfwOrSpam = true;
        score -= 90;
        flags.push("NSFW / adult / prohibited keyword detected");
    }

    if (desc.length < 30 && !isOwnerEmail(tool?.posted_by_email)) {
        score -= 20;
        flags.push("Short or thin description (< 30 chars)");
    }

    if (options.isDuplicateHost) {
        score -= 50;
        flags.push("Duplicate website already approved");
    }

    // Quality bonuses for well-documented tools
    if (!isNsfwOrSpam && !emailResult.isLikelyBot) {
        if (desc.length >= 60 && longDesc.length >= 100) score = Math.min(100, score + 5);
        if (Array.isArray(tool?.features) && tool.features.length >= 2) score = Math.min(100, score + 5);
    }

    const finalScore = Math.max(0, Math.min(100, score));
    const isLikelyBot = emailResult.isLikelyBot || BOT_UTM_REGEX.test(link);

    let qualityTier = "review";
    let recommendation = "review";
    if (isNsfwOrSpam || isLikelyBot || emailResult.trust === "missing" || emailResult.trust === "invalid" || finalScore < 45) {
        qualityTier = "flagged";
        recommendation = "reject";
    } else if (finalScore >= 75 && !options.isDuplicateHost && host && !isPrivateOrUnsafeHost(host)) {
        qualityTier = "verified_human";
        recommendation = "publish";
    }

    return {
        qualityScore: finalScore,
        qualityTier,
        recommendation,
        isLikelyBot,
        isNsfwOrSpam,
        emailDomainMatch: emailResult.domainMatch,
        emailTrust: emailResult.trust,
        qualityFlags: flags,
    };
}

/**
 * Live HTTP stability & metadata check for a tool URL (SSRF-safe, 8s timeout).
 */
export async function checkToolUrlStability(rawUrl, timeoutMs = 8000) {
    const normalized = normalizeToolUrl(rawUrl);
    const host = extractHost(normalized);

    if (!normalized || !host || isPrivateOrUnsafeHost(host)) {
        return {
            ok: false,
            url: normalized,
            statusCode: 0,
            isHttps: false,
            isParked: false,
            title: "",
            finalUrl: normalized,
            latencyMs: 0,
            error: "Invalid or unsafe URL",
        };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const start = Date.now();

    try {
        const res = await fetch(normalized, {
            method: "GET",
            redirect: "follow",
            signal: controller.signal,
            headers: {
                "User-Agent": "WhichAI-Directory-Checker/2.0 (+https://whichai.sheikhtabarak.me)",
                Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
            },
        });
        const latencyMs = Date.now() - start;
        const finalUrl = res.url || normalized;
        const isHttps = finalUrl.startsWith("https://");

        let title = "";
        let isParked = false;
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (ct.includes("text/html")) {
            const text = (await res.text()).slice(0, 12000);
            const m = text.match(/<title[^>]*>([^<]{1,200})<\/title>/i);
            title = m ? m[1].replace(/\s+/g, " ").trim() : "";
            isParked = PARKED_TITLE_REGEX.test(title);
        }

        const ok = res.status >= 200 && res.status < 400 && !isParked;
        return {
            ok,
            url: normalized,
            finalUrl,
            statusCode: res.status,
            isHttps,
            isParked,
            title,
            latencyMs,
            error: ok ? null : isParked ? "Appears parked or unavailable" : `HTTP ${res.status}`,
        };
    } catch (err) {
        return {
            ok: false,
            url: normalized,
            finalUrl: normalized,
            statusCode: 0,
            isHttps: normalized.startsWith("https://"),
            isParked: false,
            title: "",
            latencyMs: Date.now() - start,
            error: err?.name === "AbortError" ? "Request timed out" : err?.message || "Connection failed",
        };
    } finally {
        clearTimeout(timer);
    }
}
