import { useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CirclePlay, Compass, Plus } from "lucide-react";
import AuthContext from "../context/AuthContext.jsx";
import { AccountControls } from "../components/layout/AppHeader.jsx";
import Footer from "../components/layout/Footer.jsx";
import TripPreview from "../components/landing/TripPreview.jsx";
import Postcard from "../components/landing/Postcard.jsx";
import map from "../assets/map.webp";
import chat from "../assets/chat.webp";
import bag from "../assets/bag.webp";
import wallet from "../assets/wallet.webp";
import sailing from "../assets/sailing.webp";
import logo from "../assets/logo.webp";
import demoVideo from "../assets/demo_video.mp4";
import poster from "../assets/demo-poster.jpg";

const section = "pt-wrap my-[clamp(72px,7vw,104px)] scroll-mt-[44px]";
const heading = "m-0 font-scoutie leading-[1.08] font-extrabold tracking-[-.006em]";
const sectionHeading = `${heading} text-[clamp(34px,4vw,54px)]`;
const badge = "pt-label mb-[18px] rounded-[32px] bg-[#fff0df] px-[16px] py-[8px] [&>svg]:size-[18px]";

const questions = [
    ["Can I start planning before everyone joins?", "Yes. Create your trip and add friends by name. When they’re ready, invite them by email so they can join the plan."],
    ["Who can make changes to the trip?", "You choose who joins as an editor or a viewer. Editors can help build the itinerary, while viewers can follow along. As the owner, you can change roles later."],
    ["Where can we keep our booking confirmations?", "Add a reservation and attach your confirmation as a PDF or image. Link it to the right day so everyone can find it in the itinerary."],
    ["Can we track spending in different currencies?", "Choose one currency for each trip. Everyone sees the same budget, recorded expenses and remaining balance. Once you set the currency, it stays fixed for that trip."],
];

function PlanLink({ compact = false }) {
    const { user } = useContext(AuthContext);
    const size = compact
        ? "w-[8.5em] gap-[10px] px-[20px] py-[9px] text-[15px] stacked:gap-[6px] stacked:px-[15px] stacked:text-[14px] tiny:w-[6.4em] tiny:[&>svg]:hidden"
        : "min-w-[12em] gap-[10px] px-[26px] py-[15px] whitespace-nowrap nav-compact:px-[18px] nav-compact:py-[13px] tiny:px-[13px]";
    return (
        <Link
            className={`group inline-flex items-center justify-center rounded-[99px] bg-trail-coral font-extrabold text-white
                shadow-[0_4px_#bd4335] [&:hover]:bg-[#ce412f] motion-safe:[&:hover]:[transform:translateY(-2px)]
                motion-reduce:transition-none ${size}`}
            to={user ? "/dashboard" : "/signup"}
        >
            {user ? "My trips" : compact ? "Sign up" : "Start planning"}
            <ArrowRight className="motion-safe:group-hover:[transform:translateX(3px)]" size={19} aria-hidden="true" />
        </Link>
    );
}

