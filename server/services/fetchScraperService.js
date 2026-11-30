import * as cheerio from "cheerio";
import dns from "node:dns/promises";
import net from "node:net";

// Free fallback scraper: downloads the page's HTML directly (no browser) and
// extracts the same SEO fields as the Browserbase scraper. Pages that only
// render their content with JavaScript will show little content this way.

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const TIMEOUT_MS = 20000;

// Block requests to private/internal addresses (basic SSRF protection)
function isPrivateIp(ip) {
    if (net.isIPv4(ip)) {
        const [a, b] = ip.split(".").map(Number);
        return a === 10 || a === 127 || a === 0 ||
            (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) ||
            (a === 192 && b === 168) ||
            (a === 100 && b >= 64 && b <= 127);
    }
    const v6 = ip.toLowerCase();
    if (v6.startsWith("::ffff:")) return isPrivateIp(v6.slice(7));
    return v6 === "::1" || v6 === "::" || v6.startsWith("fc") || v6.startsWith("fd") || v6.startsWith("fe80");
}

async function assertPublicUrl(rawUrl) {
    const u = new URL(rawUrl);
    if (!["http:", "https:"].includes(u.protocol)) throw new Error("Only http and https URLs are supported");
    const host = u.hostname.replace(/^\[|\]$/g, "");
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
        throw new Error("This address cannot be analyzed");
    }
    const addrs = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true })).map((a) => a.address);
    if (addrs.some(isPrivateIp)) throw new Error("This address cannot be analyzed");
}

async function readLimited(res) {
    const reader = res.body.getReader();
    const chunks = [];
    let total = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.length;
        if (total > MAX_BYTES) {
            await reader.cancel();
            break;
        }
        chunks.push(value);
    }
    return { text: Buffer.concat(chunks).toString("utf8"), bytes: Math.min(total, MAX_BYTES) };
}

export async function scrapeWithFetch(url) {
    try {
        // Follow redirects manually so every hop is checked
        let current = url;
        let res;
        const startTime = Date.now();
        for (let hop = 0; hop < 5; hop++) {
            await assertPublicUrl(current);
            res = await fetch(current, {
                redirect: "manual",
                signal: AbortSignal.timeout(TIMEOUT_MS),
                headers: {
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 RankPilotBot",
                    Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
                    "Accept-Language": "en-US,en;q=0.9",
                },
            });
            const location = res.headers.get("location");
            if (res.status >= 300 && res.status < 400 && location) {
                current = new URL(location, current).href;
                continue;
            }
            break;
        }

        const contentType = res.headers.get("content-type") || "";
        if (!/html|xml/i.test(contentType)) {
            throw new Error(`The URL did not return a web page (content type: ${contentType || "unknown"})`);
        }

        const { text: html, bytes } = await readLimited(res);
        const loadTime = Date.now() - startTime;
        const $ = cheerio.load(html);

        const getMeta = (name) =>
            $(`meta[name="${name}"]`).attr("content") || $(`meta[property="${name}"]`).attr("content") || "";

        const canonicalHref = $('link[rel="canonical"]').attr("href") || "";
        let canonical = "";
        try { canonical = canonicalHref ? new URL(canonicalHref, current).href : ""; } catch { /* invalid */ }

        const h1Texts = $("h1").map((_, el) => $(el).text().trim()).get();

        const pageHost = new URL(current).hostname;
        let internal = 0;
        let external = 0;
        const anchors = $("a[href]");
        anchors.each((_, el) => {
            const href = $(el).attr("href") || "";
            if (/^(mailto|tel|javascript):/i.test(href) || href.startsWith("#")) {
                if (href.startsWith("#")) internal++;
                return;
            }
            try {
                new URL(href, current).hostname === pageHost ? internal++ : external++;
            } catch { /* invalid link */ }
        });

        const images = $("img");
        const missingAlt = images.filter((_, el) => !($(el).attr("alt") || "").trim()).length;

        $("script, style, noscript, template, svg").remove();
        const bodyText = $("body").text().replace(/\s+/g, " ").trim();
        const wordCount = bodyText ? bodyText.split(" ").length : 0;

        console.log("[SCRAPER] Fetched page without browser:", current);

        return {
            success: true,
            data: {
                metaData: {
                    title: $("title").first().text().trim(),
                    description: getMeta("description"),
                    canonical,
                    robots: getMeta("robots"),
                    ogTitle: getMeta("og:title"),
                    ogDescription: getMeta("og:description"),
                    ogImage: getMeta("og:image"),
                    twitterCard: getMeta("twitter:card"),
                    viewport: getMeta("viewport"),
                    charset: $("meta[charset]").attr("charset") || "",
                },
                headings: {
                    h1: $("h1").length,
                    h2: $("h2").length,
                    h3: $("h3").length,
                    h4: $("h4").length,
                    h5: $("h5").length,
                    h6: $("h6").length,
                    h1Texts,
                },
                links: { internal, external, total: anchors.length },
                images: { total: images.length, missingAlt, withAlt: images.length - missingAlt },
                wordCount,
                pageSize: bytes,
                bodyText: bodyText.substring(0, 3000),
                loadTime,
                statusCode: res.status,
                url,
                source: "fetch",
            },
        };
    } catch (error) {
        const msg = error.name === "TimeoutError" ? "The website took too long to respond" : error.message;
        console.error("[SCRAPER] Fetch scrape failed:", msg);
        return { success: false, error: `Could not fetch the website: ${msg}` };
    }
}
