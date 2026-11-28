import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeftIcon, ChartNoAxesColumnIcon, CreditCardIcon, Loader2, LockIcon, CheckCircle } from "lucide-react";
import toast from "react-hot-toast";
import { useApp } from "../context/AppContext";

// DEMO checkout (test mode). No payment provider is called and no money moves.
// The full card number never leaves the browser: only brand + last 4 are sent.

const PRICE = 19;
const FEATURES = ["Unlimited analyses", "Priority processing", "Competitor analysis", "Historical tracking"];

type Brand = "visa" | "mastercard" | "amex" | "discover" | "card";

const TEST_CARDS: Record<string, string> = {
    "4000000000000002": "Your card was declined.",
    "4000000000009995": "Your card has insufficient funds.",
    "4000000000000069": "Your card has expired.",
};

function detectBrand(digits: string): Brand {
    if (/^4/.test(digits)) return "visa";
    if (/^(5[1-5]|2[2-7])/.test(digits)) return "mastercard";
    if (/^3[47]/.test(digits)) return "amex";
    if (/^(6011|65)/.test(digits)) return "discover";
    return "card";
}

function luhnValid(digits: string) {
    let sum = 0;
    let dbl = false;
    for (let i = digits.length - 1; i >= 0; i--) {
        let d = Number(digits[i]);
        if (dbl) { d *= 2; if (d > 9) d -= 9; }
        sum += d;
        dbl = !dbl;
    }
    return digits.length >= 13 && sum % 10 === 0;
}

function formatCard(digits: string, brand: Brand) {
    if (brand === "amex") {
        return [digits.slice(0, 4), digits.slice(4, 10), digits.slice(10, 15)].filter(Boolean).join(" ");
    }
    return digits.match(/.{1,4}/g)?.join(" ") ?? "";
}

const BRAND_LABEL: Record<Brand, string> = { visa: "VISA", mastercard: "MC", amex: "AMEX", discover: "DISC", card: "" };

const inputBase =
    "w-full bg-card text-foreground placeholder-muted-foreground/70 text-sm px-3 py-2.5 outline-none transition-shadow focus:relative focus:z-10 focus:ring-2 focus:ring-accent/60";

