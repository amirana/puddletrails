import { useRef } from "react";
import { Ellipsis, X } from "lucide-react";

export function Action({ icon: Icon, children, onClick, destructive = false }) {
    return (
        <button type="button" onClick={(event) => {
            event.currentTarget.closest("dialog").close();
            onClick();
        }} className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-[#fff2ea] ${destructive ? "text-[#b42318]" : ""}`}>
            <Icon size={17} aria-hidden="true" />{children}
        </button>
    );
}

// The day carousel clips inline menus. A native dialog also handles focus and Escape.
export default function ItineraryActions({ label, busy, children }) {
    const dialog = useRef(null);

    function open(event) {
        const anchor = event.currentTarget.getBoundingClientRect();
        const panel = dialog.current;
        panel.showModal();
        panel.style.setProperty("--left", `${anchor.right - panel.offsetWidth}px`);
        panel.style.setProperty("--top", `${anchor.bottom + panel.offsetHeight < window.innerHeight
            ? anchor.bottom : anchor.top - panel.offsetHeight}px`);
    }

    return (
        <>
            <button type="button" aria-label={label} aria-haspopup="dialog" disabled={Boolean(busy)} onClick={open}
                className="grid size-11 place-items-center rounded-full text-[#65554d] hover:bg-[#fff2ea] disabled:opacity-50">
                <Ellipsis size={21} aria-hidden="true" />
            </button>
            <dialog ref={dialog} aria-label={label}
                onClick={(event) => { if (event.target === event.currentTarget) dialog.current.close(); }}
                className="fixed inset-auto top-[clamp(8px,var(--top),calc(100dvh-8px))] left-[clamp(8px,var(--left),100vw-256px)] m-0 max-h-[90dvh] w-[248px] overflow-y-auto rounded-2xl border border-[#eae2d9] bg-white text-sm font-semibold text-[#342019] shadow-xl backdrop:bg-transparent phone:inset-x-0 phone:top-auto phone:bottom-0 phone:w-full phone:max-w-none phone:rounded-b-none phone:pb-[env(safe-area-inset-bottom)] phone:backdrop:bg-black/30">
                <div className="p-2">
                    <div className="hidden items-center justify-between pl-3 phone:flex">
                        <span className="truncate">{label}</span>
                        <button type="button" aria-label="Close actions" onClick={() => dialog.current.close()} className="grid size-11 shrink-0 place-items-center"><X size={18} /></button>
                    </div>
                    {children}
                </div>
            </dialog>
        </>
    );
}
