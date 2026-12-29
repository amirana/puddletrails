import { useContext, useLayoutEffect } from "react";
import { ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import AuthContext from "../context/AuthContext.jsx";
import BrandLink from "../components/layout/BrandLink.jsx";
import Footer from "../components/layout/Footer.jsx";
import { PaperPlane } from "../components/landing/Postcard.jsx";
import { operator, privacy, terms } from "./legalContent.js";

function Contact() {
    return (
        <>
            {operator.name && <p>PuddleTrails is operated by {operator.name}{operator.location && ` in ${operator.location}`}.</p>}
            {operator.email ? (
                <p>For questions or requests, email <a className="auth-link underline" href={`mailto:${operator.email}`}>{operator.email}</a>.</p>
            ) : (
                <p>For questions or requests, message{" "}
                    <a className="auth-link underline" href="https://www.instagram.com/puddletrailsapp/" rel="noreferrer" target="_blank">
                        @puddletrailsapp on Instagram
                    </a>{" "}
                    to ask how to reach us privately. Please keep personal details, documents and account links out of your message.
                </p>
            )}
        </>
    );
}

export default function LegalPage() {
    const { pathname, hash } = useLocation();
    const { user } = useContext(AuthContext);
    const home = user ? "/dashboard" : "/";
    const isPrivacy = pathname.toLowerCase().startsWith("/privacy");
    const { title, intro, updated, sections, path } = isPrivacy ? privacy : terms;
    const related = isPrivacy ? terms : privacy;
    const updatedLabel = new Date(updated).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });

    useLayoutEffect(() => {
        const canonical = document.querySelector('link[rel="canonical"]');
        const description = document.querySelector('meta[name="description"]');
        const previous = { title: document.title, url: canonical.href, description: description.content };
        document.title = `${title} | PuddleTrails`;
        canonical.href = new URL(path, previous.url).href;
        description.content = intro;
        return () => {
            document.title = previous.title;
            canonical.href = previous.url;
            description.content = previous.description;
        };
    }, [title, path, intro]);

    useLayoutEffect(() => {
        // The lazy route may mount after the browser's initial fragment jump.
        const target = document.getElementById(hash.slice(1));
        if (target) target.scrollIntoView({ behavior: "instant" });
        else window.scrollTo({ top: 0, behavior: "instant" });
    }, [pathname, hash]);

    const topics = [...sections, {
        id: "contact",
        title: "Updates and contact",
        paragraphs: ["We’ll post changes here and update the date at the top of this page."],
    }];
    const contents = (
        <ol className="mt-3 text-[15px] leading-snug">
            {topics.map(({ id, title: label }, index) => (
                <li key={id}>
                    <a href={`#${id}`} className="flex items-baseline gap-3 rounded-lg py-2 font-semibold hover:text-[#b73a2a] hover:underline stacked:min-h-11">
                        <span aria-hidden="true" className="font-label text-xs text-[#9b4a3e]">{String(index + 1).padStart(2, "0")}</span>
                        {label}
                    </a>
                </li>
            ))}
        </ol>
    );

    return (
        <div id="top" className="scrapbook flex min-h-svh flex-col bg-[#fffbf2] font-copy text-[16px] leading-normal text-[#342019]">
            <header className="pt-wrap flex h-[100px] items-center justify-between gap-3 stacked:h-[80px]">
                <BrandLink to={home} />
                <Link className="auth-link inline-flex min-h-11 items-center gap-2 text-[15px]" to={home}>
                    <ArrowLeft size={18} aria-hidden="true" /> {user ? "My trips" : "Back home"}
                </Link>
            </header>
            <main className="pt-wrap flex-1 pb-20 phone:pb-12">
                <div className="relative mb-12 rounded-[28px] bg-[#ffedce] p-[clamp(24px,4.5vw,60px)] phone:mb-7 phone:rounded-[20px]">
                    <p className="pt-label">Last updated <time dateTime={updated}>{updatedLabel}</time></p>
                    <h1 className="mt-4 mb-0 font-scoutie text-[clamp(32px,5vw,64px)] leading-[1.08] font-extrabold tracking-tight">
                        {isPrivacy ? "Privacy" : "Terms &"}{" "}
                        <span className="text-[#bd402e]">{isPrivacy ? "Policy" : "Conditions"}</span>
                    </h1>
                    <p className="mt-4 max-w-[610px] text-[17px] leading-relaxed text-[#584137] phone:text-[16px]">{intro}</p>
                    <PaperPlane className="absolute top-[28%] right-[6%] w-[21%] nav-compact:hidden" />
                </div>
                <div className="grid grid-cols-[minmax(240px,30%)_minmax(0,1fr)] items-start gap-[7%] stacked:block">
                    <nav aria-label="On this page" className="sticky top-6 max-h-[calc(100svh-48px)] overflow-y-auto rounded-[22px] border border-[#eadfd4] bg-white px-5 py-5 stacked:static stacked:mb-7 stacked:max-h-none stacked:py-3">
                        <div className="stacked:hidden">
                            <p className="pt-label">On this page</p>
                            {contents}
                        </div>
                        <details className="hidden stacked:block">
                            <summary className="cursor-pointer py-2 font-bold">On this page</summary>
                            {contents}
                        </details>
                    </nav>
                    <article className="max-w-[710px] space-y-9 leading-[1.75] text-[#584137] wrap-anywhere">
                        {topics.map(({ id, title: heading, paragraphs }) => (
                            <section key={id} id={id} tabIndex={-1} aria-labelledby={id + "-heading"} className="scroll-mt-6 space-y-3">
                                <h2 id={id + "-heading"} className="m-0 font-scoutie text-[clamp(23px,2.3vw,30px)] leading-tight font-extrabold text-[#342019]">
                                    {heading}
                                </h2>
                                {paragraphs.map(text => <p key={text}>{text}</p>)}
                                {id === "contact" && <Contact />}
                            </section>
                        ))}
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dfd1c2] pt-5 text-[15px]">
                            <Link className="auth-link inline-flex min-h-11 items-center gap-2" to={related.path}>
                                {related.title} <ArrowRight size={17} aria-hidden="true" />
                            </Link>
                            <a href="#top" className="inline-flex min-h-11 items-center gap-2 font-bold hover:underline">
                                Back to top <ArrowUp size={17} aria-hidden="true" />
                            </a>
                        </div>
                    </article>
                </div>
            </main>
            <Footer />
        </div>
    );
}
