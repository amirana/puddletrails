import { BedDouble, Car, Check, ChevronRight, Circle, Plane, Ticket, Utensils } from "lucide-react";

const categories = {
    Flight: [Plane, "bg-[#fff5ed]", "bg-[#ffe4d2] text-[#9b3927]"],
    Hotel: [BedDouble, "bg-[#f7f4fc]", "bg-[#ebe3fa] text-[#694990]"],
    Restaurant: [Utensils, "bg-[#fffae9]", "bg-[#ffefb9] text-[#825718]"],
    Transport: [Car, "bg-[#eff7fc]", "bg-[#d9ebf8] text-[#306080]"],
    Other: [Ticket, "bg-[#f2f7ee]", "bg-[#e0ecd7] text-[#46633f]"],
};

export default function ItineraryBooking({ reservation, onOpen }) {
    const { _id, title, type, time, confirmed } = reservation;
    const [Icon, background, accent] = categories[type] ?? categories.Other;

    return (
        <li className="@container">
            <button type="button" onClick={() => onOpen(_id)}
                className={`group flex w-full items-center gap-2 rounded-2xl p-3 text-left text-[#342019] hover:shadow-sm hover:ring-1 hover:ring-[#342019]/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-trail-coral @min-[360px]:gap-3 ${background}`}>
                <span className={`grid size-9 shrink-0 place-items-center rounded-xl @min-[360px]:size-10 ${accent}`}>
                    <Icon size={19} aria-hidden="true" />
                </span>
                <span className="sr-only">View booking </span>
                <span className="flex min-w-0 flex-1 flex-col items-start gap-1 @min-[400px]:flex-row @min-[400px]:items-center @min-[400px]:gap-3">
                    <span className="min-w-0 flex-1">
                        <span className="block text-[16px] leading-snug font-bold wrap-anywhere">{title}</span>
                        <span className="mt-0.5 block text-[14px] text-[#65554d]">{type}{time && <> · <time>{time}</time></>}</span>
                    </span>
                    <span className={`inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold ${confirmed ? "text-[#395c36]" : "text-[#65554d]"}`}>
                        {confirmed ? <Check size={15} strokeWidth={2.5} aria-hidden="true" /> : <Circle size={12} aria-hidden="true" />}
                        {confirmed ? "Confirmed" : "Not confirmed"}
                    </span>
                </span>
                <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-[#786a62] motion-safe:transition-transform group-hover:translate-x-0.5" />
            </button>
        </li>
    );
}
