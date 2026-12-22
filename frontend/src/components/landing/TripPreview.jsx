import { useState } from "react";
import { CalendarDays, Tickets, ListChecks, Wallet, MapPin } from "lucide-react";
import illustration from "../../assets/illustration2.webp";
import leaf from "../../assets/autumn-leaf.svg";
import ethan from "../../assets/ethan-valdez.webp";
import katy from "../../assets/katy-fuller.webp";
import nicola from "../../assets/nicola-harris.webp";

const coverBadge = "w-fit gap-[6px] rounded-[99px] px-[16px] py-[8px] text-[14px] font-extrabold stacked:px-[10px] stacked:py-[6px] stacked:text-[12px]";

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
        <section id="trip-board" className="pt-wrap scroll-mt-[44px] rounded-[34px] bg-[#fff0df] p-[34px] board-compact:p-[20px] phone:rounded-[26px] phone:p-[12px]" aria-labelledby="preview-title">
            <div className="mx-[6px] mb-[24px] flex flex-wrap items-center justify-between gap-[16px] phone:mt-[10px] phone:mb-[18px]">
                <div>
                    <span className="pt-label"><img className="size-[18px]" src={leaf} alt="" /> A sample PuddleTrails trip</span>
                    <h2 className="mt-[8px] mb-0 font-scoutie text-[clamp(28px,3vw,38px)] leading-[1.08] font-extrabold tracking-[-.006em] text-balance" id="preview-title">Five days on the Amalfi Coast</h2>
                </div>
                <div className="flex items-center gap-0 text-[14px] font-bold">
                    {[ethan, katy, nicola].map(src => (
                        <img key={src} className="-ml-[10px] size-[40px] rounded-[50%] border-2 border-white object-cover first:ml-0 phone:size-[32px]" src={src} alt="" loading="lazy" />
                    ))}
                    <span className="ml-[10px]">3 travelers</span>
                </div>
            </div>
            <div className="grid grid-cols-[48%_52%] overflow-hidden rounded-[24px] bg-white shadow-[0_12px_36px_#45220813]
                board-compact:grid-cols-[43%_57%] stacked:grid-cols-[100%]">
                <div className="pt-cover group relative isolate overflow-hidden after:absolute after:inset-0 after:-z-1
                    after:bg-[linear-gradient(transparent_40%,#291103bb)] stacked:min-h-[clamp(215px,51vw,380px)]">
                    <img className="absolute inset-0 -z-2 size-full object-cover motion-safe:group-hover:[transform:scale(1.04)]"
                        src={illustration} alt="Three friends planning their trip overlooking the coast" />
                    <span className={`${coverBadge} m-[24px] flex items-center justify-between bg-[#ffd34e] stacked:m-[16px]`}><MapPin size={18} aria-hidden="true" /> Amalfi Coast, Italy</span>
                    <div className="absolute bottom-[32px] left-[32px] text-white stacked:bottom-[20px] stacked:left-[20px]">
                        <small className={`${coverBadge} bg-[#bd463a]`}>12–16 June · 5 days</small>
                        <p className="mt-[18px] font-scoutie text-[clamp(32px,3.6vw,52px)] leading-[1.02] font-extrabold">Out of office.<br />Into the blue.</p>
                    </div>
                </div>
                <div className="self-center p-[clamp(20px,2.6vw,38px)] stacked:p-[20px] phone:p-[14px]">
                    <div className="grid grid-cols-[repeat(4,1fr)] rounded-[17px] bg-[#fff8ee] p-[5px] phone:grid-cols-[1fr_1fr]" role="group" aria-label="Explore sample trip features">
                        {views.map(view => (
                            <button
                                className="inline-flex flex-col items-center justify-center gap-[5px] rounded-[13px] px-[6px] py-[10px] text-[14px]
                                    font-bold hover:bg-white hover:text-[#b73a2a] aria-pressed:bg-white aria-pressed:text-[#b73a2a]
                                    aria-pressed:shadow-[0_2px_8px_#4922091c] board-compact:text-[12px] phone:min-h-[44px] phone:flex-row
                                    phone:text-[13px]"
                                key={view.label} type="button" aria-pressed={active === view}
                                onClick={() => setActive(view)}>
                                <view.Icon size={18} aria-hidden="true" />{view.label}
                            </button>
                        ))}
                    </div>
                    <div aria-live="polite" aria-atomic="true">
                        <div className="pt-view pt-[30px] phone:pt-[18px]" key={active.label}>
                            <span className="pt-label">{active.label}</span>
                            <h3 className="mt-[6px] mb-[16px] font-scoutie text-[30px] leading-[1.18] font-extrabold tracking-normal phone:text-[24px]">{active.heading}</h3>
                            <ul>
                                {active.rows.map(([label, detail]) => (
                                    <li key={label} className="relative flex items-center justify-between gap-[10px] border-t border-[#eee6dd] py-[16px] pl-[28px]
                                        font-semibold first:border-0 phone:min-h-[65px] phone:py-[9px] phone:pl-[22px] phone:text-[14px]">
                                        {label}<b className="text-[14px] whitespace-nowrap text-[#69564a]">{detail}</b>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
