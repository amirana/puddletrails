import { Check, Circle } from "lucide-react";

const BookingPills = ({ reservation: { title, type, confirmed }, onToggle, disabled }) => {
    const statusClass = `inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-3 ${confirmed ? "bg-[#e7efd9] text-[#395c36]" : "bg-[#f7f0e8] text-[#65554d]"}`;
    const status = (
        <>
            {confirmed ? <Check size={15} strokeWidth={2.5} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />}
            {confirmed ? "Confirmed" : "Not confirmed"}
        </>
    );

    return (
        <div className="flex flex-wrap items-center gap-2 text-[13px] leading-4 font-semibold">
            <span className="inline-flex min-h-[32px] items-center rounded-full bg-[#fff0e8] px-3 text-[#943528] capitalize">{type}</span>
            {onToggle ? (
                <button
                    type="button"
                    role="checkbox"
                    aria-label={`Confirmed: ${title}`}
                    aria-checked={Boolean(confirmed)}
                    disabled={disabled}
                    onClick={onToggle}
                    className={`${statusClass} transition-colors enabled:hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2`}
                >
                    {status}
                </button>
            ) : (
                <span className={statusClass}>{status}</span>
            )}
        </div>
    );
};

export default BookingPills;
