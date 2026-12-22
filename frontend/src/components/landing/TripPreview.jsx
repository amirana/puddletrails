import { useState } from "react";
import { CalendarDays, Tickets, ListChecks, Wallet, MapPin } from "lucide-react";
import illustration from "../../assets/illustration2.webp";
import leaf from "../../assets/autumn-leaf.svg";
import ethan from "../../assets/ethan-valdez.webp";
import katy from "../../assets/katy-fuller.webp";
import nicola from "../../assets/nicola-harris.webp";

const views = [
    {
        label: "Itinerary", Icon: CalendarDays, heading: "Day 2 · 13 June",
        rows: [["Ferry to Positano", "09:30"], ["Lunch by the harbour", "12:30"], ["Swim at Fornillo Beach", "15:00"]],
    },
    {
        label: "Reservations", Icon: Tickets, heading: "Our bookings",
        rows: [["Casa del Sole", "12–16 June"], ["Ferry to Positano", "13 June"], ["Lemon grove tour", "14 June"]],
    },
    {
        label: "Checklist", Icon: ListChecks, heading: "Before we go",
        rows: [["Book the ferry", "Done"], ["Pack sunscreen", "To do"], ["Download offline maps", "To do"]],
    },
    {
        label: "Budget", Icon: Wallet, heading: "€900 trip budget",
        rows: [["Accommodation", "€480"], ["Ferry tickets", "€60"], ["Remaining", "€360"]],
    },
];

export default function TripPreview() {
    const [active, setActive] = useState(views[0]);
    return (
        <section id="trip-board" className="pt-wrap pt-preview" aria-labelledby="preview-title">
            <div className="pt-board-head">
                <div>
                    <span className="pt-label"><img src={leaf} alt="" /> A sample PuddleTrails trip</span>
                    <h2 id="preview-title">Five days on the Amalfi Coast</h2>
                </div>
                <div className="pt-crew">
                    {[ethan, katy, nicola].map(src => <img key={src} src={src} alt="" loading="lazy" />)}
                    <span>3 travelers</span>
                </div>
            </div>
            <div className="pt-board">
                <div className="pt-cover">
                    <img src={illustration} alt="Three friends planning their trip overlooking the coast" />
                    <span><MapPin size={18} aria-hidden="true" /> Amalfi Coast, Italy</span>
                    <div>
                        <small>12–16 June · 5 days</small>
                        <p>Out of office.<br />Into the blue.</p>
                    </div>
                </div>
                <div className="pt-panel">
                    <div className="pt-switch" role="group" aria-label="Explore sample trip features">
                        {views.map(view => (
                            <button key={view.label} type="button" aria-pressed={active === view}
                                onClick={() => setActive(view)}>
                                <view.Icon size={18} aria-hidden="true" />{view.label}
                            </button>
                        ))}
                    </div>
                    <div aria-live="polite" aria-atomic="true">
                        <div className="pt-view" key={active.label}>
                            <span className="pt-label">{active.label}</span>
                            <h3>{active.heading}</h3>
                            <ul>
                                {active.rows.map(([label, detail]) => (
                                    <li key={label}>{label}<b>{detail}</b></li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