function LandingHeader() {
    const { user } = useContext(AuthContext);
    return (
        <header>
            <nav className="pt-wrap flex h-[100px] items-center justify-between gap-[30px] font-bold stacked:h-[80px]
                stacked:gap-[12px] [&_a:not(.group):hover]:text-[#bc3928]" aria-label="Main navigation">
                <Link to="/" className="w-[168px] shrink-0 overflow-hidden stacked:w-[clamp(108px,32vw,148px)]">
                    <img className="-mt-[7%] -ml-[30%] w-[155%] max-w-none mix-blend-multiply" src={logo} width="2172" height="724" alt="PuddleTrails" />
                </Link>
                <div className="flex items-center gap-[32px] nav-compact:gap-[16px] nav-compact:text-[14px] stacked:hidden">
                    <a href="#features">Features</a>
                    <a href="#how-it-works">How it works</a>
                    <a href="#faq">FAQ</a>
                </div>
                {/* Keep navigation stable while restoring the session. */}
                <div className="flex h-[48px] w-[244px] min-w-0 items-center justify-end gap-[30px] whitespace-nowrap stacked:gap-[15px] stacked:text-[14px]">
                    {user ? <AccountControls onHomePage /> : (
                        <>
                            <Link className="w-[3.3em] text-right" to="/login">Log in</Link>
                            <PlanLink compact />
                        </>
                    )}
                </div>
            </nav>
        </header>
    );
}

const features = [
    [map, "bg-[#fff0c7]", "Plan each day", "Find places on the map and move activities between days as plans change."],
    [chat, "bg-[#ffe3d8]", "Decide together", "Invite friends to edit the itinerary or share ideas in the comments."],
    [bag, "bg-[#e5efd9]", "Pack and prepare", "Tick off packing lists and keep booking details with the day you’ll need them."],
    [wallet, "bg-[#dfedf6]", "Track spending", "Log expenses as you go and see what’s left in the trip budget."],
];

function Question({ question, answer, id }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="pt-question mt-[12px] rounded-[18px] border border-[#eae2d9] bg-white text-left
            shadow-[0_6px_22px_#4020130b] first:mt-0 hover:border-[#edb49d]">
            <h3>
                <button className="group flex w-full items-center justify-between gap-[16px] rounded-[inherit] px-[24px] py-[21px] text-left
                    text-[17px] font-bold hover:text-[#ae392b] phone:p-[18px] phone:text-[16px]"
                    aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
                    {question}<Plus className="shrink-0 text-[#bd4335] group-aria-expanded:[transform:rotate(45deg)]" aria-hidden="true" />
                </button>
            </h3>
            <div className="pt-answer grid grid-rows-[1fr] opacity-100 [&[inert]]:grid-rows-[0fr] [&[inert]]:opacity-0" id={id} inert={!open}>
                <div className="overflow-hidden">
                    <p className="px-[24px] pb-[22px] leading-[1.7] text-[#65554d] phone:px-[18px] phone:pb-[18px]">{answer}</p>
                </div>
            </div>
        </div>
    );
}

export default function LandingPage() {
    const main = useRef(null);
    useEffect(() => {
        if (!window.IntersectionObserver) return;
        const observer = new IntersectionObserver(entries => {
            for (const { isIntersecting, target } of entries) {
                if (!isIntersecting) continue;
                observer.unobserve(target);
                target.classList.add("pt-arrive");
            }
        });
        main.current.querySelectorAll("section[id]").forEach(section => observer.observe(section));
        return () => observer.disconnect();
    }, []);

    return (
        <div className="scrapbook overflow-clip bg-[#fffbf2] font-copy text-[16px] leading-[1.55] tracking-[.012em] text-[#342019]">
            <LandingHeader />
            <main ref={main}>
                <section className="pt-wrap grid grid-cols-[1fr_1fr] items-center gap-[5%] pt-[clamp(82px,7vw,100px)]
                    pb-[clamp(98px,8vw,116px)] stacked:grid-cols-[100%] stacked:gap-[54px] stacked:pt-[55px] stacked:pb-[78px]
                    stacked:text-center narrow:pt-[36px]">
                    <div>
                        <h1 className="m-0 font-scoutie text-[min(5.42vw,68px)] leading-[1.04] font-extrabold tracking-[-.006em] stacked:text-[min(10.7vw,66px)]">Less group chat.<br />
                            <span className="relative inline-block text-trail-coral">More getaways.
                                <svg className="absolute top-[95%] right-[2%] w-[69%]" viewBox="0 0 400 24" aria-hidden="true">
                                    <path fill="#ffce45" d="M2 19Q118 -10 389 9Q408 15 392 18Q181 7 6 24Z" />
                                </svg>
                            </span>
                        </h1>
                        <p className="mt-[36px] mb-[30px] max-w-[465px] text-[clamp(17px,1.46vw,20px)] text-[#624e44] stacked:mx-auto stacked:mt-[26px] stacked:mb-[22px]">
                            Plan a trip with friends in one shared space. Build your itinerary, keep track of bookings and manage your budget together.
                        </p>
                        <div className="flex items-center gap-[30px] text-[17px] font-bold nav-compact:gap-[18px] nav-compact:text-[15px]
                            stacked:justify-center tiny:gap-[8px] tiny:text-[13px] tiny:[&>a]:gap-[6px]">
                            <PlanLink />
                            <a className="group inline-flex min-h-[46px] items-center justify-center gap-[10px] [&:hover]:text-[#bc3928]" href="#demo-video">
                                <CirclePlay className="motion-safe:group-hover:[transform:scale(1.12)]" size={22} aria-hidden="true" />Watch demo
                            </a>
                        </div>
                    </div>
                    <Postcard />
                </section>

                <TripPreview />

                <section className={`${section} text-center`} id="features">
                    <span className={badge}><Compass aria-hidden="true" />Trip essentials</span>
                    <h2 className={`${sectionHeading} text-balance`}>From first idea to <em className="whitespace-nowrap text-trail-coral not-italic">final stop.</em></h2>
                    <div className="mt-[40px] grid grid-cols-[repeat(4,1fr)] gap-[18px] text-left board-compact:grid-cols-[repeat(2,1fr)]
                        phone:grid-cols-[1fr] phone:gap-[12px]">
                        {features.map(([sticker, background, title, description]) => (
                            <article key={title} className={`group rounded-[24px] p-[clamp(20px,1.8vw,25px)] motion-safe:hover:[transform:translateY(-5px)]
                                motion-safe:hover:shadow-[0_12px_28px_#40201315] phone:grid phone:grid-cols-[56px_1fr] phone:gap-x-[14px]
                                phone:gap-y-[6px] phone:px-[16px] phone:py-[22px] ${background}`}>
                                <img className="-my-[6px] w-[104px] [transform:rotate(-4deg)] group-even:[transform:rotate(5deg)]
                                    motion-safe:group-hover:[transform:rotate(-10deg)_scale(1.08)] phone:row-span-2 phone:m-0 phone:w-full"
                                    src={sticker} width="272" height="272" alt="" loading="lazy" />
                                <h3 className="mt-[20px] mb-[10px] font-scoutie text-[clamp(21px,1.8vw,24px)] leading-[1.18] font-extrabold
                                    tracking-normal phone:m-0 phone:text-[21px]">{title}</h3>
                                <p className="text-[#65554d] phone:text-[15px]">{description}</p>
                            </article>
                        ))}
                    </div>
                </section>

                <section className={`${section} text-center`} id="how-it-works">
                    <span className={badge}><CirclePlay aria-hidden="true" />How it works</span>
                    <h2 className={sectionHeading}>See a trip come together.</h2>
                    <video className="mx-auto mt-[36px] aspect-video w-full scroll-mt-[44px] rounded-[22px] border border-[#eae2d9] bg-white shadow-[0_14px_38px_#40201317]"
                        id="demo-video" controls playsInline poster={poster} preload="none"
                        aria-label="PuddleTrails product demo" aria-describedby="demo-summary" src={demoVideo} />
                    <p id="demo-summary" className="sr-only">
                        In a five-day Amalfi trip, Mia checks the ferry booking to Positano, ticks sunscreen off the packing list
                        and adds €45 for lunch. The remaining budget drops from €360 to €315.
                        She then opens People to invite a friend as a viewer.
                    </p>
                </section>

                <section id="faq" className={`${section} grid grid-cols-[1fr_2fr] items-start gap-[32px] stacked:grid-cols-[100%] stacked:text-center phone:gap-[22px]`}>
                    <h2 className={`${heading} text-[clamp(36px,3.2vw,46px)] text-balance`}>Frequently asked questions</h2>
                    <div>
                        {questions.map(([question, answer], index) => (
                            <Question key={question} question={question} answer={answer} id={`answer-${index}`} />
                        ))}
                    </div>
                </section>

                <section id="get-started" className={`${section} grid grid-cols-[45%_55%] items-center overflow-hidden rounded-[30px] bg-[#ffedce]
                    stacked:grid-cols-[100%] stacked:text-center`}>
                    <div className="pt-[48px] pr-[12px] pb-[52px] pl-[clamp(32px,4vw,56px)] stacked:p-[24px] stacked:pt-[40px]">
                        <h2 className={`${heading} text-[clamp(36px,3.6vw,49px)]`}>Where to next?</h2>
                        <p className="mt-[16px] mb-[26px] text-[18px] text-balance text-[#624e44] stacked:mx-auto stacked:max-w-[410px] stacked:text-[17px]">
                            Pick a place, invite your friends and start planning your next getaway together.
                        </p>
                        <PlanLink />
                    </div>
                    <img className="size-full object-cover object-[60%_center] [clip-path:ellipse(98%_126%_at_100%_50%)] stacked:h-auto
                        stacked:[clip-path:ellipse(120%_99%_at_50%_100%)]" src={sailing} alt="" width="1536" height="1024" loading="lazy" />
                </section>
            </main>
            <Footer />
        </div>
    );
}
