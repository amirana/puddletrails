const TripSectionHeading = ({ label, title, dialogTitleId, description, children }) => (
    <header className={`flex items-start justify-between gap-4 ${dialogTitleId ? "" : "flex-wrap"}`}>
        <div className="min-w-0">
            <p className="font-label text-xs font-bold uppercase tracking-[0.12em] text-[#9B4A3E]">{label}</p>
            <h2 id={dialogTitleId} className="mt-1 mb-0 text-xl leading-tight font-extrabold text-[#29201D]">{title}</h2>
            {description && <p className="mt-1 text-sm leading-6 text-[#786A62]">{description}</p>}
        </div>
        {children}
    </header>
);

export default TripSectionHeading;
