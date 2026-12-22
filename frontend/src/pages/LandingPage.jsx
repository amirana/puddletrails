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
import "./LandingPage.css";

const questions = [
    ["Can I start planning before everyone joins?", "Yes. Create your trip and add friends by name. When they’re ready, invite them by email so they can join the plan."],
    ["Who can make changes to the trip?", "You choose who joins as an editor or a viewer. Editors can help build the itinerary, while viewers can follow along. As the owner, you can change roles later."],
    ["Where can we keep our booking confirmations?", "Add a reservation and attach your confirmation as a PDF or image. Link it to the right day so everyone can find it in the itinerary."],
    ["Can we track spending in different currencies?", "Choose one currency for each trip. Everyone sees the same budget, recorded expenses and remaining balance. Once you set the currency, it stays fixed for that trip."],
];

function PlanLink({ compact = false }) {
    const { user, authLoading } = useContext(AuthContext);
    return (
        <Link className="pt-action" to={user ? "/dashboard" : "/signup"} inert={authLoading}>
            {user ? "My trips" : compact ? "Sign up" : "Start planning"}
            <ArrowRight size={19} aria-hidden="true" />
        </Link>
    );
}

function LandingHeader() {
    const { user, authLoading } = useContext(AuthContext);
    return (
        <header>
            <nav className="pt-wrap pt-nav" aria-label="Main navigation">
                <Link to="/" className="pt-logo"><img src={logo} alt="PuddleTrails" /></Link>
                <div className="pt-links">
                    <a href="#features">Features</a>
                    <a href="#how-it-works">How it works</a>
                    <a href="#faq">FAQ</a>
                </div>
                {!authLoading && (user ? <AccountControls onHomePage /> : (
                    <div className="pt-account">
                        <Link to="/login">Log in</Link>
                        <PlanLink compact />
                    </div>
                ))}
            </nav>
        </header>
    );
}

const features = [
    [map, "Plan each day", "Find places on the map and move activities between days as plans change."],
    [chat, "Decide together", "Invite friends to edit the itinerary or share ideas in the comments."],
    [bag, "Pack and prepare", "Tick off packing lists and keep booking details with the day you’ll need them."],
    [wallet, "Track spending", "Log expenses as you go and see what’s left in the trip budget."],
];

function Question({ question, answer, id }) {
    const [open, setOpen] = useState(false);
    return (
        <div className="pt-question">
            <h3>
                <button aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
                    {question}<Plus aria-hidden="true" />
                </button>
            </h3>
            <div className="pt-answer" id={id} inert={!open}>
                <div><p>{answer}</p></div>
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
        main.current.querySelectorAll("section:not(.pt-hero)").forEach(section => observer.observe(section));
        return () => observer.disconnect();
    }, []);

    return (
        <div className="scrapbook">
            <LandingHeader />
            <main ref={main}>
                <section className="pt-wrap pt-hero">
                    <div>
                        <h1>Less group chat.<br />
                            <span>More getaways.
                                <svg viewBox="0 0 400 24" aria-hidden="true">
                                    <path fill="#ffce45" d="M2 19Q118 -10 389 9Q408 15 392 18Q181 7 6 24Z" />
                                </svg>
                            </span>
                        </h1>
                        <p>Plan a trip with friends in one shared space. Build your itinerary, keep track of bookings and manage your budget together.</p>
                        <div className="pt-actions">
                            <PlanLink />
                            <a href="#demo-video"><CirclePlay size={22} aria-hidden="true" />Watch demo</a>
                        </div>
                    </div>
                    <Postcard />
                </section>

                <TripPreview />

                <section className="pt-wrap pt-features" id="features">
                    <span className="pt-label"><Compass aria-hidden="true" />Trip essentials</span>
                    <h2>From first idea to <em>final stop.</em></h2>
                    <div className="pt-cards">
                        {features.map(([sticker, title, description]) => (
                            <article key={title}>
                                <img src={sticker} width="272" height="272" alt="" loading="lazy" />
                                <h3>{title}</h3>
                                <p>{description}</p>
                            </article>
                        ))}
                    </div>
                </section>

                <section className="pt-wrap pt-demo" id="how-it-works">
                    <span className="pt-label"><CirclePlay aria-hidden="true" />How it works</span>
                    <h2>See a trip come together.</h2>
                    <video id="demo-video" controls playsInline poster={poster} preload="none"
                        aria-label="PuddleTrails product demo" aria-describedby="demo-summary" src={demoVideo} />
                    <p id="demo-summary" className="sr-only">
                        In a five-day Amalfi trip, Mia checks the ferry booking to Positano, ticks sunscreen off the packing list
                        and adds €45 for lunch. The remaining budget drops from €360 to €315.
                        She then opens People to invite a friend as a viewer.
                    </p>
                </section>

                <section id="faq" className="pt-wrap pt-faq">
                    <h2>Frequently asked questions</h2>
                    <div>
                        {questions.map(([question, answer], index) => (
                            <Question key={question} question={question} answer={answer} id={`answer-${index}`} />
                        ))}
                    </div>
                </section>

                <section id="get-started" className="pt-wrap pt-final">
                    <div>
                        <h2>Where to next?</h2>
                        <p>Pick a place, invite your friends and start planning your next getaway together.</p>
                        <PlanLink />
                    </div>
                    <img className="pt-coast" src={sailing} alt="" width="1536" height="1024" loading="lazy" />
                </section>
            </main>
            <Footer />
        </div>
    );
}
