// SEO analysis via Groq (OpenAI-compatible Chat Completions, strict JSON-schema output).
// Docs: https://console.groq.com/docs/structured-outputs
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = process.env.GROQ_MODEL || "openai/gpt-oss-120b";

// SEO analysis response structure (plain JSON Schema)
const seoAnalysisSchema = {
    type: "object",
    properties: {
        overallScore: { type: "integer" },
        categories: {
            type: "object",
            properties: {
                seo: { type: "integer" },
                performance: { type: "integer" },
                accessibility: { type: "integer" },
                bestPractices: { type: "integer" },
            },
            required: ["seo", "performance", "accessibility", "bestPractices"],
            additionalProperties: false,
        },
        keywords: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    word: { type: "string" },
                    count: { type: "integer" },
                    density: { type: "number" },
                },
                required: ["word", "count", "density"],
                additionalProperties: false,
            },
        },
        issues: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    severity: { type: "string", enum: ["critical", "warning", "info"] },
                    category: { type: "string" },
                    message: { type: "string" },
                    recommendation: { type: "string" },
                },
                required: ["severity", "category", "message", "recommendation"],
                additionalProperties: false,
            },
        },
    },
    required: ["overallScore", "categories", "keywords", "issues"],
    additionalProperties: false,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Temporary errors worth retrying (rate limits, overload, timeouts, network)
const isRetryableError = (error) => {
    const status = Number(error?.status);
    return [408, 429, 500, 502, 503, 504].includes(status) ||
        error?.name === "TimeoutError" ||
        /fetch failed|ECONNRESET|ETIMEDOUT|overloaded/i.test(error?.message || "");
};

async function callGroq(prompt) {
    const res = await fetch(GROQ_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
            model: GROQ_MODEL,
            messages: [{ role: "user", content: prompt }],
            response_format: {
                type: "json_schema",
                json_schema: {
                    name: "seo_analysis",
                    strict: true,
                    schema: seoAnalysisSchema,
                },
            },
        }),
        signal: AbortSignal.timeout(120000),
    });

    if (!res.ok) {
        const detail = await res.text().catch(() => "");
        const error = new Error(`Groq API ${res.status}: ${detail.slice(0, 500)}`);
        error.status = res.status;
        throw error;
    }

    const body = await res.json();
    const text = body?.choices?.[0]?.message?.content;
    if (!text) throw new Error("Groq returned an empty response");
    return JSON.parse(text);
}

export async function analyzeSeoData(scrapedData) {
    try {
        if (!process.env.GROQ_API_KEY) {
            throw new Error("GROQ_API_KEY environment variable is not set");
        }

        const prompt = `You are an expert SEO analyst. Analyze the following website data and provide a comprehensive SEO audit.

Website URL: ${scrapedData.url}
Load Time: ${scrapedData.loadTime}ms
Status Code: ${scrapedData.statusCode}
Page Size: ${Math.round(scrapedData.pageSize / 1024)}KB
Word Count: ${scrapedData.wordCount}

META DATA:
- Title: "${scrapedData.metaData.title}" (${scrapedData.metaData.title.length} chars)
- Description: "${scrapedData.metaData.description}" (${scrapedData.metaData.description.length} chars)
- Canonical: "${scrapedData.metaData.canonical}"
- Robots: "${scrapedData.metaData.robots}"
- OG Title: "${scrapedData.metaData.ogTitle}"
- OG Description: "${scrapedData.metaData.ogDescription}"
- OG Image: "${scrapedData.metaData.ogImage}"
- Twitter Card: "${scrapedData.metaData.twitterCard}"
- Viewport: "${scrapedData.metaData.viewport}"
- Charset: "${scrapedData.metaData.charset}"

HEADINGS:
- H1: ${scrapedData.headings.h1} (texts: ${JSON.stringify(scrapedData.headings.h1Texts)})
- H2: ${scrapedData.headings.h2}
- H3: ${scrapedData.headings.h3}
- H4: ${scrapedData.headings.h4}
- H5: ${scrapedData.headings.h5}
- H6: ${scrapedData.headings.h6}

LINKS:
- Internal: ${scrapedData.links.internal}
- External: ${scrapedData.links.external}
- Total: ${scrapedData.links.total}

IMAGES:
- Total: ${scrapedData.images.total}
- Missing Alt Text: ${scrapedData.images.missingAlt}
- With Alt Text: ${scrapedData.images.withAlt}

PAGE CONTENT (first 3000 chars):
${scrapedData.bodyText}

Scoring guidelines:
- Title: 50-60 chars optimal, must exist
- Description: 150-160 chars optimal, must exist
- H1: exactly 1 is ideal
- Images: all should have alt text
- Load time: <3s good, <5s ok, >5s poor
- Page size: <3MB good
- Must have viewport meta, charset, canonical
- OG tags and Twitter cards are important
- Internal linking is good for SEO
- Word count: >300 words for content pages
- Check heading hierarchy

Severity levels must be exactly one of: "critical", "warning", or "info".
Provide 5-15 issues sorted by severity (critical first). Be specific and actionable with recommendations.
Extract top 10 keywords by frequency from the page content.`;

        // Maximum 4 attempts (1 original + 3 retries)
        const maxAttempts = 4;

        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                console.log(`Groq analysis attempt ${attempt}/${maxAttempts} (${GROQ_MODEL})`);
                const analysis = await callGroq(prompt);
                console.log("Groq SEO analysis completed successfully");
                return { success: true, data: analysis };
            } catch (error) {
                console.error(`Groq attempt ${attempt} failed:`, error.message);

                if (!isRetryableError(error) || attempt === maxAttempts) {
                    throw error;
                }

                // Exponential backoff with random jitter
                const delay = Math.min(1500 * Math.pow(2, attempt - 1) + Math.random() * 1000, 15000);
                console.log(`Groq temporarily unavailable. Retrying in ${Math.round(delay)}ms...`);
                await sleep(delay);
            }
        }
    } catch (error) {
        console.error("Groq analysis error:", error.message);
        return { success: false, error: error.message };
    }
}