export default function Checkout() {
    const { user, api, setUser } = useApp();
    const navigate = useNavigate();

    const [email, setEmail] = useState("");
    const [cardDigits, setCardDigits] = useState("");
    const [expiry, setExpiry] = useState("");
    const [cvc, setCvc] = useState("");
    const [name, setName] = useState("");
    const [country, setCountry] = useState("Bangladesh");
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [formError, setFormError] = useState("");
    const [processing, setProcessing] = useState(false);

    const brand = useMemo(() => detectBrand(cardDigits), [cardDigits]);
    const maxDigits = brand === "amex" ? 15 : 16;
    const cvcLength = brand === "amex" ? 4 : 3;

    const validate = () => {
        const e: Record<string, string> = {};
        if (!/^\S+@\S+\.\S+$/.test(email)) e.email = "Enter a valid email address.";
        if (!luhnValid(cardDigits)) e.card = "Your card number is invalid.";
        const m = expiry.match(/^(\d{2})\s*\/\s*(\d{2})$/);
        if (!m) {
            e.expiry = "Your card's expiration date is incomplete.";
        } else {
            const month = Number(m[1]);
            const year = 2000 + Number(m[2]);
            const now = new Date();
            if (month < 1 || month > 12) e.expiry = "Your card's expiration month is invalid.";
            else if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1))
                e.expiry = "Your card's expiration date is in the past.";
        }
        if (cvc.length !== cvcLength) e.cvc = "Your card's security code is incomplete.";
        if (!name.trim()) e.name = "Enter the name on your card.";
        setErrors(e);
        return Object.keys(e).length === 0;
    };

    const handleSubmit = async (ev: React.FormEvent) => {
        ev.preventDefault();
        setFormError("");
        if (!validate()) return;

        setProcessing(true);
        await new Promise((r) => setTimeout(r, 1600)); // simulate payment processing

        const decline = TEST_CARDS[cardDigits];
        if (decline) {
            setFormError(decline);
            setProcessing(false);
            return;
        }

        try {
            const { data } = await api.post("/api/billing/subscribe", {
                cardBrand: brand,
                cardLast4: cardDigits.slice(-4),
            });
            if (!data.success) throw new Error(data.message);
            setUser(data.user);
            toast.success("Payment successful. Welcome to Pro!");
            navigate("/billing?success=1");
        } catch (err: any) {
            setFormError(err.response?.data?.message || err.message || "Payment failed. Please try again.");
            setProcessing(false);
        }
    };

    if (user?.plan === "pro") {
        return (
            <div className="min-h-screen flex items-center justify-center bg-background px-4">
                <div className="glass rounded-2xl p-8 max-w-md w-full text-center">
                    <CheckCircle size={40} className="mx-auto text-success mb-4" />
                    <h1 className="text-xl font-semibold text-foreground mb-2">You're already on Pro</h1>
                    <p className="text-sm text-muted-foreground mb-6">Manage your subscription from the billing page.</p>
                    <Link to="/billing" className="inline-block px-5 py-2.5 rounded-xl bg-primary text-sm" style={{ color: "var(--background)" }}>
                        Go to billing
                    </Link>
                </div>
            </div>
        );
    }

    const fieldError = errors.card || errors.expiry || errors.cvc;

    return (
        <div className="min-h-screen bg-background">
            <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 min-h-screen">
                {/* Order summary */}
                <div className="px-6 sm:px-10 pt-10 pb-8 md:py-16 md:border-r border-border">
                    <div className="flex items-center gap-3 mb-10">
                        <Link to="/" className="text-muted-foreground hover:text-foreground transition-colors" aria-label="Back">
                            <ArrowLeftIcon size={18} />
                        </Link>
                        <ChartNoAxesColumnIcon size={20} className="text-foreground" />
                        <span className="text-foreground font-medium">Rank Pilot</span>
                        <span className="ml-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-warning/15 text-warning">
                            Test mode
                        </span>
                    </div>

                    <p className="text-muted-foreground text-sm mb-1">Subscribe to Rank Pilot Pro</p>
                    <div className="flex items-baseline gap-2 mb-8">
                        <span className="text-4xl font-semibold text-foreground">${PRICE.toFixed(2)}</span>
                        <span className="text-muted-foreground text-sm leading-tight">per<br />month</span>
                    </div>

                    <div className="space-y-4 text-sm">
                        <div className="flex justify-between gap-4">
                            <div>
                                <p className="text-foreground font-medium">Rank Pilot Pro</p>
                                <p className="text-muted-foreground text-xs mt-0.5">Billed monthly</p>
                            </div>
                            <span className="text-foreground">${PRICE.toFixed(2)}</span>
                        </div>
                        <ul className="space-y-1.5 pb-4 border-b border-border">
                            {FEATURES.map((f) => (
                                <li key={f} className="flex items-center gap-2 text-xs text-muted-foreground">
                                    <CheckCircle size={13} className="text-success shrink-0" /> {f}
                                </li>
                            ))}
                        </ul>
                        <div className="flex justify-between pb-4 border-b border-border">
                            <span className="text-foreground">Subtotal</span>
                            <span className="text-foreground">${PRICE.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-foreground font-medium">Total due today</span>
                            <span className="text-foreground font-semibold">${PRICE.toFixed(2)}</span>
                        </div>
                    </div>
                </div>

                {/* Payment form */}
                <div className="px-6 sm:px-10 pb-12 md:py-16">
                    <div className="mb-6 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2.5 text-xs text-foreground">
                        <strong>Demo checkout. No real charge.</strong> Use test card{" "}
                        <code className="font-mono">4242 4242 4242 4242</code>, any future date and any CVC.
                        Card <code className="font-mono">4000 0000 0000 0002</code> simulates a decline.
                    </div>

                    <h2 className="text-lg font-medium text-foreground mb-5">Pay with card</h2>

                    <form onSubmit={handleSubmit} noValidate className="space-y-5">
                        <div>
                            <label htmlFor="co-email" className="block text-xs font-medium text-muted-foreground mb-1.5">Email</label>
                            <input id="co-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
                                placeholder="you@example.com"
                                className={`${inputBase} rounded-lg border ${errors.email ? "border-danger" : "border-border"}`} />
                            {errors.email && <p className="text-danger text-xs mt-1.5">{errors.email}</p>}
                        </div>

                        <div>
                            <label htmlFor="co-card" className="block text-xs font-medium text-muted-foreground mb-1.5">Card information</label>
                            <div className={`rounded-lg border ${fieldError ? "border-danger" : "border-border"} overflow-hidden`}>
                                <div className="relative">
                                    <input id="co-card" inputMode="numeric" autoComplete="cc-number" placeholder="1234 1234 1234 1234"
                                        value={formatCard(cardDigits, brand)}
                                        onChange={(e) => setCardDigits(e.target.value.replace(/\D/g, "").slice(0, maxDigits))}
                                        className={`${inputBase} pr-16 border-b border-border font-mono tracking-wide`} />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
                                        {BRAND_LABEL[brand] || <CreditCardIcon size={18} />}
                                    </span>
                                </div>
                                <div className="grid grid-cols-2">
                                    <input aria-label="Expiration date" inputMode="numeric" autoComplete="cc-exp" placeholder="MM / YY"
                                        value={expiry}
                                        onChange={(e) => {
                                            const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                                            setExpiry(d.length > 2 ? `${d.slice(0, 2)} / ${d.slice(2)}` : d);
                                        }}
                                        className={`${inputBase} border-r border-border font-mono`} />
                                    <input aria-label="Security code" inputMode="numeric" autoComplete="cc-csc" placeholder="CVC"
                                        value={cvc}
                                        onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, cvcLength))}
                                        className={`${inputBase} font-mono`} />
                                </div>
                            </div>
                            {fieldError && <p className="text-danger text-xs mt-1.5">{fieldError}</p>}
                        </div>

                        <div>
                            <label htmlFor="co-name" className="block text-xs font-medium text-muted-foreground mb-1.5">Cardholder name</label>
                            <input id="co-name" autoComplete="cc-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name on card"
                                className={`${inputBase} rounded-lg border ${errors.name ? "border-danger" : "border-border"}`} />
                            {errors.name && <p className="text-danger text-xs mt-1.5">{errors.name}</p>}
                        </div>

                        <div>
                            <label htmlFor="co-country" className="block text-xs font-medium text-muted-foreground mb-1.5">Country or region</label>
                            <select id="co-country" value={country} onChange={(e) => setCountry(e.target.value)}
                                className={`${inputBase} rounded-lg border border-border`}>
                                {["Bangladesh", "India", "Pakistan", "United States", "United Kingdom", "Canada", "Australia", "Germany", "Other"].map((c) => (
                                    <option key={c}>{c}</option>
                                ))}
                            </select>
                        </div>

                        {formError && (
                            <div role="alert" className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-danger">
                                {formError}
                            </div>
                        )}

                        <button type="submit" disabled={processing}
                            className="w-full py-3 rounded-lg bg-accent text-white text-sm font-medium hover:opacity-90 disabled:opacity-70 transition-opacity flex items-center justify-center gap-2">
                            {processing ? (<><Loader2 size={16} className="animate-spin" /> Processing…</>) : `Subscribe · $${PRICE}/month`}
                        </button>

                        <p className="text-[11px] text-muted-foreground text-center leading-relaxed">
                            By subscribing you agree to be charged ${PRICE} every month until you cancel. This is a demo: nothing is actually charged
                            and only your card's last 4 digits are stored.
                        </p>
                        <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                            <LockIcon size={11} /> Demo payment form
                        </p>
                    </form>
                </div>
            </div>
        </div>
    );
}
