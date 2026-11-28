import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle, CreditCardIcon, Loader2, SparklesIcon } from "lucide-react";
import toast from "react-hot-toast";
import { useApp } from "../context/AppContext";

const fmtDate = (d?: string | null) =>
    d ? new Date(d).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : "—";

const BRAND_NAME: Record<string, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express", discover: "Discover", card: "Card" };

export default function Billing() {
    const { user, api, setUser, refreshUser } = useApp();
    const [searchParams] = useSearchParams();
    const [canceling, setCanceling] = useState(false);
    const justSubscribed = searchParams.get("success") === "1";

    useEffect(() => {
        refreshUser();
    }, []);

    const isPro = user?.plan === "pro";
    const sub = user?.subscription;
    const used = user?.analysisCount ?? 0;
    const limit = user?.dailyLimit ?? 5;

    const handleCancel = async () => {
        if (!window.confirm("Cancel your Pro subscription? You'll go back to the Free plan (5 analyses per day).")) return;
        setCanceling(true);
        try {
            const { data } = await api.post("/api/billing/cancel");
            if (!data.success) throw new Error(data.message);
            setUser(data.user);
            toast.success("Subscription canceled");
        } catch (err: any) {
            toast.error(err.response?.data?.message || err.message || "Could not cancel");
        }
        setCanceling(false);
    };

    return (
        <div className="min-h-screen pt-16 md:pt-24 bg-background">
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
                <h1 className="text-2xl sm:text-3xl font-medium text-foreground mb-1">Billing</h1>
                <p className="text-muted-foreground text-sm mb-8">
                    Manage your plan. <span className="text-warning">Demo billing: no real payments are made.</span>
                </p>

                {justSubscribed && isPro && (
                    <div className="mb-6 rounded-2xl border border-success/30 bg-success/10 px-5 py-4 flex items-start gap-3">
                        <CheckCircle size={20} className="text-success shrink-0 mt-0.5" />
                        <div>
                            <p className="text-foreground font-medium">Payment successful. You're on Pro!</p>
                            <p className="text-sm text-muted-foreground">Unlimited analyses are now active.</p>
                        </div>
                    </div>
                )}

                {/* Current plan */}
                <div className="glass rounded-2xl p-6 mb-4">
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                        <div>
                            <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Current plan</p>
                            <div className="flex items-center gap-2">
                                <h2 className="text-xl font-semibold text-foreground">{isPro ? "Pro" : "Free"}</h2>
                                {isPro && sub?.status === "active" && (
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium uppercase bg-success/15 text-success">Active</span>
                                )}
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">
                                {isPro ? "$19.00 / month · Unlimited analyses" : "$0 / month · 5 analyses per day"}
                            </p>
                        </div>
                        {isPro ? (
                            <button onClick={handleCancel} disabled={canceling}
                                className="px-4 py-2 rounded-xl border border-border text-sm text-danger hover:bg-danger/10 transition-colors flex items-center gap-2 disabled:opacity-60">
                                {canceling && <Loader2 size={14} className="animate-spin" />} Cancel subscription
                            </button>
                        ) : (
                            <Link to="/checkout" className="px-4 py-2 rounded-xl bg-primary text-sm flex items-center gap-2 hover:opacity-90" style={{ color: "var(--background)" }}>
                                <SparklesIcon size={14} /> Upgrade to Pro
                            </Link>
                        )}
                    </div>

                    {isPro && sub && (
                        <div className="mt-6 pt-5 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                            <div>
                                <p className="text-xs text-muted-foreground mb-1">Payment method</p>
                                <p className="text-foreground flex items-center gap-2">
                                    <CreditCardIcon size={16} className="text-muted-foreground" />
                                    {sub.cardLast4 ? `${BRAND_NAME[sub.cardBrand || "card"] || "Card"} •••• ${sub.cardLast4}` : "—"}
                                </p>
                            </div>
                            <div>
                                <p className="text-xs text-muted-foreground mb-1">Renews on</p>
                                <p className="text-foreground">{fmtDate(sub.currentPeriodEnd)}</p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Usage */}
                <div className="glass rounded-2xl p-6">
                    <p className="text-xs text-muted-foreground uppercase tracking-wide mb-3">Usage today</p>
                    {isPro ? (
                        <p className="text-foreground text-sm">{used} analyses today · no limit on Pro</p>
                    ) : (
                        <>
                            <div className="flex justify-between text-sm mb-2">
                                <span className="text-foreground">{used} of {limit} analyses</span>
                                <span className="text-muted-foreground">Resets daily (UTC)</span>
                            </div>
                            <div className="h-2 rounded-full bg-muted overflow-hidden">
                                <div className="h-full bg-accent rounded-full transition-all" style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} />
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
